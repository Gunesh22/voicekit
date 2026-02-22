# VoiceKit

**Zero-config chat SDK for any web app.**

Drop one script tag into any website and your users can control it through a chat interface — no AI, no API keys, no configuration required.

```html
<script src="voicekit.bundle.js"></script>
<script>VoiceKit.init();</script>
```

That's it. VoiceKit scans your DOM, figures out what buttons and inputs exist, and lets users control them with natural language.

---

## Demo

> User: "start timer for 10 minutes"  
> VoiceKit: Done! I've triggered "Start Timer".

> User: "begin countdown"  
> VoiceKit: Sure! How long should it run?  
> User: "5 minutes"  
> VoiceKit: Done! I've triggered "Start Timer".

> User: "reset"  
> VoiceKit: Done! I've triggered "Reset Settings".

---

## How It Works

VoiceKit has no runtime AI. Instead it uses three layers:

**1. DOM Scanner** — on init, scans every `button`, `a`, `input[type=submit]`, and `[role=button]` on the page. Walks up 3 levels of parent context to understand what section each button belongs to.

**2. Verb Map** — a hardcoded dictionary of 60+ root verbs and synonyms covering CRUD, navigation, forms, and media. "Begin", "launch", "activate" all map to `start`. "Wipe", "clear", "restart" all map to `reset`.

**3. Matcher** — a 3-layer intent engine:
- Layer 1: Exact label match
- Layer 2: Weighted fuzzy scoring (verbs weight 2x, objects weight 1x)
- Layer 3: Token bag overlap fallback

If a command matches but is missing a parameter (e.g. "start timer" with no duration), VoiceKit enters conversational slot-filling mode and asks for it.

---

## Installation

### Option A — Script tag (simplest)
```html
<script src="https://cdn.jsdelivr.net/npm/voicekit/dist/voicekit.bundle.js"></script>
<script>VoiceKit.init();</script>
```

### Option B — Download
Download `dist/voicekit.bundle.js` from this repo and include it in your project.

### Option C — npm (coming soon)
```bash
npm install voicekit
```

---

## Configuration

```js
VoiceKit.init({
  // Custom verb synonyms for your domain
  synonyms: {
    'purchase': ['buy', 'order', 'checkout'],
    'wishlist': ['save', 'favourite', 'bookmark']
  },

  // Widget appearance
  themeColor: '#6366f1',   // default: indigo
  position: 'bottom-right', // default

  // Custom greeting message
  greeting: 'Hi! Try saying "add to cart" or "checkout".',

  // Log indexed actions to console
  debug: true
});
```

---

## Console API

```js
// See all indexed actions
VoiceKit.debug()

// Process a command programmatically
VoiceKit.process("start timer for 10 minutes")

// Manually trigger a re-scan (after DOM changes)
VoiceKit.refresh()
```

---

## Conversational Commands

VoiceKit handles multi-turn conversations automatically:

| Phrase | Effect |
|--------|--------|
| Any command | Normal execution |
| Command with missing param | Asks for the missing value |
| `cancel` / `never mind` / `forget it` | Exits slot-filling mode |
| New command mid-conversation | Preempts the old intent (confidence > 0.5) |

State auto-resets after 30 seconds of inactivity.

---

## What Works Out of the Box

| Element Type | Supported |
|---|---|
| `<button>` | ✅ |
| `<a>` (in main content) | ✅ |
| `<input type="submit">` | ✅ |
| `[role="button"]` | ✅ |
| Search inputs | ✅ Auto-detected |
| Form inputs (fill + submit) | ✅ |
| Shadow DOM / Web Components | ✅ |
| Dynamic content (React/Vue) | ✅ Via MutationObserver |
| Icon-only buttons | ⚠️ Needs `aria-label` |
| Drag-and-drop / Sliders | ❌ v2 roadmap |

---

## Extending the Verb Map

VoiceKit ships with 60+ root verbs. For domain-specific apps, extend it:

```js
VoiceKit.init({
  synonyms: {
    'play':  ['watch', 'stream', 'resume', 'queue'],
    'mute':  ['silence', 'quiet', 'shush'],
    'like':  ['heart', 'favourite', 'star', 'upvote'],
  }
});
```

Community domain maps (e-commerce, SaaS, media) — contributions welcome.

---

## Project Structure

```
voicekit/
├── src/
│   ├── entities.js       # Entity extractors (duration, color, date...)
│   ├── verbmap.js        # 60+ root verbs + synonym map
│   ├── matcher.js        # 3-layer intent matching engine
│   ├── scanner.js        # DOM auto-discovery
│   ├── conversational.js # Slot filling + state management
│   ├── widget.js         # Shadow DOM chat UI
│   └── voicekit.js       # Main entry point
├── dist/
│   └── voicekit.bundle.js  # Production bundle (~32KB)
├── demo/
│   └── index.html          # Timer app demo
└── build.cjs               # Build script (node build.cjs)
```

---

## Building from Source

```bash
git clone https://github.com/yourname/voicekit
cd voicekit
node build.cjs
# Output: dist/voicekit.bundle.js
```

No npm install required. Zero dependencies.

---

## Limitations (v0.1.0)

- English only (verb map is English)
- Buttons must have readable text, `aria-label`, or `title`
- Complex components (sliders, color pickers, drag-and-drop) need manual hints
- Not tested on all frameworks — please report issues

---

## Roadmap

- [ ] Minified bundle (target: <12KB)
- [ ] Input filling improvements
- [ ] Multi-language verb maps
- [ ] Slider / range input support
- [ ] `data-voicekit` hint attributes for custom components
- [ ] npm package
- [ ] Analytics dashboard (optional SaaS layer)

---

## Contributing

The most valuable contributions right now:

1. **Real-world test reports** — drop the bundle into an app and open an issue with what worked and what didn't
2. **Domain synonym maps** — e-commerce, SaaS, media player verb maps
3. **Bug reports** — especially edge cases in DOM scanning

---

## License

MIT
