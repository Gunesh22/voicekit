/**
 * conversational.js
 * Slot Filling Engine — manages multi-turn conversations.
 *
 * Fixes:
 * 1. Intent Preemption — if user says a new high-confidence command mid-conversation,
 *    abandon current slot-filling and switch to the new intent.
 * 2. Cancel Verbs — "cancel", "stop", "never mind", "exit" escape slot-filling mode.
 * 3. State Expiry — auto-reset after 30 seconds of inactivity.
 */

import { extractEntities } from './entities.js';

// Words that should always cancel an ongoing conversation
const CANCEL_PHRASES = new Set([
    'cancel', 'stop', 'exit', 'quit', 'abort', 'escape',
    'never mind', 'nevermind', 'forget it', 'forget that',
    'no', 'nope', 'nah'
]);

// Confidence threshold above which a new intent preempts the current conversation
const PREEMPT_THRESHOLD = 0.5;

// Auto-reset after this many ms of inactivity (30 seconds)
const STATE_EXPIRY_MS = 30000;

export class SlotFiller {
    constructor(matcher, actions) {
        this.matcher = matcher;
        this.actions = actions;
        this._reset();
    }

    _reset() {
        this.activeIntent = null;
        this.collectedSlots = {};
        this.pendingSlot = null;
        this.isConversing = false;
        this._repromptCount = 0;
        if (this._expiryTimer) clearTimeout(this._expiryTimer);
        this._expiryTimer = null;
    }

    _startExpiry(reply) {
        if (this._expiryTimer) clearTimeout(this._expiryTimer);
        this._expiryTimer = setTimeout(() => {
            if (this.isConversing) {
                this._reset();
                // silently reset — don't bother user if they walked away
            }
        }, STATE_EXPIRY_MS);
    }

    /**
     * Main entry point. Routes to slot collection or fresh match.
     * @param {string} input
     * @param {function} reply - callback(replyObject)
     */
    handle(input, reply) {
        const lower = input.toLowerCase().trim();

        // 1. Check for cancel phrases first — always escape regardless of state
        if (CANCEL_PHRASES.has(lower) || [...CANCEL_PHRASES].some(p => lower.startsWith(p))) {
            if (this.isConversing) {
                this._reset();
                return reply({ text: "Got it, cancelled. What would you like to do?", matched: false });
            }
            // If not in conversation, "stop" etc might be a command (handled by matcher below)
        }

        // 2. If mid-conversation, check for intent preemption BEFORE trying to fill slot
        if (this.isConversing && this.pendingSlot) {
            const newMatch = this.matcher.match(input);

            // If new input strongly matches a DIFFERENT intent, preempt
            if (newMatch && newMatch.confidence >= PREEMPT_THRESHOLD && newMatch.action.id !== this.activeIntent?.id) {
                const previousIntent = this.activeIntent?.label;
                this._reset();
                reply({
                    text: `Switching from "${previousIntent}" — got it.`,
                    matched: true,
                    preempted: true
                });
                // Auto-execute the new intent
                return this._startFreshMatch(newMatch, reply);
            }

            // Otherwise treat as slot answer
            return this._fillSlot(input, reply);
        }

        // 3. Fresh command
        const result = this.matcher.match(input);

        if (!result) {
            const suggestion = this.matcher.suggest(input);
            return reply({
                text: suggestion || "I didn't quite catch that. Could you try rephrasing?",
                matched: false
            });
        }

        return this._startFreshMatch(result, reply);
    }

    _startFreshMatch(result, reply) {
        this.activeIntent = result.action;
        this.collectedSlots = result.entities || {};
        return this._checkSlots(reply);
    }

    _checkSlots(reply) {
        const slots = this.activeIntent.slots || [];
        const missingSlot = slots.find(s => s.required && !this.collectedSlots[s.name]);

        if (missingSlot) {
            this.pendingSlot = missingSlot;
            this.isConversing = true;
            this._startExpiry(reply);
            return reply({ text: missingSlot.question, matched: true, waiting: true });
        }

        // Auto-detect: start actions with a duration input nearby need a duration
        if (this.activeIntent.id.includes('start') && !this.collectedSlots.duration) {
            const hasDurationInput = this.activeIntent.relatedInputs?.some(ri =>
                ri.label?.includes('duration') || ri.label?.includes('time') ||
                ri.label?.includes('min') || ri.label?.includes('sec')
            );
            if (hasDurationInput) {
                this.pendingSlot = {
                    name: 'duration',
                    question: 'Sure! How long should it run? (e.g. "10 minutes")',
                    reprompt: 'I didn\'t catch that — try something like "10 minutes" or "30 seconds".'
                };
                this.isConversing = true;
                this._startExpiry(reply);
                return reply({ text: this.pendingSlot.question, matched: true, waiting: true });
            }
        }

        return this._execute(reply);
    }

    _fillSlot(input, reply) {
        const entities = extractEntities(input);

        if (Object.keys(entities).length === 0) {
            // Reprompt — but only once, then give up gracefully
            if (this._repromptCount >= 1) {
                this._reset();
                return reply({
                    text: "No worries — let me know when you're ready. You can also say \"cancel\" to start over.",
                    matched: false
                });
            }
            this._repromptCount = (this._repromptCount || 0) + 1;
            this._startExpiry(reply);
            return reply({
                text: this.pendingSlot.reprompt || "I didn't catch that. Could you try again?",
                matched: false,
                waiting: true
            });
        }

        this._repromptCount = 0;
        Object.assign(this.collectedSlots, entities);
        this.pendingSlot = null;
        this.isConversing = false;

        return this._checkSlots(reply);
    }

    _execute(reply) {
        const action = this.activeIntent;
        const slots = this.collectedSlots;

        try {
            action.handler(slots);
            reply({
                text: `Done! I've triggered "${action.label}".`,
                matched: true,
                action: action.id,
                params: slots
            });
        } catch (e) {
            reply({ text: 'Something went wrong triggering that action.', matched: false });
            console.error('VoiceKit handler error:', e);
        }

        this._reset();
    }
}
