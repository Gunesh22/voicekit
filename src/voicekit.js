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

import { scanDOM } from './scanner.js';
import { Matcher } from './matcher.js';
import { SlotFiller } from './conversational.js';
import { Widget } from './widget.js';

export const VoiceKit = {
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
