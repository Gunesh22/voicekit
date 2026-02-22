# VoiceKit

**Zero-config chat SDK for any web app & Flutter app.**

Drop one script tag into any website or include the Flutter package, and your users can control your app through a chat interface — no AI, no API keys, no configuration required.

### Web
```html
<script src="voicekit.bundle.js"></script>
<script>VoiceKit.init();</script>
```

### Flutter
```dart
void main() {
  runApp(MyApp());
  VoiceKit.instance.init();
}

// In your UI
Stack(children: [MyChild(), VoiceKitWidget()])
```

VoiceKit scans your DOM (Web) or Semantics Tree (Flutter), figures out what buttons exist, and lets users control them with natural language.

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

**1. Scanner** — 
- **Web**: Scans every `button`, `a`, `input`, and `[role=button]`.
- **Flutter**: Walks the **Semantics Tree** to find interactive widgets with labels.

**2. Verb Map** — a hardcoded dictionary of 60+ root verbs and synonyms covering CRUD, navigation, forms, and media. "Begin", "launch", "activate" all map to `start`.

**3. Matcher** — a 3-layer intent engine:
- Layer 1: Exact label match
- Layer 2: Weighted fuzzy scoring (verbs 2x, objects 1x)
- Layer 3: Token bag overlap fallback

---

## Installation

### Web
Download `dist/voicekit.bundle.js` and include it via `<script>` tag.

### Flutter (Experimental)
Copy the `flutter_voicekit/lib` folder into your project. Native package coming soon.

---

## Project Structure

```
voicekit/
├── src/                # Web SDK Source (JS)
├── dist/               # Web Production bundle
├── flutter_voicekit/   # Flutter SDK Source (Dart)
│   ├── lib/            # Core logic + Flutter widgets
│   └── test/           # CLI test scripts
├── demo/               # Web Timer app demo
└── build.cjs           # Web Build script
```

---

## Conversational Commands

| Phrase | Effect |
|--------|--------|
| Any command | Normal execution |
| Command with missing param | Asks for the missing value |
| `cancel` / `never mind` | Exits slot-filling mode |
| New command mid-conversation| Preempts the old intent |

---

## Roadmap

- [x] Flutter Port (Alpha)
- [ ] Minified bundle (target: <12KB)
- [ ] Multi-language verb maps
- [ ] `data-voicekit` hint attributes
- [ ] npm & pub.dev packages

---

## License

MIT
