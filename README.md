# Tibbet

**Little tools that feel good.** Ten small, satisfying tools in one tidy app for everyday computer chores. Works offline, no account, and your files and notes stay on your device.

- **Live PWA (preview):** https://tibbet-1wdlzq-preview.freebuff.site
- **Repository:** https://github.com/JamesEdwardMcGee/tibbet
- **Marketplace target:** Microsoft Store (PWA package via PWABuilder). The app and listing are ready; submission needs the account owner. See [docs/microsoft-store-submission.md](docs/microsoft-store-submission.md).

![Tibbet home](store-assets/screenshots/01-tibbet-home.png)

## The deck

| Tool | What it does | Nice details |
| --- | --- | --- |
| **Dictate** | Turns speech into text with your browser's speech recognition, or with Groq voice when you add your own Groq API key. | Voice commands with an “insert” prefix (“insert comma”, “insert period”, “insert new line”, and more), an editable transcript you can fix by hand, 10 languages, voice-command switch, optional Groq voice with your own key (the key stays in this browser; audio goes only to Groq; remove the key to switch back), copy, save to Snippets, draft auto-save, clear with Undo, and plain-language microphone and network errors. |
| **Island** | A mini timer and pinned note that float above your other windows. | Opens an always-on-top window with Document Picture-in-Picture (Edge, Chrome, and other supporting desktop browsers). The compact bar shows the clock, play/pause, and a note preview. It expands to presets (3, 5, 10, 25 minutes), +1 minute, reset, and a note field. A soft chime plays when time is up. Falls back to a small popup window when always-on-top is not available, and shows a hint if the browser blocks it. |
| **Macro Deck** | Runs a one-click routine: open links, draft an email, and copy text. | Three starter macros (each opens at most one tab, so a single click runs it all), a step editor (open link, draft email, copy text) with reorder and remove, helpful validation, copies text before opening tabs, shows blocked tabs as selectable links, `Ctrl+Enter` or `⌘+Enter` to run, delete with Undo, auto-save. If a macro copies several blocks, the clipboard keeps the last one. |
| **Clean Paste** | Tidies messy text copied from PDFs, emails, and the web. | Six optional fixes: curly quotes, em/en dashes, hidden characters, spacing, list markers, empty lines. Live diff stats, one-click copy, `Ctrl+Enter` shortcut. |
| **Privacy Blur** | Hides private parts of a screenshot before you share it. | Mosaic and blackout brushes in three sizes, undo, clear, copy, save PNG. Pixels are replaced, not just covered. Accepts drop, paste, or file picker. |
| **Drop Chute** | Makes photos much smaller. | Up to 12 images at once; WebP, JPEG, or PNG; max width and quality controls; before/after sizes and savings; save one or all. |
| **Grab Text** | Copies the words out of a screenshot on your device. | Accepts drop, paste, or file picker. Editable result, confidence pill, plain-language progress, copy, demo note, clear and retry. Reads English text with a text reader bundled in the app (Tesseract); no uploads. Works offline after the first read. |
| **Snippets** | Keeps text you type again and again one click away. | Starter snippets, search, auto-save on device, copy, delete with Undo. |
| **Desk Dial** | A timer you set by turning a big, tactile knob. | Drag or use arrow keys; presets for 3, 5, 25, and 45 minutes; soft Web Audio chime; optional desktop alert; +1 minute; countdown in the tab title. |
| **Read To Me** | Reads text aloud and follows along. | Browser/OS voices, speed control, pause/resume/stop, automatic retry with the default voice if a chosen voice fails. |

Three more ideas (Clip Stash, Color Pick, Local Whisper) are shown as non-clickable "Soon" cards on the home screen.

## Why it feels different

- **Local first.** Text, images, screenshot words, snippets, macros, the Island timer and note, and dictation drafts are handled in the browser on the device. There is no Tibbet backend, no account, no analytics, and no ads. Grab Text uses a text reader bundled with Tibbet, so screenshots never go to a third party. Dictate uses the browser's speech recognition by default: Edge and Chrome usually send audio to the browser maker's speech service, while Firefox 160 and later do speech recognition on the device. If you add your own Groq API key, Dictate records audio and sends it only to Groq (api.groq.com); the key stays in local storage and Tibbet never sees it, the audio, or the transcript.
- **Installable PWA.** Valid web manifest, maskable icons, shortcuts, 10 screenshots, and a service worker for offline use.
- **One calm design system.** Warm paper background, serif display type, bold card colours, clear focus styles, reduced-motion support, and responsive layouts from 390 px to 1920 px.
- **Small, honest tools.** Each card does one job and gets out of the way.

## Run it

Built and tested with Node 24 and npm 11.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # type-check and build to dist/
npm run preview    # serve dist/ on http://localhost:4173
npm test           # 64 unit tests (clean, speech, dictate, groq-voice, macros, island, grabtext)
npm run typecheck
npm run assets     # regenerate icons, store logo, share image, text-reader files, manifest JPEGs
```

## Privacy

Tibbet does not collect, store, sell, or share personal data. Clean Paste text is not saved. Snippets, macros, the Dictate draft, the Island timer and note, the Clean Paste recipe, and tool settings are kept in local storage on the device. Read To Me uses the voices the browser provides; some browser voices use an internet service, so pick a voice marked "on device" for private text. By default Dictate depends on the browser's speech service: Edge and Chrome usually send audio to their speech service, and Firefox 160+ recognizes speech on the device. If you add your own Groq API key, the key is kept in local storage on the device and audio goes only to Groq's speech-to-text service (api.groq.com) under [Groq's privacy policy](https://groq.com/privacy-policy); Tibbet itself never receives your key, audio, or transcript. Groq bills your Groq account, with a 10-second minimum per request. Grab Text reads words from screenshots with a text reader bundled in the app; the screenshot and its words stay in memory and are never uploaded. The first read downloads the reader files from the site and the browser keeps them for offline use.

The policy is published in the app at `/privacy` and in [docs/privacy-policy.md](docs/privacy-policy.md). Support is at `/support` and https://github.com/JamesEdwardMcGee/tibbet/issues.

## PWA and store assets

- `public/manifest.webmanifest` — name, icons, 10 wide screenshots, 4 shortcuts, standalone display.
- `public/sw.js` — network-first for pages with an offline fallback, cache-first for static assets, and an app-shell precache stamped into `dist/sw.js` by `scripts/stamp-sw.mjs` after each build (cache `tibbet-v1.2.0`).
- `store-assets/screenshots/` — ten 1440×900 PNG screenshots for the Microsoft Store listing (home, Dictate, Island, Macro Deck, Clean Paste, Desk Dial, Privacy Blur, Drop Chute, Read To Me, Grab Text).
- `store-assets/store-logo-300.png` — 300×300 Store logo (generated by `npm run assets`).
- `public/screenshots/` — JPEG copies for the web manifest (generated from the PNGs by `npm run assets`).
- [docs/store-listing.md](docs/store-listing.md) — ready-to-paste listing copy, URLs, and field values.
- [docs/microsoft-store-submission.md](docs/microsoft-store-submission.md) — step-by-step Partner Center and PWABuilder runbook.

## Hosting

The site is a static Cloudflare Worker. `deploy.json` points at `site/worker.js`, which serves `dist/` through `env.ASSETS.fetch(request)` with `spa: true` so client-side routes such as `/tools/dictate` work on direct load.

- Preview (live): https://tibbet-1wdlzq-preview.freebuff.site
- Production URL (after publishing production): https://tibbet-1wdlzq.freebuff.site

After any app change: `npm run build`, then deploy the new `dist/` with the same manifest.

## Project structure

```text
src/
  App.tsx, main.tsx, tools.ts, styles.css
  components/     Brand, Toast, ToolHeader, ToolArt
  lib/            clean, speech, dictate, groq-voice, macros, island, grabtext, grabtext-image, ocr, clipboard, storage, audio, format, router
  pages/          Home, Privacy, Support, NotFound
  styles/         base, home, tools, extra-tools, tools-media, grab-text
  tools/          Dictate, Island, Macros, CleanPaste, PrivacyBlur, DropChute, GrabText, Snippets, DeskDial, ReadToMe
public/           manifest, service worker, SVG icon sources, robots.txt, ocr/ (generated)
scripts/          generate-assets.mjs (icons, logo, share image, text-reader files, screenshot JPEGs), stamp-sw.mjs (app-shell precache)
site/worker.js    Static asset worker for hosting
store-assets/     Store screenshots (PNG), Store logo
docs/             Listing copy, privacy policy, Store submission runbook
```

## Known limits

- **True OS-level hotkeys and key macros are not possible in a PWA.** Macro Deck runs routines inside the browser: it copies text and opens links and email drafts. It cannot press keys in other apps. Browsers allow one new tab per click unless pop-ups are allowed for Tibbet, so extra tabs appear as links in the result card. Dictate also has no global hotkey; open Tibbet and press Start listening.
- **Island always-on-top needs Document Picture-in-Picture.** Edge and Chrome on desktop support it. The real always-on-top window could not be opened in the headless test browser (it crashed that browser), so the PiP integration path was checked with a stand-in window and the small-window fallback was checked for real. Try the always-on-top window in Edge or Chrome on Windows.
- **Dictate needs a microphone.** Browser speech was checked in headless Chrome with a simulated speech engine, not with a real microphone. Edge and Chrome usually send audio to their speech service, so they need an internet connection. Firefox 160+ on desktop recognizes speech on the device. Groq voice needs a browser that can record audio, a microphone, and an internet connection. It was checked with a simulated microphone and mocked Groq responses, plus a live key check against Groq with an invalid key; a valid key with real speech has not been transcribed end to end in this build. Groq receives words in pieces after about 10 seconds of speech or when you stop, and Groq bills each request with a 10-second minimum. The key is stored in local storage on the device and sent only to Groq.
- **Read-aloud voice quality and word highlighting depend on the browser and voice.** Spoken audio and word highlighting could not be heard or seen in the headless test browser.
- **Grab Text reads English text and works best on sharp, printed screenshots.** Accuracy varies with image quality, small type, and stylised lettering; check the words before you use them. The first read needs an internet connection to load the bundled text reader (about 4.3 MB compressed, cached afterwards). If that download fails, Tibbet shows a plain error with a Try again button. The reader files are generated into `public/ocr/` at build time.
- **No sync between devices.** Clearing site data or uninstalling the app removes local snippets, macros, drafts, notes, and settings.
- **The Microsoft Store package has not been generated or submitted yet.** That needs a Partner Center account and identity values that only the account owner can create.

## License

MIT © 2026 James McGee. See [LICENSE](LICENSE).
