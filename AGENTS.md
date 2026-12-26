# EasyBunpou UI & Platform Engineering Rules

All UI changes, new views, and Android/Web features in EasyBunpou MUST adhere to the following rules so layout, accessibility, motion, and native platform capabilities remain consistent across Desktop, Tablet, and Phone.

## 1. Flexbox & Search Box Consistency
- **Never** assign a non-zero `flex-basis` (e.g. `flex: 1 1 200px`) or `max-width` to shared `.search-box` utility classes. Inside `flex-direction: column` containers (such as sidebars, panes, and toolbars), `flex-basis` controls **vertical height**, causing search bars to float with large empty vertical gaps on tablet and desktop screens.
- Keep `.search-box` layout-neutral (`width: 100%; flex: 0 0 auto; min-width: 0;`). Apply horizontal flex growth (`flex: 1 1 180px; max-width: ...`) **only** through explicit horizontal-row modifier classes (`.catalog-search-box`, `.priority-search-box`, `.checklist-search-box`).
- Always verify every `<input>` inside `.search-box` sits flush with its adjacent filter chips/controls with zero floating vertical gap.

## 2. Locked Workspace & Multi-Breakpoint Layout
- Views marked `workspaceLocked` in `src/App.tsx` must have a root shell with `display: flex; flex-direction: column; height: 100%; min-height: 0; overflow: hidden;`, a `flex-shrink: 0` sticky topbar, and scrollable panes with `min-height: 0; overflow-y: auto; overscroll-behavior: contain;`.
- Verify every view across all three breakpoints:
  - Desktop (`>= 1024px`, full sidebar)
  - Tablet (`640px–1023px`, rail + split/compact paning, and landscape tablets)
  - Phone (`< 640px`, topbar + 8-tab bottom nav + single-pane drill-down)

## 3. Progressive Disclosure & Clean Workspace
- Secondary configuration panels (practice filters, audio speed/auto-play settings, advanced options) must be **toggleable and collapsed by default** behind a sleek compact summary bar showing active status and a clear toggle button.
- Explanations of grammatical concepts, group classifications, and badges belong in a native modal `<dialog closedby="any">` info popup triggered from a dedicated header button (never permanently occupying main study canvas space).
- Every `<dialog closedby="any">` must attach `attachClosedByFallback(dialog)` from `src/lib/dialog.ts`, provide `aria-labelledby`, and include a visible close button.

## 4. Fluid & Tactile Motion
- Use EasyBunpou's `--ease`, `--dur-fast`, `--dur-med`, and `--dur-slow` tokens for hover, press, tab switches, 3D card flips (`rotateY(180deg)`), and smooth CSS grid accordions (`grid-template-rows: 0fr` → `1fr`).
- Always respect `@media (prefers-reduced-motion: reduce)` by disabling transforms/keyframes when the user prefers reduced motion.

## 5. Cross-Platform Audio & TTS (Web + Capacitor Android)
- Android WebView does **not** reliably expose `window.speechSynthesis`. Never call `window.speechSynthesis` directly inside UI components.
- Route all Japanese text-to-speech through `src/lib/speech.ts` (`speakJapanese`, `stopSpeech`, `isSpeechSupported`), which uses the native Android `NativeTts` Capacitor plugin when running natively and falls back to Web Speech API on desktop/mobile browsers.
- Keep `<queries><intent><action android:name="android.intent.action.TTS_SERVICE" /></intent></queries>` in `android/app/src/main/AndroidManifest.xml` so Android 11+ devices can bind to the system TTS engine.
