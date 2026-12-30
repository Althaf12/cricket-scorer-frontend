# Cricket Scorer Frontend

Scores limited-overs cricket ball by ball, with or without signal. React 19, MUI 7, TypeScript, Vite.

## Run it

```
npm install
npm run dev        # http://localhost:5178
```

Guests need no backend. For signed-in use, run `cricket-scorer-backend` (8083), `eternivity-auth` (8080) and the portal (5173).
After a local sign-in the portal does not send you back (it only returns to `*.eternivity.com`), so reopen `localhost:5178` yourself.

| Command | Does |
|---|---|
| `npm run build` | Type-checks, then builds to `dist/` |
| `npm run lint` / `npm test` | ESLint / unit tests |
| `npm run fixtures` | Checks that the scoring fixtures equal the backend's |
| `npm run e2e` | Plays matches in the installed Chrome. Needs `npm run dev`, and the backend's `mvn spring-boot:test-run` |

`VITE_AUTH_BASE_URL`, `VITE_MAIN_SITE_URL` and `VITE_API_BASE` are set in `.env.development` and `.env.production`. Never put secrets in them.

## How it is put together

- `src/engine/` holds the rules of scoring, without any UI. The backend has the same rules in Java, and `src/engine/fixtures/fixtures.json` is shared by both. Change a rule in both places and add a case.
- `src/data/` reads and writes. Pages use one `Repository`: IndexedDB for guests, the API when signed in.
- `src/data/scorer.ts` applies each ball on screen at once. When signed in it also queues the ball and sends the queue in order, so a lost signal costs nothing. If the server has moved on, it stops and asks the user.
- `src/data/guestImport.ts` moves a guest's matches into their account.
- `/live/:token` is the public page. It listens for a new version, then fetches the match.

## Hosting

Serve `dist/` with every unknown path answered by `index.html`. Do not cache `index.html` or `sw.js`.
Pushes to `main` go live on Cloudflare Pages; the headers are in `public/_headers`. Pushes to `develop` go to the test server.
