# PocketPlay OS

A browser "home screen" for small web apps that you describe in a sentence,
then play, tweak, version and share, with every app isolated in a sandboxed
iframe. Works offline by default; a language model is optional.

[![CI](https://github.com/Xayn0/pocketplay-os/actions/workflows/ci.yml/badge.svg)](https://github.com/Xayn0/pocketplay-os/actions/workflows/ci.yml)
[![Pages](https://github.com/Xayn0/pocketplay-os/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/Xayn0/pocketplay-os/actions/workflows/deploy-pages.yml)

**Live demo:** <https://xayn0.github.io/pocketplay-os/>

![Home screen with starter apps and a template-built app](docs/screenshots/home.png)

| App builder | FlapSling starter | Phone: Sudoku from a prompt |
| --- | --- | --- |
| ![App builder dialog](docs/screenshots/builder.png) | ![FlapSling running in the sandbox](docs/screenshots/flapsling.png) | <img src="docs/screenshots/mobile-sudoku.png" alt="Sudoku on a phone viewport" width="260"> |

## What it does

- **Build from a prompt, offline.** "snake + shooter with obstacles, neon,
  turbo mode" becomes a playable app. The default engine is not a model: it
  routes the prompt by keywords to one of 8 built-in templates (arcade with
  combinable mechanics, Sudoku/2048/Minesweeper/Memory, physics sandbox,
  synth, drawing, timer and habits, converter/dice/wheel, flashcards) and
  personalizes it (title, icon, palette, control layout, modes, gravity and
  speed). Prompts outside those 8 types are flagged in the builder.
- **Optionally, a language model writes the app.** Pollinations or Puter
  (no key), OpenRouter, Gemini, Claude or OpenAI (your key, kept in the
  browser), or a local Ollama server. The output goes through the same
  verifier and sandbox.
- **Versions, not overwrites.** "Switch to light mode and move buttons to the
  top" adds version 2; the Time Machine rolls back.
- **Sharing without a server.** An app travels as an `lz-string`-compressed
  `#remix=` URL fragment, an `.osapp.json` file or standalone HTML.
- **Starters.** FlapSling (slingshot plus flap-to-steer), Chaos Pendulum Lab
  (RK4 double pendulums), BeatBox 16 (step sequencer), Mini EvoBot
  (neuroevolved walkers) and Gravity Wells (N-body orbits). The home screen
  also links three separate projects of mine (MuJoCo RL 3D, EvoBot 2D,
  NeuralLab), which load live from their own GitHub Pages sites.

## How it works

1. **Skill routing** (`src/engine/skills/`): weighted regular expressions score
   eight archetypes and detect mechanics, subjects and personalization hints.
   The archetype selects a fixed set of curated "skills", which decide the
   app's declared capabilities and, for model providers, the guidelines in the
   system prompt.
2. **Blueprint and rendering** (`blueprint.ts`, `archetypes/`, `render/`): the
   traits become a small `ToyBlueprint`, which is rendered into a complete HTML
   document (shared shell + archetype stage + engine script) and embedded in
   it, so later edits patch the blueprint instead of re-guessing the prompt.
3. **In-iframe runtime** (`src/engine/iframe-runtime/`): the engines are plain
   ES2019 scripts in real files, imported as text and inlined into the
   document. Large engines and the starter games are split into ordered
   fragments that share one closure.
4. **Verification** (`verifyToy.ts`, `src/runtime/verifier.ts`): blocks cookie,
   IndexedDB, `eval` and parent-window access and external scripts, repairs
   the shell, shims `localStorage`, and syntax-checks every inline script.
5. **Sandbox** (`src/runtime/bridge.ts`, `ToyRunner`): apps run in
   `<iframe sandbox="allow-scripts allow-forms allow-pointer-lock" srcdoc>`
   without `allow-same-origin`, behind a CSP with `connect-src 'none'`. They
   reach storage, haptics and toasts only through a `postMessage` bridge that
   checks the sender window and app id and enforces declared capabilities and
   per-app quotas (256 KB / 200 keys).

```mermaid
flowchart LR
  P[Prompt] --> R[Keyword skill routing]
  R --> B[Blueprint]
  B -->|default| T[Templates + iframe runtime]
  R -->|optional| M[LLM provider]
  T --> V[Verifier]
  M --> V
  V --> S[(localStorage vault)]
  S --> I[Sandboxed iframe + bridge]
```

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Tech stack

React 19, TypeScript, Vite 6, Tailwind CSS 4, Vitest + Testing Library +
JSDOM, Playwright, ESLint (typescript-eslint), `lz-string`, Capacitor 7 for
Android.

## Run locally

```bash
npm ci
npm run dev        # http://localhost:5173
npm run build      # type-check and build to dist/
npm run preview    # serve the production build
```

Optional developer keys: copy `.env.local.example` to `.env.local`. These are
`VITE_*` variables, so Vite embeds them in the bundle; use them for local
development only and never deploy a build made with them.

## Testing

```bash
npm run typecheck
npm run lint
npm test               # 200+ Vitest unit/integration tests
npx playwright install chromium   # once
npm run test:e2e       # Playwright on desktop, phone and tablet viewports
```

The unit tests execute every archetype in JSDOM with scripted input, check
bridge isolation between apps, the verifier's repairs and policies,
import/remix sanitization, and lint the assembled inline scripts. CI runs
typecheck, lint, tests and build on every push and pull request.

## Project structure

```
src/
  App.tsx, appModel.ts     state, vault hydration and migrations
  components/              home screen, builder, runner, modals
  engine/
    skills/                keyword routing and curated skills
    blueprint.ts, palette.ts
    archetypes/            per-archetype stage, controls and CSS
    render/                document shell and renderToyHtml
    iframe-runtime/        kit.js and engines that run inside the iframe
    providers/             optional LLM clients and prompts
    pipeline.ts, evolve.ts synthesizeToy / evolveToy
    verifyToy.ts, aiHtml.ts
  runtime/                 sandbox bridge, verifier, storage, remix/export
  starters/                starter games (style.css, body.html, game/*.js)
  lib/inlineScript.ts      joins script fragments for inlining
e2e/                       Playwright tests
docs/ARCHITECTURE.md
```

## Limitations

- The offline engine only knows 8 app types. It personalizes them, but it does
  not write new code; anything else needs a model provider, and model output
  quality varies.
- The static verifier is a quality gate based on pattern checks, not a proof
  of safety. The real boundary is the opaque-origin iframe plus CSP.
- Everything is stored in `localStorage` (no sync). API keys stored there are
  readable by any page on the `xayn0.github.io` origin, which all of my GitHub
  Pages projects share; use a dedicated or low-limit key, or self-host.
- The three linked studios are separate apps embedded without a sandbox
  (they need Web Workers); they are trusted by exact URL only.
- Pollinations is rate-limited to roughly one request per 45 seconds per IP.

## Android build

`.github/workflows/build-apk.yml` wraps the same web build with Capacitor and
publishes a debug-signed APK to the
[`latest-apk` release](https://github.com/Xayn0/pocketplay-os/releases/tag/latest-apk)
for sideloading. To build it locally (JDK 21 and the Android SDK required):

```bash
npm run build
npx cap add android            # once; android/ is generated, not committed
node scripts/configure-android.mjs
npx cap sync android
cd android && ./gradlew assembleDebug
```

## License

[MIT](LICENSE) © 2026 Zayn Alboudi
