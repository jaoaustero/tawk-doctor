# Tawk Doctor

Chrome and Firefox extension that helps support diagnose why the Tawk.to chat widget is missing or hidden on a customer site.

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
| `npm run zip` | Package the Chrome build for the Chrome Web Store |
| `npm run dev:firefox` | Dev build with reload, loads into Firefox |
| `npm run build:firefox` | Production build into `.output/firefox-mv3` |
| `npm run zip:firefox` | Package the Firefox build and its source code for Mozilla |
| `npm test` | Unit tests (Vitest) |
| `npm run lint` | ESLint with Prettier |
| `npm run type-check` | TypeScript check |

## Load in Chrome

1. Run `npm run build`.
2. Open `chrome://extensions`, enable Developer mode.
3. Click **Load unpacked** and select `.output/chrome-mv3`.
4. Open a site with Tawk, then click the Tawk Doctor icon to open the side panel.

## Load in Firefox

Needs Firefox 153 or newer.

1. Run `npm run build:firefox`.
2. Open `about:debugging#/runtime/this-firefox` and click **Load Temporary Add-on**.
3. Select `.output/firefox-mv3/manifest.json`. Firefox removes it again when it closes.
4. Open a site with Tawk, then click the Tawk Doctor icon to open the sidebar.

Other people can only install a version that Mozilla signed. The add-on ID in `wxt.config.ts` ties updates to the first
signed version, so never change it.

### Rebuild the Firefox package (for Mozilla reviewers)

On Linux or macOS with Node 20.13.1 and the npm that comes with it, run `npm ci` and `npm run build:firefox` in the
unpacked source archive. The result in `.output/firefox-mv3` is the submitted extension. All dependencies are public npm
packages, in the versions of `package-lock.json`.

## What it does

**Run diagnosis** reloads the page, records the widget's requests and socket, and shows how far the widget got: embed
code, script, settings, session, live connection, visible on the page. The cause sits at the step where it stopped, with
evidence and Help Center articles.

- **Staging / Production:** picks the deployment to check, `talk.lv` or `tawk.to`. It follows the page until you choose.
- **Clear:** drops the findings and the timeline of the tab.
- **Settings:** the `widget-settings` response without the online, offline, away and prechat states. It is
  the answer the widget itself got, because Tawk turns the extension's own requests down with a 403.
- **Timeline:** Tawk requests, socket events, console errors and CSP violations. Clears itself when the page changes.
- **Share report:** copies the report as Markdown, and as HTML for editors such as Slack that keep pasted formatting.

In Firefox the panel is a sidebar. The first time the panel opens, it explains what the extension reads. Nothing is recorded until the user agrees, as the
Chrome Web Store requires.

Session and visitor ids are removed before anything is stored, shown or shared.

## Causes it recognizes

| Step | Causes |
| --- | --- |
| Embed code | Not on the page, ids missing, page uses the other deployment |
| Widget script | Held back by a cookie banner, wrong ids, CSP, ad blocker, HTTP or network error, old Prototype.js, console errors |
| Widget settings | Refused, server error, no answer |
| Visitor session | Refused (such as a banned property), server error, no answer, cookies blocked, consent form |
| Live connection | Socket failed, dropped or got no answer, visitor banned, property disabled |
| Visible on the page | Hidden while offline, by schedule, by device, by `autoStart` or `hideWidget()`, by the site's CSS, or covered |

The rules live in `src/diagnosis/rules/`. To change the articles shown for a cause, edit `src/kb/articles.json`.
