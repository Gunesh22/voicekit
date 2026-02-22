/**
 * entities.js
 * Pre-built regex extractors for common data types.
 * Add new extractors here to support more entity types globally.
 */

export const ENTITIES = {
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
export function extractEntities(input) {
    const found = {};
    for (const [key, regex] of Object.entries(ENTITIES)) {
        const match = input.match(regex);
        if (match) found[key] = match[0];
    }
    return found;
}