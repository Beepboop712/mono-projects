# Inkline

Turn text into editable diagrams. Accounts, documents synced across devices, offline editing, public share links, PNG and SVG export.

**Visuals:** process, cycle, timeline, hierarchy, mind map, comparison, funnel, pyramid, cards, stats, 2 x 2. Five styles, five palettes.

## Stack

| Part       | Choice                                                                                         | Why                                                                                                   |
| ---------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Server     | Node 22, Express 5                                                                             | Small, one process, no build step                                                                     |
| Database   | SQLite via built-in `node:sqlite`                                                              | Zero dependencies, one file, fits a single instance. Uses an experimental Node API (prints a warning) |
| Auth       | scrypt password hashes, JWT in an HttpOnly SameSite cookie, `X-Requested-With` check on writes | No tokens in JavaScript, basic CSRF protection                                                        |
| Validation | Zod                                                                                            | One schema per request                                                                                |
| Security   | Helmet with a strict CSP (no inline script), rate limits                                       |                                                                                                       |
| Client     | Plain JavaScript, SVG rendering engine shared with the share page                              | No framework needed for this UI                                                                       |
| Offline    | Service worker caches the shell, edits queue in localStorage and sync later                    |                                                                                                       |
| Claude     | Optional server proxy, `ANTHROPIC_API_KEY`                                                     | Without it the browser's built-in layout engine is used                                               |
| Tests      | `node:test` for the API, Playwright and axe for the browser                                    |                                                                                                       |

## Run locally

```bash
npm install
cp .env.example .env   # optional, then export the variables you set
npm run dev            # http://localhost:3000
```

Without `JWT_SECRET` a temporary secret is generated and sessions end on restart.

## Test

```bash
npm run lint
npm run test:api
npx playwright install chromium   # first time only
npm run test:e2e
```

## Configuration

| Variable            | Purpose                                            |
| ------------------- | -------------------------------------------------- |
| `JWT_SECRET`        | Required in production. `openssl rand -hex 32`     |
| `ANTHROPIC_API_KEY` | Optional. Enables "Visualize with Claude"          |
| `ANTHROPIC_MODEL`   | Default `claude-sonnet-5-5`                        |
| `DATABASE_PATH`     | SQLite file. Put it on a persistent disk           |
| `PORT`              | Default 3000                                       |
| `RATE_LIMIT_MAX`    | Sign in attempts per 15 minutes per IP, default 30 |

## Deploy

**Render (blueprint):** push this repo to GitHub, then in Render choose New, Blueprint, and select the repo. `render.yaml` sets up a Docker web service, a 1 GB disk at `/data` and a generated `JWT_SECRET`. Add `ANTHROPIC_API_KEY` in the dashboard if you want Claude.

**Any Docker host:**

```bash
docker build -t inkline .
docker run -p 3000:3000 -v inkline-data:/data -e JWT_SECRET=$(openssl rand -hex 32) inkline
```

Serve it over HTTPS. In production the session cookie is `Secure` and the server expects one reverse proxy in front (`trust proxy` is 1).

Run a single instance: SQLite on one disk does not scale across several servers.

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

## Known limits

- Exported PNG and SVG use fallback fonts if Google Fonts are not installed locally.
- Conflicts are resolved by keeping the newer server copy and saving your version as "(conflict copy)". There is no merge.
- No email verification or password reset yet.
- The Dockerfile was not built in the development environment because no Docker daemon was available there.
