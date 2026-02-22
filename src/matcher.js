/**
 * matcher.js
 * The 3-layer intent matching pipeline.
 * 
 * Layer 1: Exact regex pattern match (fastest)
 * Layer 2: Weighted fuzzy keyword match (verb=2.0, object=1.0)
 * Layer 3: Token bag overlap (last resort)
 */

import { extractEntities } from './entities.js';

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

export class Matcher {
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