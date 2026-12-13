# Architecture

PocketPlay OS is a client-only React app. There is no backend: apps, their
versions and their saved data live in the browser, and every app runs in a
sandboxed iframe. This document describes how the pieces fit together, with
pointers to the code.

```mermaid
flowchart LR
  prompt[Prompt] --> route[skills/: keyword routing]
  route --> bp[blueprint.ts: ToyBlueprint + customization]
  bp -->|offline, default| render[render/ + archetypes/ + iframe-runtime/]
  route -->|optional| llm[providers/: LLM writes HTML]
  render --> verify[verifyToy.ts + runtime/verifier.ts]
  llm --> verify
  verify --> vault[(runtime/storage.ts: localStorage vault)]
  vault --> runner[ToyRunner: srcdoc iframe, CSP, bridge]
```

## 1. App model

`src/types/os.ts` defines the data model.

- A **`ToyApp`** has an id, slug, category, `customization` (title, icon,
  palette, control layout, creator name, extra modes), declared
  `capabilities` (storage, audio, haptics, canvas, motion) and a list of
  **`ToyVersion`**s.
- A version is immutable: its full HTML document, the prompt that produced it,
  a changelog, the skills used and a verification score. Evolving an app
  appends a version; the Time Machine switches `currentVersion` back. The
  vault keeps at most `MAX_APP_VERSIONS` (20) per app: the first, the active
  one and the newest (`capAppVersions`).
- Built-in starters (`src/starters/`) are ordinary `ToyApp`s with
  `isStarter: true`. Three of them are **linked studios**: entries that point
  at separate apps by the same author on `xayn0.github.io` (see section 5).

## 2. Building an app from a prompt

The default engine involves no model and no network. It is a deterministic
pipeline in `src/engine/`:

1. **Skill routing** (`skills/`). `extractTraits` lowercases the prompt and
   scores eight archetypes (arcade, puzzle, physics, music, art, timer,
   converter, study) with weighted regular expressions
   (`detect.ts: ARCHETYPE_SIGNALS`). Further detectors pick arcade mechanics
   that can be combined ("flappy + snake"), a subject per archetype (Sudoku vs.
   2048, orbit vs. pendulum, ...), palette and light/dark hints, control
   layout, extra modes ("turbo mode"), a creator name and an explicit title.
   `naming.ts` derives a title and icon. `routeSkills` maps the archetype to a
   fixed set of curated skills (`registry.ts`); skills determine the declared
   capabilities and, for model providers, the guidelines in the system prompt.
   If no archetype scores, `matchedKnownArchetype` is false and the UI says
   which template would be built instead.
2. **Blueprint** (`blueprint.ts`). The traits become a small `ToyBlueprint`
   (archetype, mechanics, gravity/speed multipliers, subject). The blueprint is
   embedded in the document as `<meta name="pp-blueprint">`, so evolution can
   patch it later without re-guessing from the prompt.
3. **Rendering** (`render/document.ts`). `renderToyHtml` combines the shared
   shell (`render/shell.css`, header, mode pills, control bar, toast) with the
   archetype module from `archetypes/` (stage markup, buttons, CSS, engine
   config) and inlines three scripts: `PP_CFG` (JSON config), the shared kit
   and the archetype engine from `iframe-runtime/`.
4. **Verification** (section 4), then the version is saved.

**Evolution** (`evolve.ts`) runs the same detectors on a change request
("switch to light mode and move buttons to top"), diffs the result against the
current blueprint and customization, and re-renders. The changelog lists the
concrete changes.

### Optional model providers

`providers/` can ask a language model to write the whole document instead:
Pollinations and Puter (no key), OpenRouter, Gemini, Claude and OpenAI (the
user's key, stored in the browser) or a local Ollama server. The system prompt
(`prompts.ts`) contains the bridge contract, the sandbox rules, the selected
skills' guidelines and the user's personalization. The reply's HTML is
extracted, marked with `<meta name="pp-origin" content="ai">` and verified; one
repair round-trip with the verifier's errors is attempted for providers
without a strict rate limit. Failures surface in the UI; falling back to the
offline templates only happens when the user asks for it.

## 3. The in-iframe runtime

Built-in documents are self-contained. Their scripts live in real files in
`src/engine/iframe-runtime/` and are imported as text with Vite's `?raw`:

- `kit.js` defines `window.PPKit`: storage through the bridge with an
  in-memory fallback, Web Audio helpers, haptics, toasts, theme and layout
  application, play modes, canvas fitting for high-DPI screens and button
  wiring.
- `engines/*.js` are archetype engines. `guardedEngine` wraps each one in an
  IIFE that binds `K = window.PPKit` and reports thrown errors.
- The arcade and puzzle engines are split into `NN-topic.js` fragments that
  are concatenated in order into one closure (`src/lib/inlineScript.ts`).

Starter games (`src/starters/<name>/`) use the same approach: `style.css`,
`body.html` and `game/NN-topic.js` fragments, filled with `__TOKEN__`
placeholders by `starters/shared/document.ts`.

The scripts are ES2019 classic scripts and must never touch web storage,
cookies, `eval` or the parent window. ESLint enforces this per file
(`eslint.config.js`), and `src/__tests__/inlineScripts.lint.test.ts` lints the
assembled scripts for undefined and unused names, because fragments cannot be
resolved file by file.

## 4. Sandbox and verification

**The iframe is the security boundary.** `ToyRunner` renders every user-made,
imported or built-in document as

```html
<iframe sandbox="allow-scripts allow-forms allow-pointer-lock" srcdoc="...">
```

without `allow-same-origin`, so the document has an opaque origin: it cannot
read the host's `localStorage` (where the vault and API keys are), cookies or
DOM. `runtime/bridge.ts` prepends, at byte 0 of the document:

- a CSP `<meta>`: `default-src 'none'`, inline scripts and styles only,
  `data:`/`blob:` media, `connect-src 'none'`, `form-action 'none'`, so the
  app cannot make network requests;
- the `window.PocketPlay` SDK, which talks to the host over `postMessage`.

On the host side `createHostBridgeHandler` accepts a message only if
`event.source` is that iframe's window and the message carries the app's id;
while the iframe window is unknown, everything is dropped. Capabilities are
enforced on the host (e.g. storage RPCs fail when the app did not declare
storage). App storage is namespaced per app id and capped at 256 KB / 200
keys. If a document navigates its frame away, the runner reloads the clean
`srcdoc`; after repeated attempts it halts the app.

**Static verification** runs before a version is saved, shared or imported.
It is a quality and policy gate, not the security boundary:

- `engine/verifyToy.ts` blocks obvious escapes (`document.cookie`,
  `indexedDB`, `eval`, `new Function`, `window.top`/`parent`, external
  scripts) and strips external stylesheet links.
- `runtime/verifier.ts` repairs the document shell (doctype, viewport,
  `<head>`/`<body>`), replaces `localStorage`/`sessionStorage` use with an
  in-memory shim, checks inline scripts for syntax errors (parsed with
  `new Function` on the host, never executed), and applies prompt policies
  (trademarked names, harmful requests). Tag checks use a linear scanner so
  hostile input cannot trigger quadratic regex backtracking.

## 5. Linked studios

`starters/linkedStudios.ts` adds MuJoCo RL 3D, EvoBot 2D and NeuralLab: three
separate projects hosted on GitHub Pages. They open in a normal iframe,
because they need same-origin features such as Web Workers (they fail inside
an opaque-origin sandbox). They share the `https://xayn0.github.io` origin
with PocketPlay anyway, so a sandbox would not isolate them from its storage.
Only the three exact URLs are trusted, and only on built-in entries; imported
apps cannot set `hostedUrl` or `isStarter`.

## 6. Storage, sharing and offline use

- `runtime/storage.ts` stores apps, preferences, the provider config and
  per-app data in `localStorage` under `pocketplay:v1:*`, with an in-memory
  fallback when storage is blocked or full (the UI warns that changes will not
  survive a restart).
- `runtime/remix.ts` shares an app as an `lz-string`-compressed `#remix=` URL
  fragment (never sent to a server), exports `.osapp.json` files and
  standalone HTML, and sanitizes everything it imports.
- `public/sw.js` is a network-first service worker that caches the app shell
  so the PWA opens offline. Its cache names are prefixed because other apps
  share the origin.
- The Android build wraps the same `dist/` with Capacitor
  (`capacitor.config.ts`, `scripts/configure-android.mjs`).

## 7. Tests

- `src/engine/__tests__`: routing, rendering, verification, providers (with
  mocked `fetch`), evolution, and every archetype executed in JSDOM with
  scripted input.
- `src/runtime/__tests__`: bridge isolation, storage, quotas, remix and import
  sanitization, verifier repairs.
- `src/starters/__tests__`: starter documents and linked-studio allowlist.
- `src/components/__tests__`: React flows with Testing Library.
- `e2e/`: Playwright on desktop, phone and tablet viewports against the
  production build.
