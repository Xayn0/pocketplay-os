# PocketPlay OS

**A tiny personal "app OS" for toys you describe, play, evolve, and share — no account, no backend, no API key required.**

[![CI](https://github.com/Xayn0/pocketplay-os/actions/workflows/ci.yml/badge.svg)](https://github.com/Xayn0/pocketplay-os/actions/workflows/ci.yml)
[![Pages](https://github.com/Xayn0/pocketplay-os/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/Xayn0/pocketplay-os/actions/workflows/deploy-pages.yml)
[![APK](https://github.com/Xayn0/pocketplay-os/actions/workflows/build-apk.yml/badge.svg)](https://github.com/Xayn0/pocketplay-os/actions/workflows/build-apk.yml)

## Quick links

| | |
| --- | --- |
| 🌐 **Live website / PWA** | <https://xayn0.github.io/pocketplay-os/> |
| 📱 **Direct Android `.apk` download** | <https://github.com/Xayn0/pocketplay-os/releases/download/latest-apk/PocketPlay-OS-debug.apk> |
| 📦 **Latest release page** | <https://github.com/Xayn0/pocketplay-os/releases/tag/latest-apk> |

> **Installing the APK:** it is a *debug-signed* build for sideloading, not a Play Store release. Open the link on your phone and allow "Install unknown apps" for your browser when Android asks. The link always points to the newest build from `main`.

## What it does

- **Zero-API Smart Synthesizer + Curated Skill Router.** Describe a toy ("Dodger + gravity flip arcade game with turbo mode") and a local router picks curated skills (physics, audio, AI, UI) and assembles a working mini-app entirely in the browser. No network call, no key.
- **Flagship starters.** **FlapSling** (slingshot × Flappy demolition) ships as the default game, alongside **Chaos Pendulum Lab** (RK4 butterfly-effect sandbox), **BeatBox 16** (16-step synth & groovebox) and **Mini EvoBot** (2D neuroevolution walker).
- **Opaque sandbox.** Every toy runs in an `<iframe sandbox="allow-scripts">` *without* `allow-same-origin`, so generated code can't touch the host's storage or DOM. It talks to the OS only through a narrow message bridge.
- **Time Machine versioning.** Evolving a toy ("switch to light mode and move buttons to top") adds a new version instead of overwriting; roll back to any earlier one.
- **Zero-backend sharing.** A toy travels as an `#remix=<lz-string>` URL fragment. Open the link and you can play it and fork it.
- **Optional BYOK / Ollama.** Want freer-form generation? Plug in your own provider key, or point at a local Ollama server. Both are strictly opt-in; the default path never leaves your device.

## Architecture

| Path | Responsibility |
| --- | --- |
| `src/App.tsx`, `src/components/` | OS home screen, creator, runner, Time Machine, settings |
| `src/engine/` | Skill router, zero-API synthesizer, multi-version evolver, optional BYOK/Ollama providers |
| `src/runtime/` | Sandbox bridge, verifier, local storage, `#remix=` encoding |
| `src/starters/` | FlapSling and the curated starter toys |
| `src/types/` | Shared types |
| `capacitor.config.ts`, `scripts/configure-android.mjs` | Capacitor Android wrapper and post-`cap add` hardening (HTTPS-only, resizable, no dangerous permissions) |
| `e2e/`, `playwright.config.ts` | Playwright suite on desktop, phone and tablet viewports (Chromium) |
| `.github/workflows/` | `ci.yml` (typecheck, unit tests, build), `deploy-pages.yml` (GitHub Pages), `build-apk.yml` (APK + `latest-apk` release) |

Stack: React 19, TypeScript, Vite, Tailwind CSS 4, Vitest, Capacitor 7, Playwright.

## Commands

```bash
npm install            # install dependencies
npm run dev            # start the Vite dev server
npm test               # unit + integration tests (Vitest)
npm run typecheck      # tsc --noEmit
npm run build          # type-check and produce dist/
npm run test:e2e       # Playwright E2E (serves a production preview on :4173)
npm run cap:sync       # build, then sync dist/ into the Android project
```

First-time E2E setup: `npx playwright install chromium`.

### Building the Android app locally

```bash
npm run build
npx cap add android            # once; android/ is generated, not committed
node scripts/configure-android.mjs
npx cap sync android
cd android && ./gradlew assembleDebug
```

Requires JDK 21 and the Android SDK. CI does exactly this in `build-apk.yml`.

## Honest status

- The APK is a debug build. A signed, Play-ready release is a separate step (see the launch guide).
- The Zero-API synthesizer composes from curated skills; it is not a general-purpose code generator. Free-form generation needs the optional BYOK/Ollama path.
- Toys live in your browser/app storage; nothing is synced anywhere unless you share a `#remix=` link.

## Docs

- [Market research & strategic evaluation](docs/MARKET_RESEARCH_AND_EVALUATION.md)
- [Google Play launch guide](docs/GOOGLE_PLAY_LAUNCH_GUIDE.md)
