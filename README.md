# Habit

A personal workspace for tracking activities with progress grids, planning free time, keeping
obligations visible with reminders, and writing Markdown notes.

## Requirements

Go 1.27, Node.js 26, pnpm and Docker.

## Setup

```sh
cp .env.example .env
```

Set `DB_PASSWORD` in `.env`, then create a Google OAuth client for sign-in:

1. Open [Google Cloud Console](https://console.cloud.google.com/), create or pick a project and
   open Google Auth Platform.
2. Under Branding, set the app name and support email. Under Audience, choose External and add
   your Google account as a test user.
3. Under Clients, create a client of type Web application. Add `BASE_URL` (for example
   `http://localhost:8080`) to Authorized JavaScript origins and `AUTH_REDIRECT_URL` (for example
   `http://localhost:8080/auth/callback`) to Authorized redirect URIs.
4. Copy the client ID and secret into `AUTH_CLIENT_ID` and `AUTH_CLIENT_SECRET`. Keep
   `AUTH_ISSUER=https://accounts.google.com`.

```sh
pnpm --dir web install
pnpm --dir web build
make db
make migrate-up
make run
```

The application is available at `BASE_URL`.

## Commands

| Command             | Purpose                                                      |
| ------------------- | ------------------------------------------------------------ |
| `make db`           | Start PostgreSQL with Docker Compose                         |
| `make migrate-up`   | Apply database migrations                                    |
| `make migrate-down` | Roll back the latest migration                               |
| `make run`          | Run the server with settings from `.env`                     |
| `make build`        | Build the frontend and the `build/habit` binary              |
| `make generate`     | Regenerate sqlc and Protobuf code                            |
| `make fmt`          | Format Go and web code                                       |
| `make lint`         | Check generated code, lint Go and web code                   |
| `make test`         | Run Go and web tests and print Go coverage                   |
| `make e2e`          | Start the e2e stack, run the Playwright tests and stop it    |
| `make security`     | Check Go and web dependencies for known vulnerabilities      |
| `make pre-commit`   | Generate, format, lint and test before committing            |

Frontend commands run inside `web/` with pnpm, for example `pnpm dev`, `pnpm lint` and `pnpm test`.

## Tests

- `tests/integration`: Go tests that start the server with a PostgreSQL container and a fake
  identity provider, send real requests and check the stored data. Only external systems are
  replaced.
- Go unit tests sit next to pure functions, such as `internal/domain/period`.
- `web/src/**/*.test.ts`: Vitest tests of pure TypeScript functions in Node, next to the code they test.
- `web/tests/integration`: Vitest tests that render the whole application in headless Chromium
  against an in-memory backend at the transport boundary. Install the browser once with
  `pnpm --dir web exec playwright install chromium-headless-shell`.
- `e2e`: Playwright tests that drive the application in a real browser. They know only the UI and
  the API contract: route patterns for simulated network failures come from the generated
  Protobuf descriptors. `make e2e` starts the stack, runs them on a desktop and a phone profile
  and stops the stack.
