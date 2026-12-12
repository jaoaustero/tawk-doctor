# Tawk Doctor

Chrome extension that helps support diagnose why the Tawk.to chat widget is missing or hidden on a customer site.

## Requirements

- Node 20.13.1 (`nvm use`)

## Setup

```bash
nvm use
npm install
```

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Dev build with reload, loads into Chrome |
| `npm run build` | Production build into `.output/chrome-mv3` |
| `npm run zip` | Package the extension for distribution |
| `npm test` | Unit tests (Vitest) |
| `npm run lint` | ESLint with Prettier |
| `npm run type-check` | TypeScript check |

## Load in Chrome

1. Run `npm run build`.
2. Open `chrome://extensions`, enable Developer mode.
3. Click **Load unpacked** and select `.output/chrome-mv3`.
4. Open a site with Tawk, then click the Tawk Doctor icon to open the side panel.

## Current scope (Phase 1)

- Captures Tawk network requests, WebSocket open/close, console errors and CSP violations per tab.
- Side panel shows the timeline for the active tab, with Reload & capture and Clear.

Diagnosis rules, settings lookup and the knowledge base come in later phases (see the plan in `PLAN.md`).
