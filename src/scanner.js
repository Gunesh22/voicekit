/**
 * scanner.js
 * The "Magic" DOM Scanner — auto-discovers interactive elements
 * and infers actions with zero developer configuration.
 */

import { inferVerbs } from './verbmap.js';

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
export function scanDOM(root, customSynonyms = {}) {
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
