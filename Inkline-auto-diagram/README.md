# Inkline Auto-Diagram

Turn text into editable diagrams, synced across devices. Built with Node, Express, SQLite, and a plain JavaScript SVG rendering engine.

## Features

- 11 visual types: process, cycle, timeline, hierarchy, mind map, comparison, funnel, pyramid, cards, stats, and 2 x 2
- Five styles and five palettes, with PNG and SVG export
- Accounts and documents synced across devices
- Offline editing: edits queue in localStorage and sync when you are back online
- Public share links that never expose the source text
- Optional "Visualize with Claude" layouts, with a built-in browser layout engine as the fallback

## Tech Stack

- **Server:** Node 22, Express 5
- **Database:** SQLite via built-in `node:sqlite` (experimental API, prints a warning)
- **Auth:** scrypt password hashes, JWT in an HttpOnly SameSite cookie, `X-Requested-With` check on writes
- **Validation:** Zod, one schema per request
- **Security:** Helmet with a strict CSP (no inline script) and rate limits
- **Client:** plain JavaScript, with an SVG rendering engine shared by the editor and the share page
- **Offline:** service worker for the app shell
- **AI:** optional server proxy to Claude via `ANTHROPIC_API_KEY`
- **Tooling:** ESLint, Prettier, `node:test`, Playwright, axe

## Getting Started

```bash
npm install
cp .env.example .env   # optional, then export the variables you set
npm run dev            # http://localhost:3000
```

Without `JWT_SECRET` a temporary secret is generated and sessions end on restart.

### Quality checks

```bash
npm run lint
npm run test:api
npx playwright install chromium   # first time only
npm run test:e2e
```

### Configuration

| Variable            | Purpose                                            |
| ------------------- | -------------------------------------------------- |
| `JWT_SECRET`        | Required in production. `openssl rand -hex 32`     |
| `ANTHROPIC_API_KEY` | Optional. Enables "Visualize with Claude"          |
| `ANTHROPIC_MODEL`   | Default `claude-sonnet-5-5`                        |
| `DATABASE_PATH`     | SQLite file. Put it on a persistent disk           |
| `PORT`              | Default 3000                                       |
| `RATE_LIMIT_MAX`    | Sign in attempts per 15 minutes per IP, default 30 |

## Project Structure

```
server.js              # entry point
src/
├─ app.js              # Express app, security and routing
├─ auth.js             # registration, login, sessions
├─ db.js               # SQLite access
├─ generate.js         # Claude proxy
└─ routes/docs.js      # document, share and public routes
public/
├─ index.html, app.js  # editor
├─ engine.js           # SVG rendering engine
├─ share.html, share.js# public share page
└─ sw.js               # service worker
tests/                 # API tests and Playwright end-to-end tests
```

## API

| Method and path                                  | Purpose                                                                                |
| ------------------------------------------------ | -------------------------------------------------------------------------------------- |
| `POST /api/auth/register`, `/login`, `/logout`   | Account session                                                                        |
| `GET /api/auth/session`                          | Current user or `null`                                                                 |
| `DELETE /api/auth/me`                            | Delete account (needs password)                                                        |
| `GET /api/docs`                                  | List your documents                                                                    |
| `PUT /api/docs/:id`                              | Create or update. Send `baseUpdatedAt`, a stale write returns 409 with the server copy |
| `DELETE /api/docs/:id`                           | Delete                                                                                 |
| `POST` or `DELETE /api/docs/:id/share`           | Turn the public link on or off                                                         |
| `GET /api/public/:token`                         | Public visual (never includes source text)                                             |
| `GET /api/generate/status`, `POST /api/generate` | Claude proxy                                                                           |

## Deployment

**Render (blueprint):** push this folder to a GitHub repo, then in Render choose New, Blueprint, and select the repo. `render.yaml` sets up a Docker web service, a 1 GB disk at `/data`, and a generated `JWT_SECRET`. Add `ANTHROPIC_API_KEY` in the dashboard if you want Claude.

**Any Docker host:**

```bash
docker build -t inkline .
docker run -p 3000:3000 -v inkline-data:/data -e JWT_SECRET=$(openssl rand -hex 32) inkline
```

Serve it over HTTPS and run a single instance, because SQLite on one disk does not scale across servers.

## Known Limits

- Exported PNG and SVG use fallback fonts if Google Fonts are not installed locally
- Conflicts keep the newer server copy and save your version as "(conflict copy)", with no merge
- No email verification or password reset yet
- The Dockerfile has not been built in the development environment

## License

No license has been chosen yet.
