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

## Current scope

- **Timeline:** captures Tawk network requests, WebSocket open/close, console errors and CSP violations per tab.
- **Run diagnosis:** reads the page (loader, mount points, computed styles), fetches widget settings from `va.tawk.to`, and runs six rules:
  embed missing, requests blocked by the browser, failed settings request, repeated socket failures,
  visibility settings that hide the widget for this device (and `autoStart`), and page CSS that hides or covers the launcher.
- **Checks:** every run lists the raw facts it used, so support can rule things out.

The knowledge base links and the remaining rules come in later phases (see `PLAN.md`).
