# Tawk Doctor — browser extension to diagnose the chat widget

> Original plan. Where it differs from the code, the code and `README.md` are current.

## Context

CS reports "widget not showing / hidden" with a dashboard screenshot, but the cause is on the customer's page:
a script blocked by an ad blocker or CSP, a failed `widget-settings` call, a socket that never connects, a
visibility setting (desktop/mobile, offline-hide, schedule), or host CSS hiding the iframe. Today CS has to open
DevTools and guess.

Goal: a Chrome extension CS opens on the customer's page, presses **Run diagnosis**, and gets:
1. the likely cause,
2. the widget settings for that property,
3. Tawk-related errors,
4. links to matching Help Center articles,
5. a copyable report for tickets.

Out of scope for MVP: Firefox/Safari, any change to `tawk-messenger`, a remote backend, accounts.

## Facts from `tawk-messenger` this design relies on

- The loader `tawk.js` sets `$_Tawk`, `$_Tawk_AccountKey`, `$_Tawk_WidgetId` and injects `js/twk-main.js`
  (ES module) **after window `load`** (`tawk.js`, `src/lib/boot.ts`).
- Settings: `GET ${VITE_VAS}/v1/widget-settings?propertyId&widgetId&sv`, with `VITE_VAS=https://va.tawk.to` in
  production (`src/lib/widget-settings.ts`, `.env.production`). The response includes `visibility.{all,desktop,mobile}`
  and `settingsVersion` (`src/stores/widget.ts`).
- Session: `POST ${VITE_VAS}/v1/session/start` (`src/lib/register.ts`).
- Socket: `wss://<visitorSocketServer>/`, path `/s`. The widget hides itself after 5 failed connect attempts
  (`.claude/rules/websocket.md`).
- The widget is one same-origin iframe per surface: `#min-widget`, `#max-widget`, `#chat-bubble`,
  `#message-preview`, `#branding-widget`. `Tawk_API.autoStart === false` hides it.
- `boot.ts` patches `JSON.stringify` when an old Prototype.js is present. That is a known host-page conflict worth a rule.
- Other Tawk hosts seen in the repo: `upload.tawk.to`, `video.tawk.to`, `tawk.link`, `tawkto.link`.

Selectors, `Tawk_API` method names and settings field names get re-verified against `src/lib/js-api.ts` and
`processSettings()` when each rule is written.

## Recommended stack

**WXT + React + TypeScript + Tailwind**, Manifest V3, Chrome (Edge works too).
WXT handles the MV3 manifest, multi-entry builds, HMR and zipping, so there is no hand-rolled Vite config. React and
Tailwind suit a small side panel. Vitest covers the rules, which are pure functions.

## Architecture (all local to the browser)

```
 customer page (every frame)                      extension
┌───────────────────────────────┐   postMessage  ┌─────────────────────┐   ┌───────────────────┐
│ hook.ts  (MAIN world,         │ ─────────────▶ │ relay.ts (ISOLATED) │──▶│ background (SW)   │
│ document_start, all_frames)   │                │ relays to SW        │   │ - webRequest log  │
│ - wrap fetch / XHR            │                └─────────────────────┘   │ - fetch settings  │
│ - wrap WebSocket              │                                          │ - per-tab events  │
│ - console.error/warn          │   on "Run" ──▶ snapshot.ts (MAIN)        │   (storage.session)│
│ - error / rejection / CSP     │   reads $_Tawk, Tawk_API, iframes, CSS   └─────────┬─────────┘
└───────────────────────────────┘                                                    │
                                                                         ┌───────────▼──────────┐
                                   rules engine (pure TS) + kb.json ───▶ │ Side panel (React)   │
                                                                         └──────────────────────┘
```

### 1. Collectors (events)
- `hook.ts` runs in the MAIN world at `document_start`, so it sees calls before the widget loads. It records only
  events whose URL host is a Tawk host, plus `console.error`/`console.warn`, `error`, `unhandledrejection` and
  `securitypolicyviolation` whose message, stack or URL mentions Tawk.
- Background `chrome.webRequest` (`onCompleted`, `onErrorOccurred`) for Tawk hosts. This catches what JS hooks
  cannot: script loads blocked by ad blockers (`net::ERR_BLOCKED_BY_CLIENT`), DNS and TLS errors, and 4xx/5xx on
  `twk-main.js`, `/v1/widget-settings` and `/v1/session/start`.
- Events are kept per tab (cap ~500) in `chrome.storage.session` and cleared on navigation.

### 2. Snapshot (on demand, when Run is pressed), injected into the page
- Embed: loader present, `$_Tawk_AccountKey` and `$_Tawk_WidgetId`, duplicate embeds, `$_Tawk` flags, whether
  `Tawk_API` exists and its `autoStart` value.
- Widget DOM: for each surface iframe, whether it exists, computed `display`/`visibility`/`opacity`, size, whether
  it is on screen, any hidden ancestor, whether `elementFromPoint` at its centre is covered, and z-index.
- Environment: viewport width, mobile UA, storage access, old Prototype.js.

### 3. Settings fetch
The background service worker calls `https://va.tawk.to/v1/widget-settings?propertyId=…&widgetId=…`. The host
permission avoids CORS, and no visitor session is created. The settings are shown as a table, with the fields
that can hide the widget highlighted (visibility per device, offline-hide, schedule, domain restrictions).

### 4. Rules engine
Each rule in `src/rules/` is a pure function
`(ctx: { events, snapshot, settings, page }) => Finding | null`, where a `Finding` is
`{ id, severity: 'error' | 'warn' | 'info', title, why, evidence[], kbTags[] }`. Plain TypeScript, no DSL.

### MVP rules (~15)

| Rule | Detects | KB tags |
| --- | --- | --- |
| `embed-missing` | no loader or ids on the page | `install`, `embed-code` |
| `script-blocked` | `twk-main.js` blocked by an ad blocker or extension | `adblock`, `blocked` |
| `script-http-error` | 4xx/5xx or DNS failure on Tawk scripts | `network`, `firewall` |
| `csp-violation` | CSP blocks a Tawk script, frame or connection | `csp`, `install` |
| `settings-request-failed` | `/widget-settings` fails or 404s (bad property or widget id) | `embed-code`, `widget-id` |
| `session-start-failed` | `/session/start` fails | `network`, `visitor` |
| `socket-failed` | WebSocket never opens, or reconnects ≥5 times (widget hides) | `websocket`, `firewall`, `proxy` |
| `hidden-by-visibility-setting` | visibility settings hide the widget for the current device | `widget-visibility`, `mobile` |
| `hidden-offline` | "hide when offline" is on and no agent is online | `offline`, `widget-visibility` |
| `outside-schedule` | schedule setting closes the widget right now | `schedule` |
| `autostart-false` | `Tawk_API.autoStart = false` or `hideWidget()` was called | `javascript-api` |
| `hidden-by-host-css` | iframe or ancestor has `display:none`, opacity 0, off-screen or zero size | `widget-visibility`, `custom-css` |
| `covered-by-element` | another element sits over the launcher | `widget-visibility`, `z-index` |
| `consent-required` | a consent gate is blocking chat | `consent`, `gdpr` |
| `prototype-conflict` | old Prototype.js patching `JSON` | `compatibility` |
| `tawk-console-error` | catch-all for other Tawk console errors, showing the raw message | — |

A run with no findings still shows the raw checks (script loaded, settings OK, socket OK), so CS can rule things out.

## Knowledge base (local JSON)

- `scripts/scrape-kb.ts` (run manually, or on a CI schedule via `npm run kb:update`) crawls the Tawk.to Help Center
  and writes `src/kb/kb.json` as `[{ id, title, url, summary, tags: [] }]`. **To confirm first:** the exact URL
  and whether it can be scraped. Try the sitemap first, then fall back to HTML.
- Tags are suggested from title and body keywords, then curated in `src/kb/tag-overrides.json`
  (`{ "<article id>": ["csp", "install"] }`). Hand-curating 30–50 articles covers the MVP rules.
- Matching: a finding's `kbTags` are compared with article tags, ranked by overlap, and the top 3 are shown as links.
  The JSON is bundled, so no network call is needed at diagnosis time.

## UI: side panel (`chrome.sidePanel`)

```
┌──────────────────────────────────────────┐
│ Tawk Doctor            example-shop.com  │
│ Property 5f3…a1  Widget 1h2…xz           │
│ [ ▶ Run diagnosis ]  [ Reload & capture ]│
├──────────────────────────────────────────┤
│ ✖ Widget is hidden for desktop visitors  │
│   Setting "Show on desktop" is OFF       │
│   Evidence: settings.visibility.desktop  │
│   📖 Widget visibility   📖 Mobile/Desktop│
│ ✖ Script blocked by client (ad blocker)  │
│   twk-main.js → ERR_BLOCKED_BY_CLIENT    │
│   📖 Widget blocked by adblock           │
│ ⚠ WebSocket reconnected 4×               │
├──────────────────────────────────────────┤
│ Tabs: Findings | Settings | Timeline     │
├──────────────────────────────────────────┤
│ [ Copy report (markdown) ]               │
└──────────────────────────────────────────┘
```

- **Reload & capture** reloads the tab with the hooks active, so load-time failures are recorded. The widget loads
  after `load`, so opening the panel late would otherwise miss early errors.
- **Copy report** includes the URL, ids, browser and viewport, findings, the settings snapshot and the last 50
  events. Session keys and tokens (`k`, `tkn`, visitor ids) are stripped. This replaces the screenshot in tickets.

## Folder layout (`~/dev/tawk/tawk-doctor/`)

```
wxt.config.ts          manifest: permissions [sidePanel, webRequest, storage, scripting, activeTab];
                       host_permissions [*.tawk.to, tawk.link, tawkto.link]; hook injection via content_scripts
entrypoints/
  hook.content.ts      MAIN world, document_start, all_frames
  relay.content.ts     ISOLATED world relay
  background.ts        webRequest log, settings fetch, message hub
  sidepanel/           React app (App.tsx, FindingCard, SettingsTable, Timeline)
src/rules/             one file per rule, plus index.ts and types.ts
src/snapshot.ts        page-side snapshot function
src/kb/                kb.json, tag-overrides.json, match.ts
src/report.ts          markdown report and redaction
scripts/scrape-kb.ts
tests/                 Vitest: rules (event/snapshot/settings fixtures), KB matcher, redaction
```

## Phases

1. **Skeleton:** WXT + React + Tailwind, side panel opens, hook + relay + webRequest log shows a raw timeline.
2. **Snapshot + settings:** settings fetch, snapshot, and the first six rules (embed, script-blocked, settings-failed,
   socket, visibility, host-css).
3. **Complete:** remaining rules, Settings tab, Copy report.
4. **KB:** scrape, tag curation, link matching.
5. **Distribution:** `wxt zip`, load unpacked for a CS pilot, then an unlisted Chrome Web Store listing or a managed policy.

## Verification

- **Unit:** `npm test` in `tawk-doctor`. Each rule is tested against positive and negative fixture contexts. Also
  covers the KB matcher and report redaction.
- **Manual matrix** on `~/dev/tawk/tawk-messenger/server/sample-test-page.html` or any site with the embed, one
  scenario per rule, confirming the expected finding and KB link:
  - an ad-blocker or DNR rule blocking `*.tawk.to`
  - a page CSP without Tawk hosts
  - a wrong widget id
  - `Tawk_API.autoStart = false`
  - `iframe { display: none }` injected
  - desktop visibility OFF in dashboard settings
  - `wss` blocked via DevTools offline or network conditions
  - a mobile viewport with mobile visibility OFF
- **Clean case:** a healthy page produces no errors and all raw checks are green.
- **Privacy:** the Network tab shows only the `va.tawk.to` settings call from the extension, and the report contains no tokens.

## Assumptions to confirm

- Chrome and Edge only, internal CS use, no backend or login.
- No changes to `tawk-messenger` for the MVP. Later, the widget could expose `Tawk_API.getDiagnostics()` (store state,
  last failure reason). That would make rules more accurate but needs a widget release, so it is not required now.
- The Help Center is publicly scrapable. If not, the KB JSON is curated by hand from a list of URLs.
