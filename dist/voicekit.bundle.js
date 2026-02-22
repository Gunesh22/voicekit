/**
 * VoiceKit v0.1.0
 * Zero-Config Chat SDK for any Web App
 * https://github.com/yourname/voicekit
 * 
 * Built: 2026-02-22T15:40:33.362Z
 */

(function(window) {
    'use strict';

/* ── entities.js ───────────────────────────────────────────── */
/**
 * entities.js
 * Pre-built regex extractors for common data types.
 * Add new extractors here to support more entity types globally.
 */

const ENTITIES = {
    duration: /(\d+)\s*(s|sec|second|seconds|min|minute|minutes|hr|hour|hours)s?/i,
    number: /\b(\d+(\.\d+)?)\b/,
    color: /(red|blue|green|black|white|yellow|purple|orange|pink|gray|grey|#[0-9a-f]{3,6})/i,
    toggle: /\b(on|off|enable|disable|show|hide)\b/i,
    date: /\b(today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
    email: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/,
};

/**
 * Extract all matching entities from a string.
 * @param {string} input
 * @returns {Object} key-value map of found entities
 */
function extractEntities(input) {
    const found = {};
    for (const [key, regex] of Object.entries(ENTITIES)) {
        const match = input.match(regex);
        if (match) found[key] = match[0];
    }
    return found;
}

/* ── verbmap.js ───────────────────────────────────────────── */
/**
 * verbmap.js
 * The core linguistic map. 60-80 root verbs covering 95% of web UI.
 * 
 * Structure: { rootVerb: [synonyms] }
 * Developers can extend this via VoiceKit.init({ synonyms: { ... } })
 * or point to a CDN: VoiceKit.init({ map: 'https://cdn.../custom-synonyms.json' })
 * 
 * Categories:
 * - CRUD
 * - Navigation
 * - Media
 * - Form
 * - Display
 */

const VERB_MAP = {
    // CRUD
    'start': ['begin', 'run', 'go', 'launch', 'activate', 'initiate', 'kick off'],
    'stop': ['pause', 'cancel', 'end', 'halt', 'quit', 'terminate', 'freeze'],
    'reset': ['clear', 'restart', 'wipe', 'refresh', 'restore', 'undo', 'revert'],
    'create': ['add', 'new', 'make', 'build', 'generate', 'insert', 'append'],
    'delete': ['remove', 'trash', 'erase', 'destroy', 'drop', 'eliminate'],
    'edit': ['update', 'modify', 'change', 'rename', 'alter', 'adjust'],
    'save': ['submit', 'send', 'confirm', 'apply', 'store', 'commit', 'keep'],
    'copy': ['duplicate', 'clone', 'replicate'],

    // Navigation
    'go': ['navigate', 'visit', 'jump', 'move', 'take me'],
    'back': ['previous', 'return', 'undo', 'prior'],
    'next': ['forward', 'continue', 'proceed', 'advance'],
    'home': ['main', 'dashboard', 'index', 'start page'],
    'scroll': ['move', 'slide'],

    // Search & Query
    'search': ['find', 'lookup', 'query', 'filter', 'locate', 'get'],
    'sort': ['order', 'arrange', 'organize'],
    'filter': ['narrow', 'limit', 'refine'],

    // Media
    'play': ['watch', 'stream', 'resume'],
    'mute': ['silence', 'quiet', 'unmute'],
    'volume': ['louder', 'quieter', 'sound'],

    // Display
    'show': ['open', 'display', 'view', 'reveal', 'expand', 'list'],
    'hide': ['close', 'collapse', 'dismiss', 'minimize', 'shut'],
    'toggle': ['switch', 'flip', 'turn'],
    'zoom': ['enlarge', 'shrink', 'resize'],

    // Forms
    'upload': ['attach', 'import', 'load'],
    'download': ['export', 'save', 'get'],
    'login': ['sign in', 'log in', 'authenticate', 'enter'],
    'logout': ['sign out', 'log out', 'exit', 'leave'],
    'register': ['sign up', 'join', 'create account'],
    'calculate': ['compute', 'total', 'sum', 'figure out'],
};

/**
 * Infer all verb root+synonyms that match any word in button text.
 * Checks ALL words, not just the first word.
 * @param {string} text - button label
 * @param {Object} customMap - optional developer-provided synonyms
 * @returns {string[]} flat list of matching verbs and their synonyms
 */
function inferVerbs(text, customMap = {}) {
    const lower = text.toLowerCase();
    const merged = { ...VERB_MAP, ...customMap };
    const found = new Set();

    for (const [root, synonyms] of Object.entries(merged)) {
        const allForms = [root, ...synonyms];
        // Use word boundary matching — "reset" must not match inside "start"
        // and "set" must not match inside "reset"
        if (allForms.some(v => {
            const regex = new RegExp(`(^|\\s|-)${v}(\\s|-|$)`, 'i');
            return regex.test(lower);
        })) {
            allForms.forEach(v => found.add(v));
        }
    }

    // fallback: use first word if nothing matched
    if (found.size === 0) {
        found.add(lower.split(' ')[0]);
    }

    return [...found];
}


/* ── matcher.js ───────────────────────────────────────────── */
/**
 * matcher.js
 * The 3-layer intent matching pipeline.
 * 
 * Layer 1: Exact regex pattern match (fastest)
 * Layer 2: Weighted fuzzy keyword match (verb=2.0, object=1.0)
 * Layer 3: Token bag overlap (last resort)
 */


const STOP_WORDS = new Set(['a', 'the', 'for', 'and', 'my', 'is', 'it', 'to', 'i', 'please', 'can', 'you', 'me', 'in', 'on', 'at', 'of']);

/**
 * Stem a word by stripping common suffixes.
 * Handles conjugations: starting→start, resets→reset
 */
function stem(word) {
    return word.toLowerCase()
        .replace(/ing$/, '')
        .replace(/tion$/, '')
        .replace(/ed$/, '')
        .replace(/es$/, '')
        .replace(/s$/, '');
}

/**
 * Tokenize and clean an input string.
 */
function tokenize(input) {
    const words = input.toLowerCase().split(/\s+/).filter(w => w.length > 1 && !STOP_WORDS.has(w));
    return { words, stemmed: words.map(stem) };
}

class Matcher {
    constructor(actions = []) {
        this.actions = actions;
    }

    /**
     * Main match function. Tries all layers in order.
     * @param {string} input
     * @returns {{ action, confidence, entities, method } | null}
     */
    match(input) {
        if (!this.actions.length) return null;

        const { words, stemmed } = tokenize(input);
        const entities = extractEntities(input);

        // Layer 1: Exact ID match (e.g. user types exact button label)
        const exactMatch = this._exactMatch(input);
        if (exactMatch) return { action: exactMatch, confidence: 1.0, entities, method: 'exact' };

        // Layer 2: Weighted fuzzy scoring
        const fuzzyMatch = this._fuzzyMatch(words, stemmed);
        if (fuzzyMatch && fuzzyMatch.confidence >= 0.4) return { ...fuzzyMatch, entities, method: 'fuzzy' };

        // Layer 3: Token bag overlap (catch-all)
        const bagMatch = this._bagMatch(words);
        if (bagMatch && bagMatch.confidence >= 0.3) return { ...bagMatch, entities, method: 'bag' };

        return null;
    }

    _exactMatch(input) {
        const cleaned = input.toLowerCase().trim();
        return this.actions.find(a =>
            a.id.replace(/-/g, ' ') === cleaned ||
            a.label?.toLowerCase() === cleaned
        ) || null;
    }

    _fuzzyMatch(words, stemmed) {
        let best = null;
        let highestScore = 0;

        this.actions.forEach(action => {
            let score = 0;
            const verbs = action.keywords?.verbs || [];
            const objects = action.keywords?.objects || [];

            // Verb match — weight 2.0 (the action is most important)
            const verbHit = verbs.some(v =>
                words.includes(v) || stemmed.includes(stem(v))
            );
            if (verbHit) score += 2.0;

            // Object match — weight 1.0 (min 3 chars to avoid noise)
            const objHit = objects.some(o =>
                words.some(w => w.length > 2 && (
                    o.toLowerCase().includes(w) ||
                    w.includes(o.toLowerCase().split(' ')[0])
                ))
            );
            if (objHit) score += 1.0;

            // Bonus: input contains the full action id
            if (words.join(' ').includes(action.id.replace(/-/g, ' '))) score += 1.5;

            if (score > highestScore) {
                highestScore = score;
                best = action;
            }
        });

        return best ? { action: best, confidence: Math.min(highestScore / 4.5, 1.0) } : null;
    }

    _bagMatch(words) {
        let best = null;
        let highestOverlap = 0;

        this.actions.forEach(action => {
            const allKeywords = [
                ...(action.keywords?.verbs || []),
                ...(action.keywords?.objects || [])
            ].map(k => k.toLowerCase());

            const overlap = words.filter(w => allKeywords.some(k => k.includes(w))).length;
            const score = overlap / Math.max(words.length, 1);

            if (score > highestOverlap) {
                highestOverlap = score;
                best = action;
            }
        });

        return best ? { action: best, confidence: highestOverlap } : null;
    }

    /**
     * Generate a "Did you mean?" suggestion for unmatched input.
     */
    suggest(input) {
        const { words } = tokenize(input);
        let best = null;
        let highestScore = 0;

        this.actions.forEach(action => {
            const allKeywords = [...(action.keywords?.verbs || []), ...(action.keywords?.objects || [])];
            const score = words.filter(w => allKeywords.some(k => k.includes(w) || w.includes(k))).length;
            if (score > highestScore) { highestScore = score; best = action; }
        });

        return best && highestScore > 0 ? `Did you mean: "${best.label}"?` : null;
    }
}

/* ── scanner.js ───────────────────────────────────────────── */
/**
 * scanner.js
 * The "Magic" DOM Scanner — auto-discovers interactive elements
 * and infers actions with zero developer configuration.
 */


const NOISE_CLASSES = new Set(['btn', 'the', 'and', 'for', 'row', 'col', 'div', 'box', 'wrap', 'inner', 'outer', 'main', 'item', 'list', 'nav', 'bar', 'icon', 'img']);

/**
 * Walk up DOM tree up to `depth` levels and collect context nouns
 * from id and className attributes.
 */
function getParentContext(el, depth = 3) {
    const nouns = [];
    let curr = el.parentElement;
    for (let i = 0; i < depth && curr; i++) {
        const words = (curr.id + ' ' + curr.className)
            .toLowerCase()
            .split(/[^a-z]/)
            .filter(w => w.length > 2 && !NOISE_CLASSES.has(w));
        nouns.push(...words);
        curr = curr.parentElement;
    }
    return [...new Set(nouns)];
}

/**
 * Infer the human-readable label for an input element.
 * Priority: placeholder > associated label > aria-label > name
 */
function inferInputLabel(input) {
    if (input.placeholder) return input.placeholder.toLowerCase();
    if (input.id) {
        const label = document.querySelector(`label[for="${input.id}"]`);
        if (label) return label.innerText.toLowerCase().trim();
    }
    return (input.getAttribute('aria-label') || input.name || '').toLowerCase();
}

/**
 * Fill related inputs with extracted entity params.
 * Dispatches both 'input' and 'change' events for React/Vue compatibility.
 */
function fillRelatedInputs(relatedInputs, params) {
    Object.entries(params).forEach(([key, val]) => {
        const target = relatedInputs.find(ri => {
            const cleanLabel = ri.label.replace(/[^a-zA-Z0-9]/g, '_');
            return cleanLabel === key || ri.label.includes(key.split('_')[0]);
        });

        if (target) {
            const el = target.element;
            el.value = val;
            el.dispatchEvent(new Event('input', { bubbles: true }));
            el.dispatchEvent(new Event('change', { bubbles: true }));
            el.classList.add('voicekit-highlight');
            setTimeout(() => el.classList.remove('voicekit-highlight'), 1200);
        }
    });
}

/**
 * Recursively scan a DOM root for all interactive elements.
 * Returns an array of action objects ready for the Matcher.
 * @param {Element} root - usually document.body
 * @param {Object} customSynonyms - optional developer-provided verb map
 */
function scanDOM(root, customSynonyms = {}) {
    const actions = [];
    const allInputs = Array.from(root.querySelectorAll('input, textarea, select'));

    // ── Standalone Search Inputs ─────────────────────────────────────
    allInputs
        .filter(i =>
            i.type === 'search' ||
            i.name === 'search' ||
            i.id?.toLowerCase().includes('search') ||
            i.placeholder?.toLowerCase().includes('search')
        )
        .forEach(input => {
            const label = inferInputLabel(input) || 'search';
            actions.push({
                id: `search-${label.replace(/\s+/g, '-')}`,
                label: `Search ${label}`,
                keywords: {
                    verbs: ['search', 'find', 'lookup', 'query', 'filter'],
                    objects: [label, 'search']
                },
                relatedInputs: [{ element: input, label }],
                handler: (params) => {
                    const value = params.query || params.text || Object.values(params)[0] || '';
                    if (value) input.value = value;
                    input.dispatchEvent(new Event('input', { bubbles: true }));
                    // Try form submit first, then Enter keypress
                    if (input.form) {
                        input.form.submit();
                    } else {
                        input.dispatchEvent(new KeyboardEvent('keydown', {
                            key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true
                        }));
                    }
                }
            });
        });

    // ── Buttons, Links, Submit Inputs ─────────────────────────────────
    const triggers = Array.from(root.querySelectorAll(
        'button, input[type="submit"], input[type="button"], [role="button"]'
    ));

    // Also grab links but only from main content areas (not nav/footer noise)
    const links = Array.from(root.querySelectorAll('a'))
        .filter(a => a.closest('main, #content, .container, article, section') && a.innerText.trim().length > 1);

    [...triggers, ...links].forEach(el => {
        const rawText = (el.innerText || el.value || el.getAttribute('aria-label') || el.title || '').trim();

        // Noise filters
        if (rawText.length < 2) return;
        if (!/^[a-zA-Z]/.test(rawText)) return; // skip © → ⚙️ etc.
        if (rawText.split(' ').length === 1 && rawText.length < 3) return;

        const context = getParentContext(el);

        // --- NEW: Capture Sibling Context (e.g. "Fresh Milk" next to a button) ---
        const siblings = Array.from(el.parentElement?.children || [])
            .filter(child => child !== el && (child.tagName === 'SPAN' || child.tagName === 'LABEL' || child.tagName === 'H3' || child.tagName === 'P'))
            .map(child => child.innerText.toLowerCase().trim());

        const verbs = inferVerbs(rawText, customSynonyms);
        const textLower = rawText.toLowerCase();

        // Find related inputs
        const container = el.closest('form') || el.parentElement;
        const relatedInputs = allInputs
            .filter(i => container && container.contains(i))
            .map(i => ({ element: i, label: inferInputLabel(i) }));

        const inputLabels = relatedInputs.map(ri => ri.label);

        const objects = [...new Set([
            textLower,
            ...textLower.split(' ').filter(w => w.length > 2),
            ...context,
            ...siblings,
            ...inputLabels
        ])];

        const id = textLower.replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');

        actions.push({
            id,
            label: rawText,
            keywords: { verbs, objects },
            relatedInputs,
            handler: (params = {}) => {
                // Fill any related inputs first
                if (Object.keys(params).length > 0 && relatedInputs.length > 0) {
                    fillRelatedInputs(relatedInputs, params);
                }
                // Visual feedback
                el.classList.add('voicekit-highlight');
                setTimeout(() => el.classList.remove('voicekit-highlight'), 1200);
                // Trigger the action
                el.click();
            }
        });

        // Recurse into shadow roots
        if (el.shadowRoot) {
            actions.push(...scanDOM(el.shadowRoot, customSynonyms));
        }
    });

    return actions;
}


/* ── conversational.js ───────────────────────────────────────────── */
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

class SlotFiller {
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


/* ── widget.js ───────────────────────────────────────────── */
/**
 * widget.js
 * The injected chat UI widget.
 * Uses Shadow DOM for style isolation — won't conflict with host app's CSS.
 */

const WIDGET_STYLES = `
    :host {
        position: fixed;
        bottom: 24px;
        right: 24px;
        z-index: 2147483647;
        font-family: system-ui, -apple-system, sans-serif;
    }
    .vk-bubble {
        width: 56px;
        height: 56px;
        background: #6366f1;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        box-shadow: 0 4px 20px rgba(99,102,241,0.5);
        transition: transform 0.2s ease, box-shadow 0.2s ease;
        user-select: none;
    }
    .vk-bubble:hover { transform: scale(1.1); box-shadow: 0 8px 30px rgba(99,102,241,0.6); }
    .vk-bubble:active { transform: scale(0.95); }
    .vk-panel {
        position: absolute;
        bottom: 70px;
        right: 0;
        width: 320px;
        background: #1e293b;
        border: 1px solid rgba(255,255,255,0.1);
        border-radius: 16px;
        padding: 16px;
        box-shadow: 0 20px 60px rgba(0,0,0,0.4);
        display: none;
        flex-direction: column;
        gap: 12px;
    }
    .vk-panel.open {
        display: flex;
        animation: vk-slide-up 0.25s cubic-bezier(0.4, 0, 0.2, 1);
    }
    @keyframes vk-slide-up {
        from { opacity: 0; transform: translateY(12px); }
        to   { opacity: 1; transform: translateY(0); }
    }
    .vk-messages {
        max-height: 220px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 8px;
        scrollbar-width: thin;
        scrollbar-color: #334155 transparent;
    }
    .vk-msg {
        font-size: 13px;
        line-height: 1.4;
        padding: 8px 10px;
        border-radius: 10px;
        max-width: 85%;
        word-break: break-word;
    }
    .vk-msg.bot {
        background: rgba(99,102,241,0.15);
        color: #a5b4fc;
        align-self: flex-start;
    }
    .vk-msg.user {
        background: #6366f1;
        color: white;
        align-self: flex-end;
    }
    .vk-input-row {
        display: flex;
        gap: 8px;
    }
    .vk-input {
        flex: 1;
        padding: 10px 12px;
        border-radius: 8px;
        border: 1px solid #334155;
        background: #0f172a;
        color: white;
        font-size: 13px;
        outline: none;
        transition: border-color 0.2s;
    }
    .vk-input:focus { border-color: #6366f1; }
    .vk-input::placeholder { color: #475569; }
    .vk-send {
        padding: 10px 14px;
        border-radius: 8px;
        background: #6366f1;
        color: white;
        border: none;
        cursor: pointer;
        font-size: 13px;
        font-weight: 500;
        transition: background 0.2s;
        white-space: nowrap;
    }
    .vk-send:hover { background: #4f46e5; }
    .vk-footer {
        font-size: 10px;
        color: #334155;
        text-align: center;
        letter-spacing: 0.5px;
    }
`;

// Global highlight styles injected into the main document
const HIGHLIGHT_CSS = `
    .voicekit-highlight {
        outline: 4px solid #6366f1 !important;
        outline-offset: 2px !important;
        transition: outline 0.2s ease-out !important;
        animation: vk-pulse 0.6s ease-in-out infinite alternate !important;
    }
    @keyframes vk-pulse {
        from { outline-color: rgba(99, 102, 241, 0.4); }
        to   { outline-color: rgba(99, 102, 241, 1); }
    }
`;

class Widget {
    constructor(config, onInput) {
        this.config = config;
        this.onInput = onInput;
        this._injectGlobalStyles();
        this._mount();
    }

    _injectGlobalStyles() {
        if (document.getElementById('vk-global-styles')) return;
        const style = document.createElement('style');
        style.id = 'vk-global-styles';
        style.textContent = HIGHLIGHT_CSS.replace(/#6366f1/g, this.config.themeColor);
        document.head.appendChild(style);
    }

    _mount() {
        this.host = document.createElement('div');
        this.host.id = 'voicekit-root';
        const shadow = this.host.attachShadow({ mode: 'open' });

        const posStyle = this.config.position === 'bottom-left'
            ? 'left: 24px; right: auto;'
            : 'right: 24px; left: auto;';

        shadow.innerHTML = `
            <style>
                ${WIDGET_STYLES.replace(/#6366f1/g, this.config.themeColor)}
                :host { ${posStyle} }
            </style>
            <div class="vk-panel" id="panel">
                <div class="vk-messages" id="messages">
                    <div class="vk-msg bot">${this.config.greeting}</div>
                </div>
                <div class="vk-input-row">
                    <input class="vk-input" id="input" type="text" placeholder="Type a command..." autocomplete="off" />
                    <button class="vk-send" id="send">Send</button>
                </div>
                <div class="vk-footer">VoiceKit • Zero Config</div>
            </div>
            <div class="vk-bubble" id="bubble" title="VoiceKit">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                </svg>
            </div>
        `;

        document.body.appendChild(this.host);

        // Wire up events
        const panel = shadow.getElementById('panel');
        const bubble = shadow.getElementById('bubble');
        const input = shadow.getElementById('input');
        const send = shadow.getElementById('send');

        bubble.onclick = () => {
            panel.classList.toggle('open');
            if (panel.classList.contains('open')) input.focus();
        };

        const handleSend = () => {
            const val = input.value.trim();
            if (!val) return;
            this.addMessage(val, 'user');
            input.value = '';
            this.onInput(val);
        };

        send.onclick = handleSend;
        input.onkeydown = (e) => { if (e.key === 'Enter') handleSend(); };

        this._shadow = shadow;
    }

    addMessage(text, type = 'bot') {
        const msgs = this._shadow.getElementById('messages');
        const div = document.createElement('div');
        div.className = `vk-msg ${type}`;
        div.textContent = text;
        msgs.appendChild(div);
        msgs.scrollTop = msgs.scrollHeight;
    }
}


/* ── voicekit.js ───────────────────────────────────────────── */
/**
 * voicekit.js
 * Main SDK entry point.
 * 
 * Usage (as npm package):
 *   import { VoiceKit } from 'voicekit';
 *   VoiceKit.init();
 * 
 * Usage (as script tag via CDN/bundle):
 *   <script src="voicekit.bundle.js"></script>
 *   <script>VoiceKit.init();</script>
 */





const VoiceKit = {
    actions: [],
    matcher: null,
    slotFiller: null,
    widget: null,
    _observer: null,
    _config: {},

    /**
     * Initialize the SDK.
     * @param {Object} config
     * @param {string} config.themeColor - Hex color for the widget
     * @param {string} config.position - 'bottom-right' or 'bottom-left'
     * @param {string} config.greeting - Initial bot message
     * @param {Object} config.synonyms - custom verb synonyms
     */
    init(config = {}) {
        // Guard: Prevent double-mounting
        if (document.getElementById('voicekit-root')) return;

        // Guard: Wait for DOM if called too early
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => this.init(config));
            return;
        }

        this._config = {
            themeColor: '#6366f1',
            position: 'bottom-right',
            greeting: 'Hello! I can help you navigate this app.',
            ...config
        };

        console.log('%cVoiceKit: Initializing...', `color:${this._config.themeColor};font-weight:bold;`);

        this._refresh();
        this._observeDOM();

        this.widget = new Widget(this._config, (input) => {
            this.slotFiller.handle(input, (reply) => {
                this.widget.addMessage(reply.text, 'bot');
            });
        });

        if (this.actions.length === 0) {
            console.warn('VoiceKit: No interactive elements discovered on this page.');
        } else {
            console.log(`%cVoiceKit: Ready. ${this.actions.length} actions indexed.`, `color:${this._config.themeColor}`);
        }
    },

    _refresh() {
        this.actions = scanDOM(document.body, this._config.synonyms || {});
        this.matcher = new Matcher(this.actions);
        this.slotFiller = new SlotFiller(this.matcher, this.actions);
    },

    _observeDOM() {
        let debounce;
        this._observer = new MutationObserver(() => {
            clearTimeout(debounce);
            debounce = setTimeout(() => {
                this._refresh();
                console.log(`%cVoiceKit: DOM changed. ${this.actions.length} actions re-indexed.`, 'color:#6366f1');
            }, 200);
        });

        this._observer.observe(document.body, { childList: true, subtree: true });

        // Pierce existing shadow roots
        this._observeShadowRoots(document.body);
    },

    _observeShadowRoots(root) {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
        let node;
        while ((node = walker.nextNode())) {
            if (node.shadowRoot) {
                this._observer.observe(node.shadowRoot, { childList: true, subtree: true });
                this._observeShadowRoots(node.shadowRoot);
            }
        }
    },

    /**
     * Public API: process a command string programmatically.
     * Useful for testing in the console: VoiceKit.process("start timer")
     */
    process(input) {
        if (!this.slotFiller) {
            console.warn('VoiceKit: call init() first.');
            return;
        }
        this.slotFiller.handle(input, (reply) => {
            console.log('VoiceKit:', reply.text);
            this.widget?.addMessage(reply.text, 'bot');
        });
    },

    /**
     * Debug helper: dump all indexed actions to console.
     */
    debug() {
        console.table(this.actions.map(a => ({
            id: a.id,
            label: a.label,
            verbs: a.keywords.verbs.slice(0, 4).join(', '),
            objects: a.keywords.objects.slice(0, 4).join(', '),
            inputs: a.relatedInputs?.length || 0
        })));
    }
};

// Always expose globally for console access and non-module environments
if (typeof window !== 'undefined') {
    window.VoiceKit = VoiceKit;
}

})(typeof window !== 'undefined' ? window : globalThis);
