# PocketPlay OS — Google Play Launch, Compliance & Short-Form Growth Playbook

**Date:** December 12, 2026
**Audience:** Solo AI / physics / robotics student founder shipping PocketPlay OS on Android
**Companion doc:** [`docs/MARKET_RESEARCH_AND_EVALUATION.md`](./MARKET_RESEARCH_AND_EVALUATION.md) (pricing, fee, and policy figures below come from §4–§5 of that doc unless stated otherwise)
**Codebase snapshot:** updated through Milestone 2 (`main`)

> **How to read this guide.** Every code reference points at files verified in the repository. Items tagged **`[GAP]`** are remaining pre-Google-Play submission steps (not yet finished for production Store release). Re-check Play Console help pages the week you submit; policy dates move.

---

## Table of Contents

0. [Pre-Flight: What Exists vs. What Play Needs](#0-pre-flight-what-exists-vs-what-play-needs)
1. [Day 0 — Install on Your Phone Today (Before Play)](#1-day-0--install-on-your-phone-today-before-play)
2. [Play Console Account & 14-Day Closed Testing Roadmap](#2-play-console-account--14-day-closed-testing-roadmap)
3. [Technical & Store-Policy Compliance Audit (Tied to Our Code)](#3-technical--store-policy-compliance-audit-tied-to-our-code)
4. [Monetization & Unit Economics for Play v1](#4-monetization--unit-economics-for-play-v1)
5. [Store Listing, Short-Form Video & LinkedIn Launch Playbook](#5-store-listing-short-form-video--linkedin-launch-playbook)
6. [Week 1–4 Metrics Checklist](#6-week-14-metrics-checklist)
7. [Master Submission Checklist](#7-master-submission-checklist)

---

## 0. Pre-Flight: What Exists vs. What Play Needs

| Area | Status on `main` | Where |
|---|---|---|
| Sandboxed mini-app runtime (CSP, opaque-origin iframe, origin/source-checked bridge) | ✅ Implemented | `src/runtime/bridge.ts` — `SANDBOX_CSP`, `buildSandboxedSrcDoc`, `createHostBridgeHandler` |
| Per-app isolated storage vault | ✅ Implemented | `src/runtime/bridge.ts` `createAppStorageAdapter` → `src/runtime/storage.ts` `getAppStorageData` / `setAppStorageValue` (keys `pocketplay:v1:appdata:<appId>`) |
| Static security + policy gate with auto-repair | ✅ Implemented | `src/runtime/verifier.ts` — `verifyAndRepairToy` |
| Untrusted share/import re-verification | ✅ Implemented | `src/runtime/remix.ts` — `decodeRemixHash`, `importOsAppJson`, `exportStandaloneHtml` |
| Offline zero-API synthesizer + evolver | ✅ Implemented | `src/engine/synthesizer.ts` — `synthesizeToy`, `evolveToy`, `planEvolution`, `verifyToyHtml` |
| Optional BYOK providers (Gemini / Claude / OpenAI / local Ollama) | ✅ Implemented (off by default: `DEFAULT_PROVIDER_CONFIG = { mode: 'builtin-smart' }`) | `src/engine/providers.ts`, `src/runtime/storage.ts`, `src/components/SettingsModal.tsx` |
| Time Machine rollback | ✅ Implemented | `src/runtime/storage.ts` (`rollbackAppVersion`) + `src/components/TimeMachineModal.tsx` |
| Starters: FlapSling, Chaos Pendulum Lab (RK4), Mini EvoBot, BeatBox 16 | ✅ Implemented | `src/starters/flapSling.ts`, `chaosPendulum.ts`, `miniEvoWalker.ts`, `pocketSynth.ts` |
| Home-screen UI shell, Guided Creator, Sandboxed Runner, Customize & Inspector | ✅ Implemented | `src/App.tsx`, `src/components/HomeScreen.tsx`, `CreatorStudio.tsx`, `ToyRunner.tsx`, `CustomizeModal.tsx`, `InspectorModal.tsx` |
| In-app **Report / Flag** (`ReportModal`) | ✅ Implemented (local audit log + instant delete) | `src/components/ReportModal.tsx` (wired into `ToyRunner.tsx`) |
| Prompt-policy gate on generation & evolution paths | ✅ Implemented | `src/components/CreatorStudio.tsx` + `src/App.tsx` run `verifyAndRepairToy` pre-flight & post-build |
| Capacitor config + Android configuration script + debug APK CI | ✅ Implemented | `capacitor.config.ts`, `scripts/configure-android.mjs`, `.github/workflows/build-apk.yml` |
| GitHub Actions CI + GitHub Pages deploy | ✅ Implemented | `.github/workflows/ci.yml`, `.github/workflows/deploy-pages.yml` |
| PWA manifest + service worker + icons | ✅ Implemented (SVG + raster PNG 192/512) | `public/manifest.webmanifest`, `public/sw.js`, `public/icon.svg`, `public/icon-192.png`, `public/icon-512.png`, `index.html`, `src/main.tsx` |
| Raster PNG launcher icons (render script + Android mipmaps/adaptive icon) | ✅ Implemented | `scripts/render-icons.mjs` (Playwright Chromium → `icon-192.png` / `icon-512.png`), `scripts/configure-android.mjs` (writes `mipmap-*` + `mipmap-anydpi-v26` adaptive icon on `#090d1a`, ImageMagick fallback only without PNGs) |
| Hosted privacy policy | ✅ Implemented (deploys with Pages) | `public/privacy.html` → `https://xayn0.github.io/pocketplay-os/privacy.html` |
| "AI-Made" badge on home cards & runner | ✅ Implemented | UI track (`src/components/`); `ReportModal` also states AI-generated locally |
| Pre-flight prompt gate on creation + share-policy helper | ✅ Implemented | `src/components/CreatorStudio.tsx`, `src/App.tsx`; `src/runtime/remix.ts` — `checkRemixSharePolicy` (blocks unsafe HTML / harmful prompts, surfaces trademark warnings) |
| Release `.aab` keystore secrets + signed production workflow | **`[GAP]`** | Debug APK workflow exists; add keystore secrets & `android-release.yml` (§3.5) + Keystore-backed BYOK encryption before Play release |
| Trademark **block** on hosted/public share links | **`[GAP]`** | `checkRemixSharePolicy` exists and surfaces warnings; enforcing a hard block on public share links (`encodeRemixUrl`) is not wired yet (§3.1.4) |
| Play Console account + 12-tester / 14-day Closed Testing | **`[GAP]`** | Operational Play Console process (§2) |

---

## 1. Day 0 — Install on Your Phone Today (Before Play)

Goal: have PocketPlay OS on your own phone (and 3–5 friends' phones) **today**, so you can film content and collect bugs while the Play Console paperwork runs in parallel.

### 1.1 Option A — PWA via Android Chrome (fastest, zero risk)

1. On the Android phone, open **Chrome** and go to **`https://xayn0.github.io/pocketplay-os/`**.
2. Tap **⋮ (menu) → Add to Home screen** (on some builds: **Install app**).
3. Confirm the name **PocketPlay OS** → **Add**. Long-press-drag the icon to your dock.
4. Launch from the icon.

**Why it works with our build:** `vite.config.ts` sets `base: './'`, so all assets resolve relative to `/pocketplay-os/` on GitHub Pages. Mini-apps need no network at all (`connect-src 'none'` in `SANDBOX_CSP`), so they keep working on a bus with no signal once the page is cached.

**`[GAP]` to get a real full-screen install instead of a browser-tab shortcut**, add before filming:
- `public/manifest.webmanifest` with `"display": "standalone"`, `"start_url": "./"`, `"scope": "./"`, `"theme_color": "#090d1a"` (matches `index.html`), `"background_color": "#090d1a"`, and 192px + 512px icons (one `"purpose": "maskable"`).
- `<link rel="manifest" href="./manifest.webmanifest">` in `index.html`.
- A minimal service worker that precaches the Vite build output (offline launch). Without it Chrome still adds a shortcut, but it opens with browser UI and won't launch offline.

**Verify:** after install, toggle airplane mode → open from icon → open FlapSling → play → close → reopen → high score still there (it's in the per-app vault, not the iframe).

### 1.2 Option B — Sideload the debug APK from GitHub Releases

Download URL (rolling `latest-apk` tag):
**`https://github.com/Xayn0/pocketplay-os/releases/download/latest-apk/PocketPlay-OS-debug.apk`**

1. Open the URL in Chrome on the phone → **Download anyway** when Chrome warns about APK files.
2. Tap the download notification → Android prompts **"For your security, your phone is not allowed to install unknown apps from this source."**
3. Tap **Settings → Install unknown apps → Chrome → Allow from this source** (path: *Settings → Apps → Special app access → Install unknown apps* on Pixel/Samsung).
4. Back → **Install** → **Open**.
5. **Turn the toggle back off** for Chrome when done.

> This requires the `[GAP]` Capacitor project + a debug-APK workflow that publishes to the `latest-apk` release tag. The debug APK is signed with the auto-generated debug key — fine for you and testers, never uploadable to Play.

**Play Protect:** a debug-signed, unknown-developer APK may trigger "Unsafe app blocked" / "Scan app". Tap **More details → Install anyway** on your own device. Don't ask non-technical friends to do this — that's what Closed Testing (§2) is for.

### 1.3 Why GitHub Releases is a Day-0 tool, not a distribution strategy

**Android Developer Verification** (Google help: `support.google.com/android-developer-console/answer/16561738`):

| When | Where | What changes |
|---|---|---|
| **Sep 30, 2026** (live now) | Brazil, Indonesia, Singapore, Thailand | Certified Android devices block installs of apps whose package isn't registered to a **verified developer** |
| **2027** | Rolling worldwide | Same rule globally |

What still works: installs via **ADB** (`adb install PocketPlay-OS-debug.apk`) and a deliberate **advanced/one-time-unlock flow** for power users. That covers you and developer friends — today, everywhere.

What breaks: "Tap this link and install" for normal people in those regions now, and everywhere in 2027. A mainstream user hitting a scary block screen will not dig through settings.

**Action items:**
- Register your Play developer identity now (§2) — the same verification covers your package name (`com.xayn0.pocketplay` or whatever you pick — **pick once, never change it**) for sideloaded APKs too.
- Treat Play as the **only** consumer channel; keep GitHub Releases for testers, the PWA for iOS/desktop viewers, and `#remix=` links (`encodeRemixUrl` in `src/runtime/remix.ts`) for sharing mini-apps without shipping new binaries.

---

## 2. Play Console Account & 14-Day Closed Testing Roadmap

### 2.1 Account type decision (do this first — it sets your timeline)

| | **Personal** account | **Organization** account |
|---|---|---|
| Fee | **$25 one-time** | $25 one-time |
| Identity | Government ID + address; phone & email verification | **D-U-N-S number** + legal entity + verified website/domain |
| Testing gate (accounts created after **Nov 13, 2023**) | **12 testers continuously opted in to a Closed Test for 14 consecutive days**, then a **Production Access application** | **Exempt** — can publish to Production immediately after review |
| Public contact info | Your name & country are shown on the listing | Company name shown |
| Realistic time to Production | **~3–6 weeks** (verification + 14-day test + 1–7 day application review) | ~1–3 weeks (D-U-N-S can take up to 30 days if you don't have one) |

**Recommendation for a student founder:** **Personal account now.** The 14-day clock runs while you finish the `[GAP]` items in §0, and the Closed Test gives you real tablet/foldable feedback you need anyway. Switch to an Organization account later if you incorporate (apps can be transferred between accounts).

Account checklist:
- [ ] Use a dedicated Google account (e.g., `pocketplay.dev@…`), 2-Step Verification on, recovery phone set.
- [ ] Pay $25, complete identity verification (expect 1–3 days).
- [ ] Verify a **developer contact email** and add a **privacy policy URL** (host on GitHub Pages: `https://xayn0.github.io/pocketplay-os/privacy.html` — **`[GAP]`**).
- [ ] Create the app: **App** (not Game — we're a creative tool that contains games; this also matters for the Android 16 large-screen rules in §3.3), **Free**, default language **English (United States)**.

### 2.2 Why Closed Testing, not Internal Testing

| Track | Max testers | Review | **Counts toward the 12×14 gate?** |
|---|---|---|---|
| Internal testing | 100 | None (minutes) | **No** |
| **Closed testing** | Email lists / Google Groups | Yes (hours–days) | **Yes** |
| Open testing | Unlimited | Yes | Only available after Production access |

Use **Internal** only for your own same-day smoke tests. The gate only counts **Closed** testers who have **opted in via the opt-in link** (and stay opted in all 14 days). Installing isn't enough; opting out on day 9 drops them from the count.

### 2.3 Recruiting: target 16–20 testers, need 12

People drop. Recruit **18** to finish with **≥12** continuously opted in.

| Source | Ask | Expected yield |
|---|---|---|
| Your AI / physics / robotics course group chat | "Need Android testers for 14 days for my AI app — 2 min/day, you get Pro free for a year" | 6–8 |
| University robotics / maker / ACM club Discord | Demo the Chaos Pendulum at a meeting, QR to the opt-in link | 4–6 |
| Family & friends with Android | Personal ask | 3–4 |
| r/AndroidClosedTesting, r/TestersCommunity (reciprocal "test-for-test") | Offer to test theirs back | 2–4 (higher dropout) |

Requirements to tell testers up front:
- An **Android phone or tablet** (at least **2 tablets or foldables** in the group — you need ≥600dp evidence for §3.3).
- The **Gmail address on their Play Store** (not a work/school Workspace account unless admin allows Play).
- **Do not uninstall or opt out for 14 days.** Open it at least every 2–3 days.

**Mechanics:** create a Google Group `pocketplay-testers@googlegroups.com` → add it as the tester list on the Closed track. Adding/removing people then never requires a new release.

### 2.4 Day-by-day 14-day execution plan

| Day | You do | Testers do |
|---|---|---|
| **−3** | Upload first signed `.aab` (§3.5) to **Internal** → install on your phone + 1 tablet → fix crashes | — |
| **−2** | Promote same build to **Closed testing → "Alpha"**; fill in store listing draft, content rating, Data Safety (§3.4), target audience **18+** for testing (lowers review friction; revisit for production) | — |
| **−1** | Build approved → share opt-in URL + Play link in group chat with a 3-line instruction card | Opt in, install |
| **0** | Confirm **≥14 opted in** in *Testing → Closed testing → Testers*. **Day 0 of 14 starts at the 12th opt-in.** | Send screenshot of the app home screen |
| **1–3** | Daily task prompt: "Make a toy from a prompt; send me what you typed." | 1 prompt/day |
| **4** | Feedback form #1 (below) | Fill form |
| **5–7** | Ship **v0.1.1** fixing top 3 issues (new release on Closed track — doesn't reset the clock) | Update when prompted |
| **8** | Task: "Use Time Machine — change something, then roll back" | Try it |
| **9** | Re-count opt-ins. **If <14, recruit replacements now** — replacements only help if 12 are continuously in for 14 days, so a late joiner may extend the window | — |
| **10** | Task: "Open a mini-app and hit Report" — proves `[GAP]` ReportModal works | Try it |
| **11** | Feedback form #2 | Fill form |
| **12** | Ship **v0.1.2** (tablet layout fixes) | Update |
| **14** | Screenshot the Testers page + Play Console Statistics (installs, crashes, ANRs) for the application | — |
| **15** | **Apply for Production access** (Dashboard → "Apply for production") | — |

**Feedback form (Google Forms, ≤6 questions, keeps response rate high):**
1. Device model + phone/tablet/foldable (dropdown)
2. What did you try to build? (short text)
3. Did the result match what you imagined? (1–5)
4. Anything crash, freeze, or look broken? (long text + optional screenshot upload)
5. Would you open this again next week without me asking? (Yes / Maybe / No)
6. One thing you'd change?

Log every crash/ANR from *Android vitals* into a GitHub issue with the label `closed-test`.

### 2.5 Production Access application — draft answers

Google asks three groups of questions. Answer concretely and consistently with what Play Console metrics show; vague answers are the #1 reason for rejection and a forced re-test.

**A. About your closed test**

| Question | Draft answer (edit numbers to match reality) |
|---|---|
| How easy was it to recruit testers? | "Moderately easy. I recruited 18 testers from my university AI/robotics program, a maker club, and family. 15 stayed opted in for the full 14 days, including 2 tablet and 1 foldable users." |
| Describe the engagement you received | "Testers opened the app several times per week. Each received a daily task (build a toy from a prompt, evolve it, roll back with Time Machine, use the Report button). I collected 2 structured feedback rounds (Google Form, 27 responses) plus bug reports in a group chat." |
| Summarize the feedback | "Top issues: (1) tablet landscape layout cropped the toolbar, (2) a mini-app crash when rotating during play, (3) confusing wording on the version timeline. Positive: offline generation was fast, starters were fun, no ads." |

**B. About your app**

| Question | Draft answer |
|---|---|
| Intended audience | "Adults and students (18+) who want personalized, ad-free mini-games, physics simulations, music toys, and utilities generated on-device from a text prompt." |
| How does your app provide value? | "Users type an idea and get a playable, ad-free mini-app in seconds, fully offline, with no account or API key. Every version is saved so users can evolve the app and roll back. Generated apps run in an isolated sandbox with no network access." |
| Expected installs in the first year | "1,000–10,000" (honest, small; avoid inflating) |

**C. Production readiness**

| Question | Draft answer |
|---|---|
| What changes did you make based on testing? | "Released 2 updates during the test: fixed tablet layouts for ≥600dp, fixed a rotation crash, renamed 'Versions' to 'Time Machine', added a confirmation before deleting apps, and improved Report button visibility." |
| How did you decide the app is ready? | "Zero crashes in the final 5 days of the closed test per Android vitals, all tester-reported blocking bugs resolved, verified on phone, tablet, and foldable, and policy features (in-app reporting, AI labeling, Data Safety) tested end-to-end." |

If rejected: Google tells you to keep testing — usually another 14 days. Read the reason, fix that specific thing, keep testers opted in (don't let the group dissolve).

---

## 3. Technical & Store-Policy Compliance Audit (Tied to Our Code)

### 3.1 Dynamic Code Loading (DCL) & the sandboxed JavaScript boundary

**The rule:** Play's Device & Network Abuse policy bans downloading executable code (`.dex`, `.jar`, `.so`) from outside Play. **JavaScript run in a WebView/browser is exempt — but the interpreted code must not enable policy violations.** We generate HTML/JS mini-apps at runtime, so we sit inside the exemption **and are liable for what every mini-app does.**

#### 3.1.1 What already keeps us compliant

**Layer 1 — The sandbox (`src/runtime/bridge.ts`)**

| Mechanism | Code | What it prevents |
|---|---|---|
| Opaque origin | Mini-apps run in `<iframe sandbox="allow-scripts allow-forms allow-pointer-lock">` **without `allow-same-origin` or `allow-downloads`** (`ToyRunner.tsx`) | Mini-app cannot read host DOM, host `localStorage`, cookies, or other apps' data, and cannot trigger silent file downloads |
| Content Security Policy | `SANDBOX_CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none';"` prepended at byte 0 of the document by `prependSandboxHead` (used by `buildSandboxedSrcDoc` and `exportStandaloneHtml`), so no `<head>` hidden in a comment or attribute can run app code before it | `default-src 'none'` + no remote `script-src` host = **no remote code can be loaded at runtime**. `connect-src 'none'` = no `fetch`/XHR/WebSocket/beacon exfiltration. `form-action 'none'` = no form POSTs out; `base-uri 'none'` = no `<base>` hijacking. Only `data:`/`blob:` media |
| Navigation containment | `ToyRunner` counts iframe `load` events; a `srcdoc` loads once, so a second load (e.g. `location.href = 'https://…'`) remounts the clean `srcdoc`, and repeated attempts halt the toy | A mini-app cannot replace itself with a remote page |
| Per-app storage quota | `setAppStorageValue` caps each app at 256 KB of JSON / 200 keys; the bridge replies `{ ok: false }` beyond that | One toy cannot fill the origin's ~5 MB `localStorage` and break saving for everything else |
| Authenticated bridge | `createHostBridgeHandler` drops any message where `event.source !== getTargetWindow()`, `data.channel !== BRIDGE_CHANNEL`, or `data.appId !== appId` | A mini-app can't impersonate another, and arbitrary windows can't drive the bridge |
| Capability enforcement on host side | `capabilities.haptics` / `capabilities.storage` checked in the handler; `runStorageRpc` rejects anything not `storage.*` | No privileged native API exposure; the iframe can't grant itself abilities |
| Bounded inputs | `MAX_KEY_LENGTH = 200`, `MAX_VALUE_JSON_LENGTH = 1_000_000`, `MAX_TEXT_LENGTH = 280` (toasts), errors sliced to 2000 chars | Storage abuse / UI spoofing via giant toasts |
| Per-app isolated storage | `createAppStorageAdapter(appId)` → `getAppStorageData` / `setAppStorageValue` / `removeAppStorageValue` namespaced as `pocketplay:v1:appdata:<appId>` | App A can never read App B's high scores or notes |
| Safe config injection | `toInlineJson` escapes `<`, `>`, U+2028, U+2029 | `</script>` breakout from theme/creator-name fields |
| Frozen SDK | `window.PocketPlay` defined non-writable, non-configurable; sub-objects `Object.freeze`d | Mini-app code can't monkey-patch the bridge client |

**Layer 2 — The static gate (`src/runtime/verifier.ts` → `verifyAndRepairToy(html, { title, prompt })`)**

| Gate | Rule list / regex | Result |
|---|---|---|
| External code/styles | `NETWORK_TAG_RULES` (linear start-tag scan, no ReDoS): `<script src="//…">`, `<link href="//…">` | **Error** (toy blocked) **and stripped** from returned HTML |
| Network exfiltration | `fetch('http…')`, `XMLHttpRequest`, `new WebSocket` / `new EventSource`, `navigator.sendBeacon`, external `<form action>`, `<meta http-equiv=refresh>` | **Error** |
| Ad networks | `doubleclick`, `googlesyndication`, `googleadservices`, `adsbygoogle`, `amazon-adsystem`, `taboola`, `outbrain` | **Error** — enforces the "ad-free" promise and avoids undeclared ad SDK behavior |
| Code injection / sandbox escape | `SANDBOX_RULES`: `eval(`, `new Function(`, `document.cookie`, `window.top` / `top.location`, `parent.document`, `window.opener` | **Error** |
| Harmful intent | `HARMFUL_PROMPT_RE` on title + prompt: phishing, credential/password/cookie stealer, keylogger, ransomware, malware, botnet, DDoS | **Error** (blocked) |
| Trademarked IP | `TRADEMARKS` list (Flappy Bird, Angry Birds, Super Mario, Pokémon, Pac-Man, Tetris, Minecraft, Candy Crush, Subway Surfers, Temple Run, Fruit Ninja, Among Us, Fortnite, Roblox, Sonic the Hedgehog) | **Warning only** — "rename and redraw before publishing publicly" |
| Raw storage | `localStorage` / `sessionStorage` rewritten to `__pp_*` in-memory shim | Auto-repaired + warning |
| JS syntax | Each inline script compiled (never executed) | Error on syntax failure |

> Note for reviewers who grep: `verifyAndRepairToy` itself calls `new Function(code)` — **compile-only, never invoked**, on the host side to syntax-check. It is not a dynamic-code path for mini-app content.

**Layer 3 — Untrusted input re-validation (`src/runtime/remix.ts`)**
- `decodeRemixHash` / `importOsAppJson`: size caps (`MAX_COMPRESSED_LENGTH = 2_000_000`, `MAX_HTML_LENGTH = 1_500_000`, `MAX_VERSIONS = 50`), every text field through `cleanText` (strips control chars and `<>`), colors through `COLOR_RE`, fresh `createAppId()`, and **every version through `verifyAndRepairToy` — rejected if `!report.passed`**.
- `exportStandaloneHtml` re-applies `SANDBOX_CSP` and the standalone SDK, so a shared `.html` file stays network-isolated in any browser.

**Why this matters for Play:** no shared/imported mini-app can introduce remote code, network calls, ads, or sandbox escapes — the exact surface the DCL exemption warns about.

#### 3.1.2 Native-side requirements for the `[GAP]` Capacitor shell

The web sandbox is only as strong as the WebView hosting it:
- **Never** expose Capacitor plugins to generated code. Plugins attach to the host page; mini-apps live in an opaque-origin iframe and must only reach the host through `createHostBridgeHandler`. Do not add `allow-same-origin` "to fix storage" — that collapses the boundary.
- Keep the host page's own CSP (in `index.html`) from allowing remote scripts.
- `android:usesCleartextTraffic="false"`; no `addJavascriptInterface` on any WebView you add yourself.
- `WebView.setWebContentsDebuggingEnabled(false)` in release (Capacitor does this automatically when `android.webContentsDebuggingEnabled` is unset in release builds).

#### 3.1.3 What stays compliant **offline** vs. what changes with **cloud generation**

| Mode | Code path | Who writes the HTML | Compliance posture |
|---|---|---|---|
| **Offline Smart Synthesizer (default)** | `synthesizeToy` / `evolveToy` with `mode: 'builtin-smart'` | Our deterministic templates (`src/engine/runtime.ts` kits: `ARCADE_JS`, `PHYSICS_JS`, `MUSIC_JS`, `ART_JS`, `TIMER_JS`, `CONVERTER_JS`, `STUDY_JS`) parameterized by `routeSkills` traits | Strong: output space is bounded and reviewable. Prompt text only selects/configures templates |
| **BYOK** (user's own Gemini / Claude / OpenAI key, or local Ollama) | `generateWithProvider` in `src/engine/providers.ts` | A third-party LLM | Open-ended output → still sandboxed by CSP, but content (text, imagery drawn on canvas) is unbounded. We remain liable under AICG policy |
| **Cloud Pro (v1)** | Our server | Our server-side models | Same as BYOK, plus we hold user prompts server-side → full moderation duty |

#### 3.1.4 Fixes required before Play submission

1. **`[GAP]` Run the prompt-policy gate on generation, not just on import.** `synthesizeToy`/`evolveToy` currently verify with `verifyToyHtml` (structural + forbidden-API checks) but never pass the user's prompt through `HARMFUL_PROMPT_RE` / `TRADEMARKS`. Before calling the template engine or a BYOK provider, run `verifyAndRepairToy(html, { title, prompt })` (or extract its prompt-policy section into a shared `checkPromptPolicy(prompt)`), and refuse with a friendly message on harmful prompts.
2. **`[GAP]` Escalate trademark hits for anything leaving the device.** Today a trademark is a warning ("fine for a personal toy"). That's acceptable for private use, but **`encodeRemixUrl` share links and any future public gallery must block or force-rename** titles matching `TRADEMARKS`. Our own default game is named **FlapSling** for exactly this reason.
3. **`[GAP]` Moderation for BYOK/Cloud output** (required once open-ended generation exists):
   - **Pre-generation:** prompt classifier (harm, sexual content, minors, hate, self-harm, real-person impersonation, IP) — Gemini Flash-Lite or Claude Haiku as a cheap classifier, plus the existing regex as a fast path.
   - **Post-generation:** scan visible text in the returned HTML (strip tags, classify), keep the existing static gate.
   - **Server-side logging** (Cloud only): retain prompt hash + verdict for 30 days to answer Report tickets; disclose in the privacy policy.
   - **Rate limits** per account/device to stop automated abuse.

### 3.2 AI-Generated Content (AICG) policy

Play requires apps that generate content with AI to (a) prevent restricted content, (b) let users **report/flag offensive output without leaving the app**, and (c) use that feedback to improve filtering.

**`[GAP]` `ReportModal` — minimum spec:**
- **Entry point:** a ⚑ **Report** button in the chrome around every running mini-app (not inside the iframe — the mini-app could hide it) and on every app card's long-press menu.
- **Fields:** reason (radio: *Offensive / sexual / violent / hateful / Infringes someone's IP / Broken or misleading / Other*) + optional free text (≤500 chars) + checkbox "Include this app's prompt and code".
- **Actions on submit:**
  1. Immediately **hide** the mini-app locally with an "Undo" option.
  2. Offline MVP: queue the report in the vault and send it when online via a `mailto:` / form POST **from the host** (never from the iframe — `connect-src 'none'`). Cloud v1: POST to `/v1/reports`.
  3. Show "Thanks — reported. We review reports within 72 hours."
- **Evidence for review:** keep screenshots of the button in your Closed Test submission (§2.4 day 10).

**AI labeling:**
- App card badge: **"✨ AI-made"** on every non-starter app (`isStarter === false`).
- First-run notice: "PocketPlay generates mini-apps with AI. Results can be wrong or unexpected. Report anything inappropriate with ⚑."
- When BYOK is on, show the provider and model (`DEFAULT_MODELS` in `providers.ts` gives the defaults) on the generation progress screen: "Generating with Claude (your key)…".

**Store listing disclosure:** state in the full description that content is AI-generated (included in §5.1 copy).

### 3.3 Android 16 (target API 36) & large screens

**Requirement:** Play requires new apps and updates to **target API 36** (Android 16) since Aug 31, 2026. On API 36, for displays whose **smallest width is ≥ 600dp** (tablets, unfolded foldables, desktop windowing), Android **ignores**:
- `android:screenOrientation` (portrait/landscape locks),
- `android:resizeableActivity="false"`,
- `android:minAspectRatio` / `android:maxAspectRatio`,
- `setRequestedOrientation()` calls.

Apps that declare `android:appCategory="game"` are exempt — **we are not a game** (we're a creative tool), so don't use that flag to dodge the rule. The temporary compat opt-out property is going away with API 37; don't build on it.

**What to do:**
1. In the `[GAP]` Capacitor project:
   - `android/variables.gradle`: `compileSdkVersion = 36`, `targetSdkVersion = 36`.
   - `AndroidManifest.xml` `<activity>`: **`android:resizeableActivity="true"`**, **no** `screenOrientation` lock, and `android:configChanges="orientation|keyboardHidden|keyboard|screenSize|smallestScreenSize|screenLayout|uiMode|density"` (Capacitor's default set — keeps the WebView alive on rotation/fold so a mini-app doesn't restart mid-game).
2. In the web layer, design to three breakpoints:
   - **Compact** `< 600dp`: phone portrait — 1-column launcher, mini-app full screen.
   - **Medium** `600–839dp`: tablet portrait / unfolded foldable — 2-column launcher; mini-app full screen with chrome on the side.
   - **Expanded** `≥ 840dp`: tablet landscape — launcher + running mini-app side-by-side.
3. Mini-apps already get `VIEWPORT_META` (`width=device-width`) from `buildSandboxedSrcDoc`; starters must handle `resize` events (canvas re-layout) — test each of the 4 starters by rotating mid-play.
4. **Test matrix** (Android Studio emulators if you lack hardware): Pixel 9 (phone), Pixel Tablet, Pixel 9 Pro Fold (folded → unfolded mid-game), plus desktop windowing resize on the tablet emulator.

### 3.4 Minimal permissions & Data Safety declaration

#### 3.4.1 Permissions

| Permission | Needed? | Notes |
|---|---|---|
| `INTERNET` | Yes | Loads nothing for mini-apps, but needed for BYOK / future Cloud / reports. Normal permission, no prompt |
| `VIBRATE` | Yes | For `haptics` capability (`onHaptic` in the bridge). Normal permission |
| Camera, microphone, location, contacts, storage, notifications | **No** | Do not declare speculatively. Add per-capability with just-in-time prompts only when a feature ships |
| Accessibility service | **Never** | Play prohibits using Accessibility APIs for autonomous agent actions |
| `QUERY_ALL_PACKAGES`, `REQUEST_INSTALL_PACKAGES` | **Never** | Instant policy flags |

After `npx cap sync`, check the merged manifest (`android/app/build/intermediates/merged_manifest/…`) — plugins can add permissions silently.

#### 3.4.2 Data Safety questionnaire — two configurations

**Configuration A — Offline Zero-API MVP (BYOK unavailable or off by default and never used)**

Facts from code: `DEFAULT_PROVIDER_CONFIG = { mode: 'builtin-smart' }`; apps, prefs, and per-app data live in on-device storage (`STORAGE_KEYS` in `storage.ts`); mini-apps can't make network calls (`connect-src 'none'`); there's no analytics SDK in `package.json`.

| Play Console question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | **No** — *only if* BYOK is not shipped in this build and reports go via user-initiated email (the user sends it from their own mail app) |
| Is all user data encrypted in transit? | N/A (nothing transmitted) |
| Do you provide a way for users to request data deletion? | Users delete everything on-device (Settings → Clear all / uninstall). State this in the privacy policy |

> ⚠️ **The BYOK caveat.** The moment the shipped build lets a user enter an API key and `generateWithProvider` sends their prompt and `existingHtml` to `generativelanguage.googleapis.com`, `api.anthropic.com`, or `api.openai.com`, data **leaves the device because of our app**. Play treats that as collection, even if we never see it. A local Ollama endpoint (`http://localhost:11434`) stays on-device. If BYOK is in the build, use Configuration A′ below.

**Configuration A′ — Offline MVP + optional BYOK**

| Data type | Collected | Shared | Ephemeral | Required/Optional | Purpose |
|---|---|---|---|---|---|
| App activity → **Other user-generated content** (prompts, mini-app HTML sent for editing) | **Yes** | **No** — user-initiated transfer to a provider the user explicitly chose with their own key (falls under the user-initiated sharing exemption; describe it in the privacy policy anyway) | **Yes** (we don't store it; provider terms apply) | **Optional** | App functionality |
| Everything else | No | No | — | — | — |

- Encrypted in transit: **Yes** (all three endpoints are HTTPS).
- In-app: before the first BYOK request, show a one-time consent sheet: "Your prompt and the current mini-app code will be sent to {Provider} using your key. PocketPlay doesn't see or store it." **[Cancel] [Send]**.
- Warn that the API key is stored on-device (`pocketplay:v1:provider`). **`[GAP]`** On Android, move the key from WebView `localStorage` to encrypted native storage (Android Keystore via a secure-storage plugin) before production.

**Configuration B — Cloud v1 (PocketPlay Cloud Pro)**

| Data type | Collected | Shared | Ephemeral | Required/Optional | Purposes |
|---|---|---|---|---|---|
| Personal info → **Email address** | Yes | No | No | Required for Pro | Account management |
| Personal info → **User IDs** | Yes | No | No | Required for Pro | Account management, fraud prevention |
| App activity → **Other user-generated content** (prompts, mini-app source) | Yes | **Yes → AI model providers (Google, Anthropic) as processors** | Prompts: no (30-day moderation log) | Required for Cloud generation; **off for free users** | App functionality, **fraud prevention, security & compliance** (moderation) |
| App activity → **App interactions** (Keep/Undo, build success) | Yes | No | No | Optional (opt-in toggle) | Analytics |
| App info & performance → **Crash logs, Diagnostics** | Yes | No | No | Optional | Analytics |
| Financial info → **Purchase history** | Yes | No | No | Required for Pro | App functionality |

- Data sent to service providers who process it on your behalf isn't "sharing" in Play's definition — but disclose providers by name in the privacy policy and keep "Shared" honest if any provider may train on or retain data.
- **Explicit opt-in AI disclosure:** a Cloud Pro onboarding screen naming the providers, what's sent, retention (30 days), and a toggle to delete history. Required by Play's AICG/User Data policies; also aligns with the same consent requirement Apple has (useful if a web-only iOS path ever happens).
- **Account deletion:** Play requires an **in-app** delete-account path **and** a **web** deletion URL for any app with account creation.

### 3.5 16 KB page alignment & release `.aab` signing pipeline

#### 3.5.1 16 KB memory page size

Play requires apps targeting Android 15+ to support **16 KB page sizes** for any native `.so` libraries. A Capacitor app has few or no native libs, but plugins can bring some.

- Use **Android Gradle Plugin ≥ 8.5.1** (packages uncompressed `.so` 16 KB-aligned by default) and, if anything compiles native code, **NDK r28+**.
- Verify every release:
  ```bash
  # On the built APK (from bundletool or assembleRelease):
  zipalign -c -P 16 -v 4 app-release.apk
  ```
  …and in **Android Studio → Build → Analyze APK**, look for the "16 KB alignment" warning on `lib/` entries.
- Play Console also flags non-compliant bundles under *App bundle explorer*.

#### 3.5.2 Generate the upload key (once, on your laptop)

```bash
keytool -genkeypair -v \
  -keystore upload-keystore.jks \
  -alias pocketplay-upload \
  -keyalg RSA -keysize 4096 -validity 10000

# Base64 for GitHub Secrets (Git Bash / macOS / Linux)
base64 -w 0 upload-keystore.jks > upload-keystore.b64   # macOS: base64 -i upload-keystore.jks
```

- **Never commit** `upload-keystore.jks` (add `*.jks`, `*.keystore`, `*.b64` to `.gitignore`).
- Back it up in a password manager **and** an offline copy. With **Play App Signing** (mandatory for new apps), Google holds the real app-signing key; this is only the **upload key** — it can be reset via Play support if lost, but that takes days.

GitHub repo → *Settings → Secrets and variables → Actions → New repository secret*:

| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | contents of `upload-keystore.b64` |
| `ANDROID_KEYSTORE_PASSWORD` | keystore password |
| `ANDROID_KEY_ALIAS` | `pocketplay-upload` |
| `ANDROID_KEY_PASSWORD` | key password |

#### 3.5.3 Gradle signing config (`android/app/build.gradle`)

```groovy
android {
    defaultConfig {
        // Must strictly increase on every Play upload
        versionCode (System.getenv("VERSION_CODE") ?: "1").toInteger()
        versionName System.getenv("VERSION_NAME") ?: "0.1.0"
    }
    signingConfigs {
        release {
            def ks = System.getenv("ANDROID_KEYSTORE_PATH")
            if (ks) {
                storeFile file(ks)
                storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
                keyAlias System.getenv("ANDROID_KEY_ALIAS")
                keyPassword System.getenv("ANDROID_KEY_PASSWORD")
            }
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.release
            minifyEnabled false
        }
    }
}
```

#### 3.5.4 Release workflow (`.github/workflows/android-release.yml`)

Keep the existing debug-APK job for sideloading (§1.2) and add this as a separate workflow triggered by version tags:

```yaml
name: Android Release AAB

on:
  push:
    tags: ['v*']
  workflow_dispatch:

jobs:
  bundle:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm

      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 21

      - name: Install, test, build web
        run: |
          npm ci
          npm test
          npm run build

      - name: Sync Capacitor
        run: npx cap sync android

      - name: Decode upload keystore
        run: |
          echo "${{ secrets.ANDROID_KEYSTORE_BASE64 }}" | base64 -d > "$RUNNER_TEMP/upload-keystore.jks"
          echo "ANDROID_KEYSTORE_PATH=$RUNNER_TEMP/upload-keystore.jks" >> "$GITHUB_ENV"

      - name: Build signed release bundle
        working-directory: android
        env:
          ANDROID_KEYSTORE_PASSWORD: ${{ secrets.ANDROID_KEYSTORE_PASSWORD }}
          ANDROID_KEY_ALIAS: ${{ secrets.ANDROID_KEY_ALIAS }}
          ANDROID_KEY_PASSWORD: ${{ secrets.ANDROID_KEY_PASSWORD }}
          VERSION_CODE: ${{ github.run_number }}
          VERSION_NAME: ${{ github.ref_name }}
        run: |
          chmod +x ./gradlew
          ./gradlew bundleRelease

      - name: Remove keystore
        if: always()
        run: rm -f "$RUNNER_TEMP/upload-keystore.jks"

      - uses: actions/upload-artifact@v4
        with:
          name: PocketPlay-OS-release-aab
          path: android/app/build/outputs/bundle/release/app-release.aab
          retention-days: 30
```

Release routine:
1. `git tag v0.1.1 && git push origin v0.1.1`
2. Download `app-release.aab` from the workflow run.
3. Play Console → *Testing → Closed testing → Create new release* → upload → release notes → *Review → Start rollout*.
4. (Later) automate step 3 with a Play Developer API service account (`r0adkll/upload-google-play` or Gradle Play Publisher) — not worth it before Production.

**Notes:**
- `versionCode` from `github.run_number` always increases; don't reuse tags.
- A `.aab` **can't be sideloaded** — testers get it through Play. Keep `PocketPlay-OS-debug.apk` for ADB/Day-0 testing.

---

## 4. Monetization & Unit Economics for Play v1

### 4.1 Principle: "Pay for Outcomes, Not Attempts"

Vibecode / Rork / Replit users revolt when credits burn on broken builds and repair loops (market research §2 Category C). Our structural advantage: **the free tier costs us ≈ $0 to serve** — generation runs on-device (`builtin-smart`), and BYOK users pay their own provider. The market research models free-tier drag at **+$2.28 per paying subscriber**; for us that line is close to zero until Cloud Pro exists.

### 4.2 Tier structure

| | **Free (forever)** | **Cloud Pro** |
|---|---|---|
| Price | $0 | **$9.99/mo** launch price → test **$14.99** and **$19.99** later (annual: 2 months free) |
| Generation | Offline Smart Synthesizer (`synthesizeToy`/`evolveToy`, 7 template kits) | Server-side **Component Kit** generation with stage routing: **Gemini Flash-Lite / Claude Haiku** for intake, theme/layout edits, and Spark toys → **Claude Sonnet** for kit assembly and complex evolutions → Opus only as a rare capped second opinion |
| Starters | All 4 (FlapSling, Chaos Pendulum Lab, Mini EvoBot, BeatBox 16) | All + monthly drops |
| BYOK | ✅ (Gemini / Claude / OpenAI / Ollama) | ✅ |
| Time Machine | ✅ local (`rollbackAppVersion`) | ✅ + cloud backup & cross-device sync |
| Allowance | Unlimited offline | **Accepted outcomes**: e.g., 60 Small + 10 Large evolutions / month |
| Failed builds & auto-repairs | n/a | **Always free** — never counted |
| Ads | **Never** | **Never** |

**Billing rules (put these on the paywall screen verbatim):**
1. **You're charged an outcome only when you tap Keep** (or don't undo within 24h) **and** the build passed verification.
2. **Failed runs and auto-repairs are free.** Hard cap of 2 automatic repairs per change; if that fails, we roll back and tell you why at $0.
3. **We tell you the size before spending anything:** "This is 1 Small Evolution (47 of 60 left)."
4. **No auto top-ups. Ever.** Out of allowance → queue it "Ready tomorrow" (batch API at ~50% cost) instead of a paywall.
5. **Rollbacks are always free and unlimited.**

### 4.3 Play fee & VAT math

From June 30, 2026 (US/UK/EEA): **10% subscription service fee + 5% Play Billing fee = 15%**. Fees apply to the **price net of VAT/GST**. VAT-inclusive markets (UK/EU) cut net revenue further.

| Sticker | Market | Net of VAT | Net after 15% Play fee |
|---|---|---:|---:|
| $9.99 | US (sales tax added on top) | $9.99 | **$8.49** |
| £9.99 | UK (20% VAT inclusive) | £8.33 | **£7.08** |
| €9.99 | Germany (19% VAT inclusive) | €8.39 | **€7.14** |
| $14.99 | US | $14.99 | **$12.74** |
| $19.99 | US | $19.99 | **$16.99** |

### 4.4 Margin check

Using the market research's **recommended-architecture blended paying-user COGS of $3.56/mo** (Kit + Haiku Spark + stage routing + hard caps), with **free-tier drag ≈ $0** because free users never hit our servers:

| Sticker (US) | Net after fee | COGS | Gross profit | **Gross margin** |
|---|---:|---:|---:|---:|
| $9.99 | $8.49 | $3.56 | $4.93 | **58%** |
| $14.99 | $12.74 | $3.56 | $9.18 | **72%** |
| $19.99 | $16.99 | $3.56 | $13.43 | **79%** |

At $9.99 the margin is thin for power users. **Required guardrails:**
- **Per-user hard spend ceiling:** $6.00/mo COGS at $9.99 (stop Cloud, fall back to offline + overnight queue). Track per user in the backend from day one.
- **Per-change circuit breaker:** ~$0.40 small / ~$1.20 large internal ceiling.
- **Prompt caching per stage, no mid-conversation model switches** (breaks cache economics — market research §4.1).
- **Never** let a generated mini-app call our model key (no "chat with my PDF" proxy) — mini-apps can't anyway (`connect-src 'none'`); keep it that way.
- **Raise to $14.99** once median COGS data exists; grandfather launch subscribers at $9.99 for 12 months (good for reviews).

**Kill criteria for Cloud Pro pricing:** if median paying-user COGS > **$2.50** or top-5% > **$6.00** after 30 days, cut allowance or move price up before scaling acquisition.

### 4.5 Implementation notes

- Use **Play Billing Library** (subscriptions with base plans: `pro-monthly`, `pro-annual`) via a Capacitor billing plugin or RevenueCat; validate purchases **server-side** (Play Developer API) before granting Cloud allowance.
- Cancel-anytime link to Play's subscription center in Settings (required).
- **Don't** sell outcome "credits" as consumable IAP at launch — subscription + allowance is simpler and avoids "credit burn" framing.

---

## 5. Store Listing, Short-Form Video & LinkedIn Launch Playbook

### 5.1 Store listing (ASO) — ready to paste

**App name (≤30):**
```
PocketPlay: AI Mini-App Maker
```
(29 chars)

**Short description (≤80):**
```
Type an idea, get an ad-free game or tool in seconds. Offline. No API key.
```
(74 chars)

**Full description (≤4000):**
```
Turn any idea into a playable, ad-free mini-app — right on your phone, in seconds, even offline.

PocketPlay is a personal app studio built by an AI & robotics student. Type what you want ("a slingshot game where a bird flaps through pipes", "a double pendulum on Jupiter", "a 16-step drum machine in neon pink") and PocketPlay builds it on your device. No account. No API key. No ads.

★ BUILD IN SECONDS, OFFLINE
The built-in Smart Synthesizer runs entirely on your phone. Arcade games, physics simulations, music toys, pixel art, timers, converters and study tools — generated from your words, even in airplane mode.

★ EVOLVE IT. NEVER LOSE IT.
"Move the buttons to the right." "Make it dark mode." "Double the gravity." Every change becomes a new version. Time Machine lets you jump back to any version — and your saved data (like high scores) stays put.

★ START WITH 4 STARTERS
• FlapSling — slingshot meets flappy demolition
• Chaos Pendulum Lab — real RK4 double-pendulum physics; watch the butterfly effect
• Mini EvoBot — neural-network walkers that learn to move, generation by generation
• BeatBox 16 — 16-step synth and groovebox

★ SAFE BY DESIGN
Every mini-app runs in an isolated sandbox with no internet access, no ads, no trackers, and its own private storage. Apps can't see each other or your other data.

★ SHARE & REMIX
Send a mini-app to a friend as a link. They can play it, remix it, and make it their own.

★ BRING YOUR OWN AI (OPTIONAL)
Want bigger ideas? Plug in your own Gemini, Claude or OpenAI key — or a local model. Off by default; nothing leaves your phone unless you turn it on.

Works on phones, tablets and foldables.

AI-generated content: mini-apps are created by AI and may sometimes be unexpected or wrong. Tap ⚑ Report on any mini-app to flag it.
```

> **Policy note:** never put third-party game names (Flappy Bird, Angry Birds, Tetris…) in the title, short description, full description, keywords, or screenshots. Play's metadata policy treats that as impersonation/keyword stuffing, and our own `TRADEMARKS` list exists for the same reason.

**Category:** Tools (alt: Entertainment). **Tags:** App builder, Creativity, Simulation. **Content rating:** complete the IARC questionnaire honestly — user-generated content via AI → answer **Yes** to "users can create/share content"; expect Teen/PEGI 12.

**Feature graphic (1024×500 PNG/JPG, no alpha):**
- Left 55%: headline **"Type it. Play it."** + sub "Ad-free mini-apps, made by AI, offline."
- Right 45%: a phone frame showing FlapSling mid-shot + a tablet behind it showing Chaos Pendulum trails.
- Brand gradient cyan → violet (matches the `App.tsx` heading `from-cyan-400 to-violet-400`) on `#090d1a`.
- Keep key text inside the center safe area (Play crops on some surfaces). No "#1", "Best", price, or ranking claims.

**Screenshots — 6 phone + 6 tablet:**
Phone (1080×1920 or 1080×2400 portrait). Tablet (7" and 10": 1920×1200 or 2560×1600 landscape) — **upload both**; tablet screenshots are required to be featured in large-screen surfaces.

| # | Screen | Caption overlay (≤5 words) |
|---|---|---|
| 1 | Prompt box with "slingshot bird through pipes" → building progress | **Type any idea** |
| 2 | FlapSling running, score visible | **Play it in seconds** |
| 3 | Chaos Pendulum Lab, 10 diverging trails | **Real physics, real chaos** |
| 4 | Time Machine version timeline (v1 → v4) | **Every version saved** |
| 5 | Mini EvoBot Gen 1 vs Gen 50 split | **Watch AI learn to walk** |
| 6 | Airplane mode on + app working, "No ads · No trackers" | **Offline. Ad-free. Yours.** |

For tablet: same set in landscape, showing the expanded two-pane layout (launcher + running app) — this is your proof of §3.3 compliance to reviewers too.

### 5.2 Short-form video system

**Formats:** 9:16, 1080×1920, 30fps; burned-in captions (80% watch muted); first frame = the payoff, not the logo. Post the same cut to **Instagram Reels**, **YouTube Shorts**, and **TikTok**; reformat for **LinkedIn** (square or 4:5, longer caption, more "why/how").

**Recording setup:** Android screen recorder (Quick Settings → *Screen record*, with "Show touches") + a second phone filming your hands for the "on the bus" shots. Edit in CapCut. Enable Do Not Disturb so notifications don't appear.

**Recurring CTA (end card, 2s):** "PocketPlay — free on Google Play. Link in bio." Before Production: "Want to be a beta tester? Comment TEST." (that's your §2.3 recruitment funnel).

---

#### Video 1 — "I turned 'Flappy Bird + Angry Birds' into a real game on the bus in 10 seconds" (20–25s)

| Time | Shot | On-screen text | Voiceover |
|---|---|---|---|
| 0–2s | **Payoff first:** FlapSling, bird launched from slingshot, smashes a tower | "10 seconds ago this didn't exist" | — |
| 2–5s | Hands-on-phone on a bus (B-roll), typing | "on the bus, no Wi-Fi" | "I'm on the bus with no signal…" |
| 5–9s | Screen rec: prompt *"slingshot bird that flaps through pipes and smashes towers"* → generation progress (intake → skills → blueprint → verify) | "offline AI" | "…and I typed a mashup of two classic phone games." |
| 9–17s | Gameplay montage, 3 quick cuts | "no ads. ever." | "It built a playable game. Offline. No ads." |
| 17–22s | Evolve: *"double the gravity, neon pink"* → new version | "change anything" | "And I can keep changing it." |
| 22–25s | End card | CTA | "Link in bio." |

> **IP care:** the hook names the *inspiration* in a caption; the app itself is **FlapSling** with original art. Don't show other games' logos/sprites, and keep these names out of the Play listing (§5.1). If a platform flags it, swap the hook to "Two classic phone games in one, built in 10 seconds."

**Caption:** "Built a slingshot × flappy game on the bus with zero Wi-Fi 🚌 PocketPlay runs AI app generation fully on-device. #buildinpublic #indiedev #androiddev"

---

#### Video 2 — "I built an AI that builds personalized ad-free Android apps (zero code, zero API keys)" (30–40s)

| Time | Shot | On-screen text | Voiceover |
|---|---|---|---|
| 0–3s | Fast montage: 4 different mini-apps (game, synth, pendulum, timer) | "I made an AI that makes apps" | "I built an AI that builds apps for you." |
| 3–8s | Face cam, holding phone | "AI student, 1 person" | "I'm an AI student, and I hate apps that are 50% ads." |
| 8–20s | Screen rec: 3 prompts back-to-back → each result | "zero code" / "zero API keys" / "airplane mode ✈️" | "Type what you want. It builds it on your phone. No code, no API key, works in airplane mode." |
| 20–30s | Customize: palette swap, button layout, your name in the title | "make it yours" | "Your colors, your buttons, your name on it." |
| 30–36s | Report ⚑ button + "Sandboxed, no internet" overlay | "safe by design" | "Every app runs in its own sandbox — no internet, no trackers." |
| 36–40s | End card | CTA | "Free on Google Play." |

---

#### Video 3 — "Watch Chaos Theory diverge on my phone — double pendulum RK4 simulation" (25–35s)

| Time | Shot | On-screen text | Voiceover |
|---|---|---|---|
| 0–3s | 10 ghost pendulums in perfect sync | "these start 0.001 rad apart" | "These ten pendulums start one-thousandth of a radian apart." |
| 3–12s | Let it run — trails explode apart | "…watch" | (silence + music swell) |
| 12–18s | Overlay the RK4 equation snippet (`stepRK4` in `src/starters/chaosPendulum.ts`) | "4th-order Runge–Kutta" | "It's a real RK4 integrator — the same method we use in physics class." |
| 18–26s | Switch gravity Moon → Earth → Jupiter (pill readout "Earth 9.81" → others) | "now on Jupiter" | "Same chaos on Jupiter — just faster." |
| 26–32s | Evolve prompt: *"make the trails rainbow and slow-mo"* | "remix it" | "And you can remix it with one sentence." |
| 32–35s | End card | CTA | — |

**Best platform:** YouTube Shorts + LinkedIn (physics/education audiences). Pin a comment explaining the butterfly effect in 2 lines.

---

#### Video 4 — "Moving buttons & flipping dark mode on a game while keeping my high score (Time Machine)" (25–30s)

| Time | Shot | On-screen text | Voiceover |
|---|---|---|---|
| 0–3s | FlapSling high score screen: **"BEST: 87"** | "remember this number" | "My high score is 87. Remember that." |
| 3–10s | Evolve: *"move the buttons to the right and make it dark mode"* → v2 | "change the UI…" | "I'm going to change the whole UI." |
| 10–15s | v2 running, buttons right, dark | "BEST: 87 ✅" | "Score's still there." |
| 15–22s | Open Time Machine → tap v1 | "Time Machine" | "Don't like it? Jump back to any version." |
| 22–27s | v1 restored, BEST still 87 | "no data lost" | "Every version saved. Your data never breaks." |
| 27–30s | End card | CTA | — |

**Why this works technically (for your LinkedIn caption):** `evolveToy` keeps the app's `id` while appending a version; the high score lives in the per-app vault keyed by `appId` (`createAppStorageAdapter`), not in the version's HTML — so UI evolutions and `rollbackAppVersion` never touch saved data.

---

#### Video 5 — "As an AI student, here's how we made an AI app builder NOT charge you for broken builds" (35–45s)

| Time | Shot | On-screen text | Voiceover |
|---|---|---|---|
| 0–4s | Face cam | "AI app builders charge you for their bugs" | "Most AI app builders charge you every time their AI breaks your app." |
| 4–12s | Screenshot montage of generic "credits remaining: 0" UI (mock, no real brands) | "pay → broken → pay again" | "You pay, it breaks, you pay to fix it." |
| 12–24s | Screen rec: generation progress showing **verify** step + "auto-repaired" note | "we verify before you see it" | "PocketPlay checks every app before you see it — security, syntax, blank screens — and auto-repairs what it can." |
| 24–34s | Whiteboard / notes app: "Free = offline + your own key. Pro = only pay when you tap Keep." | "pay for outcomes, not attempts" | "Free tier runs on your phone, so it costs us nothing. And if we add cloud AI, you only pay when you keep the result. Failed builds are free." |
| 34–42s | Face cam | "is this how it should work?" | "Would you pay for an AI tool that worked like this? Tell me." |
| 42–45s | End card | CTA | — |

**Comment-bait for engagement:** ask a direct question. Reply to every comment in the first 2 hours.

---

#### Video 6 — EvoBot Studio cross-promo: "Training neural-network robots with real physics — watch Gen 1 vs Gen 50 walk!" (25–35s)

| Time | Shot | On-screen text | Voiceover |
|---|---|---|---|
| 0–3s | Split screen: Gen 1 robot flops over / Gen 50 walks | "Gen 1 vs Gen 50" | — |
| 3–10s | Mini EvoBot in PocketPlay: tap **Next Gen** repeatedly, generation counter climbing | "neuroevolution" | "These robots have tiny neural networks. Each generation, the best walkers survive." |
| 10–18s | Gen ~20 awkward hopping (comedy beat) | "gen 20: …progress?" | — |
| 18–25s | Cut to **EvoBot Studio** (your full robotics project) with real physics | "the full version → EvoBot Studio" | "This pocket version is a taste of EvoBot Studio — my full robotics sim with real physics." |
| 25–32s | Gen 50 smooth walking | "50 generations later" | "Fifty generations later." |
| 32–35s | Dual end card: PocketPlay + EvoBot Studio | "both links in bio" | — |

**Cross-promo mechanics:** link EvoBot Studio from PocketPlay's Mini EvoBot "About" sheet and vice versa (a plain link out from the host chrome — never from inside the sandboxed iframe).

---

### 5.3 LinkedIn launch kit (AI + physics + robotics student angle)

LinkedIn rewards **lessons + specifics**, not hype. Post 1×/week; native video or a 5–8 slide PDF carousel.

| Week | Post | Format |
|---|---|---|
| −2 | "I'm looking for 15 Android testers for 14 days — here's why Google requires it (and what I learned about the 12-tester rule)" | Text + screenshot |
| −1 | "How I sandboxed AI-generated code on Android: CSP `default-src 'none'`, opaque-origin iframes, and a static verifier" — diagram of host ↔ bridge ↔ mini-app | 6-slide carousel |
| 0 | Launch post: Video 2 + "What I built, what's next, link in comments" | Native video |
| +1 | "RK4 vs Euler: why my double pendulum doesn't explode" (Video 3 + 2 lines of math) | Native video |
| +2 | "Pay for outcomes, not attempts: the unit economics of an AI app builder" (§4 tables, no confidential numbers) | Carousel |
| +3 | EvoBot Studio cross-promo (Video 6) + call for robotics collaborators | Native video |

**Rules:** put links in the first comment (LinkedIn de-ranks outbound links in the post body), tag your university/lab only with permission, reply to every comment within 24h.

---

## 6. Week 1–4 Metrics Checklist

### 6.1 Pre-launch (Closed Testing — weeks −4 to 0)

| Metric | Source | Target | If missed |
|---|---|---|---|
| Testers continuously opted in | Play Console → Closed testing → Testers | **≥ 14** (buffer over 12) | Recruit immediately; check Day 9 |
| Crash-free users | Android vitals | **≥ 99%** | Block Production application |
| ANR rate | Android vitals | **< 0.47%** (Play's bad-behavior threshold) | Profile WebView startup |
| Prompt → playable success | Tester form Q3 + your logs | **≥ 85%** rated ≥3/5 | Improve `routeSkills` traits / templates |
| "Would open next week" | Form Q5 | **≥ 50% Yes** | Rethink starters / first-run |
| Report button used successfully | Day-10 task | **100% of testers find it in < 10s** | Move it |
| Short-form posts published | Your calendar | **3–4 videos** before launch | Batch-record on one weekend |
| Waitlist / "comment TEST" leads | IG/YT/LinkedIn comments | **50+** | Post Video 1 + 3 again with new hooks |

### 6.2 Post-launch (Production — weeks 1–4)

| Metric | Source | Week 1 | Week 4 |
|---|---|---|---|
| Store listing conversion (visitors → installs) | Play Console → Store performance | ≥ 25% | ≥ 30% (A/B test icon + screenshot 1 with Store listing experiments) |
| Installs | Play Console | 200+ | 1,000+ |
| Activation: created or evolved ≥1 app on day 0 | In-app counter (on-device; only aggregate if user opts into analytics) | ≥ 60% | ≥ 65% |
| D1 / D7 retention | Play Console → Retention | 35% / 15% | 40% / 20% |
| Avg rating | Play Console → Ratings | ≥ 4.3 | ≥ 4.5 (prompt for review after 3rd **kept** evolution, never after a failure) |
| Crash-free users | Android vitals | ≥ 99.5% | ≥ 99.5% |
| Reports filed / 1k apps created | ReportModal | Track | Review every report within 72h |
| Policy emails from Play | Console inbox | 0 | 0 |
| Shares via remix link | `encodeRemixUrl` usage counter (opt-in analytics) | Track | ≥ 10% of active users |
| Best-performing video (views / follows / link taps) | IG / YT / TikTok analytics | Identify top hook | Make 3 variants of the winner |
| Cloud Pro waitlist sign-ups (pre-Cloud) | Simple in-app form | 50 | 300 — **gate for building Cloud Pro** |

**Weekly ritual (Sunday, 45 min):** export the numbers into one table, pick **one** metric to move next week, write one LinkedIn post about what you learned.

---

## 7. Master Submission Checklist

**Code & Pre-Release Status (already done vs. remaining before Production):**
- [x] Capacitor config (`capacitor.config.ts`), `scripts/configure-android.mjs` (`resizeableActivity="true"`, `usesCleartextTraffic="false"`), and debug APK CI (`.github/workflows/build-apk.yml`)
- [x] Real launcher UI in `src/App.tsx` + `HomeScreen.tsx` (responsive phone / tablet grid)
- [x] `ReportModal` wired into `ToyRunner.tsx` chrome
- [x] Prompt-policy gate (`verifyAndRepairToy`) wired into `CreatorStudio.tsx` & `App.tsx` generation/evolution paths
- [x] PWA manifest (`public/manifest.webmanifest`) + service worker (`public/sw.js`)
- [x] Raster PNG 192×192 / 512×512 icons (`public/icon-192.png`, `public/icon-512.png`, rendered by `scripts/render-icons.mjs`) wired into the manifest and Android launcher mipmaps
- [x] Explicit `"AI-Made"` badge on home cards & runner
- [x] `public/privacy.html` (deploys to `https://xayn0.github.io/pocketplay-os/privacy.html` with GitHub Pages)
- [x] `checkRemixSharePolicy` share-readiness helper in `src/runtime/remix.ts` (unit-tested)
- [ ] Add `targetSdkVersion 36` lock/check
- [ ] Enforce trademark **block** (not just warning) inside `encodeRemixUrl` / public hosted share links by calling `checkRemixSharePolicy` + `TRADEMARKS`
- [ ] BYOK consent sheet + move optional API key to Android Keystore encrypted storage before Play upload
- [ ] Confirm `https://xayn0.github.io/pocketplay-os/privacy.html` returns 200 after the next Pages deploy, then paste it into Play Console
- [ ] `.github/workflows/android-release.yml` (§3.5.4) with signing secrets (`*.jks` / `*.keystore` already in `.gitignore`)

**Play Console:**
- [ ] Account verified; developer email; privacy policy URL
- [ ] App access (no login required — say so)
- [ ] Ads declaration: **No ads**
- [ ] Content rating (IARC) — UGC: yes
- [ ] Target audience: 13+ or 18+ (avoid "children" — triggers Families policy)
- [ ] Data Safety: Config A / A′ / B matching the **shipped** build
- [ ] Government apps / financial features / health: No
- [ ] Store listing: name, short + full description, icon 512×512, feature graphic, 6 phone + 6 tablet screenshots
- [ ] Closed test: ≥12 opted in × 14 days → Production application (§2.5)
- [ ] 16 KB alignment check passes; no unexpected permissions in merged manifest
- [ ] Staged rollout: **20% → 50% → 100%** over a week, watching Android vitals

---

*Policy references: Google Play Developer Policy Center (Device & Network Abuse, AI-Generated Content, User Data, Metadata), Play Console Help (app testing requirements for new personal accounts; Data safety form; target API level requirements; 16 KB page sizes), Android Developers (Android 16 behavior changes — large-screen orientation & resizability), and Android Developer Verification (`support.google.com/android-developer-console/answer/16561738`). Fee and market figures: `docs/MARKET_RESEARCH_AND_EVALUATION.md` §4.3 and §5.1.*
