# BrainiApp PWA

## Run locally

```powershell
npm install
npm run dev
```

Use the account selected by the API administrator; the repository contains no shared default login password. At first launch the `Users` list contains the existing `admin` account only. Run the API setup script once to choose its new password.

The Vite origin is `http://localhost:5173`; the default API URL is `https://localhost:7050/api`. Override it by setting `VITE_API_URL` before starting Vite.

## Microfrontend architecture

The PWA is the integrating shell: it owns authentication, the shared desktop/mobile navigation, workspace selection, API client, offline queue, and Vue Router. The Errors, Configurations, ADRs, and Administration modules are exposed as federated Vue remotes and loaded by the shell on the existing routes. Shared Vue and Vue Router dependencies keep a single application runtime.

Run `npm run dev` or `npm run build`; the pre-scripts build local remotes into `public/microfrontends/` before starting or building the shell. The shell reads `public/microfrontends.json` at runtime. Empty/missing remote entries use the local build; set a remote value to its published base URL (the directory containing `assets/remoteEntry.js`) to use an independent deployment without rebuilding the shell. The service worker caches external remote entries and JavaScript chunks on first load, so a module already visited remains available offline.

### Build and deploy one remote

```powershell
npm run build:remote -- errors https://cdn.example.com/brainiapp/errors/
```

Choose `errors`, `configurations`, `adrs`, or `administration`. Pass its public base URL as the second argument; the built entry and chunks use it for asset paths. The output is `dist-remotes/<name>/`; publish its contents as a static site. Point the shell's `public/microfrontends.json` entry to that site's base URL:

```json
{
  "errors": "https://cdn.example.com/brainiapp/errors/"
}
```

The host must serve `remoteEntry.js` and its assets over HTTPS and return `Access-Control-Allow-Origin` for the shell's exact origin (or `*` for public, credential-free assets). Configure that response header on the remote's web server/CDN, not in the shell. For example, an Nginx static host can add `add_header Access-Control-Allow-Origin https://app.example.com always;` and `add_header Access-Control-Allow-Methods "GET, HEAD, OPTIONS" always;` to the remote location. The shell's own host must serve `microfrontends.json` as JSON. Since that config is network-first cached by the PWA, publish URL changes take effect online and fall back to the last cached config offline.

Remote URLs are selected at runtime through `public/microfrontends.json`; an empty object uses locally built remotes. This file is copied into the production shell, so updating it does not require rebuilding the shell. To run the shell against a remote during local development, set its URL there, run `npm run dev`, and restore `{}` afterward for all-local development.

## Independent deployment workflow

1. Build the remote: `npm run build:remote -- errors https://cdn.example.com/brainiapp/errors/` (PowerShell). Its assets use that absolute deployment base; the local remote folders used by the shell are not overwritten.
2. Publish the contents of `dist-remotes/errors/` at that URL and configure the remote host's CORS allow-origin for the shell origin.
3. Add/update `"errors": "https://cdn.example.com/brainiapp/errors/"` in `public/microfrontends.json`, build and deploy the shell. Later remote releases only require steps 1–2 and do not require rebuilding the shell, provided the remote contract stays compatible.

For all-local development, leave `public/microfrontends.json` as `{}` and use `npm run dev`. `npm run build` creates the local remotes and shell for production; `npm run preview` serves that build.

## Checks

```powershell
npm run build
npx playwright install chromium
npm run test:e2e
```

The PWA caches its static application shell. Recent API GET responses and unfinished forms are kept on that browser. Clear site data when changing device users. New entries queue for offline sync; updates and deletions require a live API connection. The JWT exists only in the current browser session.

API entries are scoped to a project, not to an individual account. Accounts assigned to the same project can read and edit the shared knowledge in that project.
