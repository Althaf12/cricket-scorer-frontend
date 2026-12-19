# Cricket Scorer Frontend

## Development

```powershell
npm install
npm run dev
```

The Vite development port is `5178`.

## Environment

- `VITE_AUTH_BASE_URL` — Eternivity Auth base URL
- `VITE_MAIN_SITE_URL` — Eternivity portal URL
- `VITE_API_BASE` — Cricket backend API base URL

Copy `.env.example` to `.env.local` for local development. Never put tokens or credentials in Vite variables.

Production build:

```powershell
npm run build
```

The static output is `dist/`. Reverse-proxy configuration must preserve SPA routes and must not cache authenticated/API responses as the application shell.

## Storage

The application is guest/local-first and persists entities and match state in IndexedDB. Cloud API operations are separated through `RemoteApiAdapter`; guest data is not automatically uploaded. `syncService` provides an IndexedDB-backed pending synchronisation queue.

## Public live page

`/live/:publicToken` is read-only and consumes the backend public snapshot/SSE endpoints.

## PWA

The manifest and application-shell service worker are in `public/`. Authentication and API mutation responses are not deliberately cached. The worker should not be used to serve stale private/scoring API responses.
