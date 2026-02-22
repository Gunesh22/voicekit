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

export class Widget {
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
