# Sweety

[![Sweety CI](https://github.com/Aoshinnegi09/Sweety/actions/workflows/ci.yml/badge.svg)](https://github.com/Aoshinnegi09/Sweety/actions/workflows/ci.yml)

A personal glucose diary for recording up to four blood glucose readings per day, with daily and monthly summaries. Built with React, Express and PostgreSQL.

The app records values; it does **not** interpret them, diagnose illness, or offer treatment advice. The demo data is fictional.

## Features

- Register, log in and log out; passwords are hashed with bcrypt (via `bcryptjs`).
- Private readings: each user can add, view, edit and delete only their own records.
- Four time slots: Morning (fasting), After breakfast, After lunch and After dinner.
- Clear validation for missing values, integers outside 40–600 mg/dl, duplicate slots, a full day and future dates.
- Daily report with all readings in meal order; month-to-date report; whole previous-month report. Each shows highest, lowest, average (one decimal in the UI) and count.
- Responsive interface with day/month navigation, empty states, loading states, confirmation before deletion and error messages.
- Reading history with inclusive date-range and time-slot filtering, server-side pagination, editing and deletion.
- Export the selected daily, month-to-date or previous-month report's readings as CSV (date, time slot, glucose value). Exports do not contain user IDs or account information.
- Daily-average chart with detailed tooltips showing the day's lowest and highest values and number of readings.

**Bonuses included:** filtered history, CSV export, daily-average trend chart, optional full-stack Docker Compose, React Testing Library, Playwright/axe accessibility checks, and a GitHub Actions workflow.

## Screenshots

!\[Sweety overview showing a day's readings and month-to-date trend](docs/screenshots/overview.png)

More screenshots: [Login](docs/screenshots/login.png) · [Add reading](docs/screenshots/add-reading.png) · [Edit reading](docs/screenshots/edit-reading.png) · [Reports](docs/screenshots/reports.png) · [Previous month](docs/screenshots/previous-month.png) · [Mobile](docs/screenshots/mobile.png) · [Reading history](docs/screenshots/history.png) · [Mobile history](docs/screenshots/history-mobile.png) · [CSV report](docs/screenshots/report-export.png).

See [upgrade instructions](docs/UPGRADE.md) if you already have a running Sweety installation. See [publishing instructions](docs/PUBLISH.md) for pushing the existing history to GitHub. See [the demo walkthrough](docs/DEMO.md) for a short screen-recording plan and [verification notes](docs/VERIFICATION.md) for the checks performed.

## Quick start

Requirements: Node.js 22.22.2+ (22 LTS) or 24.15.0+ (24 LTS), npm, PostgreSQL 17 or Docker with Compose.

From the project root:

```bash
npm ci
```

Create a local environment file:

```bash
# macOS/Linux
cp .env.example .env
```

```powershell
# Windows PowerShell
Copy-Item .env.example .env
```

Generate a random signing secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Paste that output into `JWT\_SECRET` in `.env` (do not commit it). The remaining sample values work with the supplied Compose file.

### 1\. Database

**Docker (recommended):**

```bash
docker compose up -d db
docker compose ps
```

Wait for `db` to be healthy. The first startup creates both `sweety` and `sweety\_test`. The default Windows-friendly host port is **55433** (the container still uses 5432). Use `POSTGRES\_HOST\_PORT` and update both database URLs in `.env` if you need a different host port. The Compose project name stays `sweety` to preserve the existing named volume.

**Without Docker:** create a database user and the two databases as a PostgreSQL administrator. Example with `psql`:

```sql
CREATE ROLE sweety LOGIN PASSWORD 'sweety\_local';
CREATE DATABASE sweety OWNER sweety;
CREATE DATABASE sweety\_test OWNER sweety;
```

Use your chosen local password in both database URLs. If you change `POSTGRES\_PASSWORD` after creating the Docker volume, PostgreSQL will retain its existing password; change it inside PostgreSQL or create a fresh development volume (which deletes its data).

Then initialize and seed the database:

```bash
npm run db:migrate
npm run db:seed
```

The seed creates one demo user with sample readings spread across the current and previous calendar months. Running it again leaves the existing demo user and readings unchanged.

| Demo login | Value               |
| ---------- | ------------------- |
| Email      | demo@sweety.example |
| Password   | SweetyDemo123!      |

These are deliberately public **local-only** demo credentials. Do not enable this account in a real deployment.

### 2\. Run the server and client

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The API is at http://localhost:4000/api and Vite proxies frontend API requests, so the browser uses the same origin.

Alternatively, run `npm run dev:server` and `npm run dev:client` in separate terminals.

### 3\. Production build (local)

```bash
npm run build
npm start
```

Open [http://localhost:4000](http://localhost:4000). Express serves the built frontend and the API from one origin. For an HTTPS deployment, set `COOKIE\_SECURE=true` and use a fresh secret and database. Do not seed demo credentials in a public deployment.

### 4\. Optional: run the entire app in Docker

After creating `.env` with a random JWT secret, stop any local `npm run dev` session using port 4000. Start both services with a single command:

```bash
docker compose --profile app up --build -d
docker compose --profile app ps
```

Open [http://localhost:4000](http://localhost:4000) once the app becomes healthy. The application container applies the database schema on startup and serves the built React app via Express. For **local demo use only**, optionally seed via `docker compose exec app npm run db:seed`. Stop with `docker compose --profile app down` (do not add `-v` unless you intend to delete the database volume).

The app container uses the service hostname `db`, preventing the usual host/container localhost mix-up. Change `APP\_HOST\_PORT` only if the chosen local port is occupied. The example internal connection assumes a URL-safe local PostgreSQL password.

### 5\. Run tests

```bash
npm test
```

The integration suite uses a real PostgreSQL database via `TEST\_DATABASE\_URL`; it creates a temporary schema and removes it after testing. If that variable is missing, the integration suite is explicitly skipped; the unit tests and React form tests still run. Keep the test database separate from real patient data.

```bash
npm run test:server
npm run test:client
```

For the reproducible browser tests, install Playwright Chromium once, then run:

```bash
npx playwright install chromium
npm run test:e2e
```

The browser suite builds the app, launches its own Express server on port 4178 and creates an independent random PostgreSQL schema in `TEST\_DATABASE\_URL`. It registers fictional test accounts, exercises the real API through the UI, checks the CSV contents, and runs axe-core accessibility scans against selected desktop and mobile pages. It never uses the running development app or its database. Test reports are in `playwright-report/` (ignored by Git). The schema is removed on graceful shutdown; a forced termination could leave an isolated test schema in the test database.

GitHub Actions is configured to provision PostgreSQL 17, install Chromium, run unit/integration and browser tests, and verify the production build on pushes and pull requests. The hosted result must be checked after the public repository is published.

## How the reports work

All dates are calendar dates in `APP\_TIMEZONE` (default Asia/Kolkata), not UTC timestamps. The date picker and API agree on what counts as today. A selected date of **15 October 2026** produces:

| Report                   | Inclusive range     |
| ------------------------ | ------------------- |
| Daily                    | 15 Oct 2026         |
| Month-to-date            | 1 Oct – 15 Oct 2026 |
| Monthly (previous month) | 1 Sep – 30 Sep 2026 |

The previous month is calculated from the first day of the selected month, including leap years and year boundaries. The API calculates summary values over every stored reading in the range, not over averages of individual days. A range with zero readings returns count 0 and null statistics; the UI shows dashes and an empty state. The optional chart shows **daily averages**, with gaps for missing days rather than treating them as zero.

## API

All API routes are prefixed with `/api`. JSON request bodies use `Content-Type: application/json`. Login and signup set an HttpOnly session cookie (7-day expiry); the browser includes it automatically.

| Method | Endpoint                                    | Purpose                                                  |
| ------ | ------------------------------------------- | -------------------------------------------------------- |
| GET    | /health                                     | Database connectivity                                    |
| POST   | /auth/register                              | Register with name, email, password                      |
| POST   | /auth/login                                 | Log in with email, password                              |
| POST   | /auth/logout                                | Clear session cookie; send `{}`                          |
| GET    | /auth/me                                    | Current account and server calendar date                 |
| GET    | /readings?date=2026-10-15\&page=1\&limit=20 | Private readings, optional exact date/range/slot filters |
| POST   | /readings                                   | Add reading                                              |
| PUT    | /readings/:id                               | Replace date, slot and value of own reading              |
| DELETE | /readings/:id                               | Delete own reading                                       |
| GET    | /reports?date=2026-10-15                    | All three reports                                        |

Reading request example:

```json
{ "date": "2026-10-15", "slot": "lunch", "value": 135 }
```

Slot keys: `morning`, `breakfast`, `lunch`, `dinner`. API errors include a machine-readable code and a user-facing message; validation errors may include the affected field.

```json
{
  "error": {
    "code": "DUPLICATE\_SLOT",
    "message": "You already have an After lunch reading for this date.",
    "field": "slot"
  }
}
```

Typical status codes: 201 for creation, 200 for reads/updates, 204 for deletion/logout, 400 for invalid input, 401 for unauthenticated, 404 for missing or other-user records, 409 for conflicts, 429 for rate-limited auth requests.

The readings endpoint defaults to 20 records, permits up to 100 per page, and returns `readings`, `page`, `limit`, and `total`. The history screen uses 10 per page. Filters can be combined: `GET /api/readings?from=2026-10-01\&to=2026-10-15\&slot=lunch\&page=1\&limit=10`. Date boundaries are inclusive; `date` is an alternative to `from`/`to`, and inverted ranges are rejected.

## Structure

```text
Sweety/
├── client/
│   ├── src/               React views, form, chart, API client, styles
│   ├── test/              ReadingForm tests
│   └── vite.config.js
├── server/
│   ├── db/schema.sql      PostgreSQL tables and constraints
│   ├── scripts/           Database migration and seed
│   ├── src/               Express app, validation, dates, readings
│   └── test/              Domain and real PostgreSQL API tests
├── e2e/                  Isolated Playwright and accessibility tests
├── playwright.config.js
├── Dockerfile
├── docs/screenshots/
├── .github/workflows/ci.yml
├── .env.example
├── compose.yaml
└── package.json
```

### Architecture

```mermaid
flowchart LR
  Browser\["React: overview, history, reports"] -->|"Same-origin JSON + HttpOnly cookie"| Express\["Express API"]
  Express --> Auth\["Verify user session"]
  Auth --> Validate\["Validate date, slot, value and filters"]
  Validate --> Repository\["Parameterized repository"]
  Repository --> DB\[("PostgreSQL 17")]
  Repository --> Calculate\["Report statistics"]
  Calculate --> Express
  Express -->|"Private data only"| Browser
  Browser -->|"Selected report readings"| CSV\["Local CSV download"]
```

The Vite proxy provides a single origin in development; in production Express serves the compiled React files and REST API. Report calculations use the authenticated user's rows; CSV generation uses that selected report response, with no additional data request.

### Data model

```mermaid
erDiagram
  USERS ||--o{ READINGS : owns
  USERS {
    integer id PK
    text name
    text email UK
    text password\_hash
    timestamptz created\_at
  }
  READINGS {
    integer id PK
    integer user\_id FK
    date reading\_date
    text slot
    integer value
    timestamptz created\_at
    timestamptz updated\_at
  }
```

Composite uniqueness: `(user\_id, reading\_date, slot)`. The slot check establishes four allowed meal-relative slots; the integer value check enforces 40–600 mg/dl. The unique index also supports date/range filtering for a single user.

The database constrains the allowed slots to exactly the four specified keys, and the unique constraint prevents duplicates. Together, these guarantee at most four readings per user per day, even if two requests arrive simultaneously. A fifth attempt on a full date gets the daily-limit message; a repeat on a partially filled date gets the duplicate-slot message. Updating an existing reading to its own slot is allowed.

All reading queries are parameterized and scoped using the user ID from a verified session, never a user-supplied ID. Email is case-normalized and uniquely constrained. Passwords use bcrypt cost 12; passwords longer than bcrypt's 72-byte input limit are rejected. Cookies are HttpOnly and SameSite=Lax, and auth endpoints are rate-limited. The API does not return password hashes.

## Notes

### Assumptions

- This is an educational single-patient diary, not a medical device or production electronic health record. There are no medical classifications, alerts or treatment suggestions.
- A time slot is a meal-relative label, not a timestamp. The user chooses a date and one of the four slots; actual clock times are not required.
- All users use one configured application time zone. The selected date must be valid and nonfuture, with supported years from 0002 onward.
- Registration signs the user in immediately. The app keeps one session in a signed cookie; logout clears it in that browser. Tokens are not stored in a database.
- Deleting a reading permanently removes it. There is no audit history because the brief does not request one.
- History filters do not change the selected report period. CSV export contains the selected period’s raw readings, while summary metrics are shown on screen.
- Docker Compose defaults to PostgreSQL only; the opt-in `app` profile runs the built React/Express application, without automatically creating a public demo account.

### With more time

- Add user-specific time zones, email verification, password reset and revocable server-side sessions.
- Add HTTPS deployment configuration, structured audit logs, security review and regulated-data privacy controls before collecting any real patient data.
- Add user preference settings, export summary totals alongside raw readings, a broader manual accessibility review, and cross-browser tests.
- Doctor accounts, Redis caching, and background reminders are deferred to avoid unnecessary complexity.

## Local Verification

-
- The application was successfully configured and launched
- on Windows using Node.js 24, npm and Docker Desktop.
-
- The existing PostgreSQL database configuration was
- reused to verify application startup.

## Development Approach

AI-assisted development tools were used during the initial
implementation of this project. I subsequently configured
the application and verified its startup in my local Windows
environment using Node.js, PostgreSQL and Docker.

## Local Test Results

Verified on Windows using Node.js 24.15.0,
PostgreSQL and Playwright.

| Verification            | Result                                  |
| ----------------------- | --------------------------------------- |
| Backend tests           | 21 passed (includes integration parent) |
| Frontend tests          | 7 passed                                |
| End-to-end tests        | 3 passed                                |
| Failed or skipped tests | 0                                       |
| npm audit               | 0 vulnerabilities reported              |
| Production build        | Passed                                  |
| Code formatting         | Passed                                  |
| GitHub Actions          | Passed                                  |
