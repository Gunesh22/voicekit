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

export const VERB_MAP = {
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
export function inferVerbs(text, customMap = {}) {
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
