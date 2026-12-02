# BrainiApp PWA

## Run locally

```powershell
npm install
npm run dev
```

Use the account selected by the API administrator; the repository contains no shared default login password. At first launch the `Users` list contains the existing `admin` account only. Run the API setup script once to choose its new password.

The Vite origin is `http://localhost:5173`; the default API URL is `https://localhost:7050/api`. Override it by setting `VITE_API_URL` before starting Vite.

## Checks

```powershell
npm run build
npx playwright install chromium
npm run test:e2e
```

The PWA caches its static application shell. Recent API GET responses and unfinished forms are kept on that browser. Clear site data when changing device users. New entries queue for offline sync; updates and deletions require a live API connection. The JWT exists only in the current browser session.

API entries are scoped to a project, not to an individual account. Accounts assigned to the same project can read and edit the shared knowledge in that project.
