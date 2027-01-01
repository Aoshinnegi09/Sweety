# Sweety

A personal glucose diary for recording up to four blood glucose readings per day, with daily and monthly summaries. Built with React, Express and PostgreSQL.

The app records values; it does **not** interpret them, diagnose illness, or offer treatment advice. The demo data is fictional.

## Features

- Register, log in and log out; passwords are hashed with bcrypt (via `bcryptjs`).
- Private readings: each user can add, view, edit and delete only their own records.
- Four time slots: Morning (fasting), After breakfast, After lunch and After dinner.
- Clear validation for missing values, integers outside 40–600 mg/dl, duplicate slots, a full day and future dates.
- Daily report with all readings in meal order; month-to-date report; whole previous-month report. Each shows highest, lowest, average (one decimal in the UI) and count.
- Responsive interface with a date selector, empty states, loading states, confirmation before deletion and error messages.

**Bonuses included:** API pagination, daily-average trend chart, Docker Compose for PostgreSQL, React Testing Library tests, GitHub Actions workflow.

## Screenshots

![Sweety overview showing a day's readings and month-to-date trend](docs/screenshots/overview.png)

More screenshots: [Login](docs/screenshots/login.png) · [Add reading](docs/screenshots/add-reading.png) · [Edit reading](docs/screenshots/edit-reading.png) · [Reports](docs/screenshots/reports.png) · [Previous month](docs/screenshots/previous-month.png) · [Mobile](docs/screenshots/mobile.png).

See [publishing instructions](docs/PUBLISH.md) for pushing the existing history to GitHub. See [the demo walkthrough](docs/DEMO.md) for a short screen-recording plan and [verification notes](docs/VERIFICATION.md) for the checks performed.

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

Paste that output into `JWT_SECRET` in `.env` (do not commit it). The remaining sample values work with the supplied Compose file.

### 1. Database

**Docker (recommended):**

```bash
docker compose up -d db
docker compose ps
```

Wait for `db` to be healthy. The first startup creates both `sweety` and `sweety_test`. If port 5432 is already in use, stop the other PostgreSQL instance or change the Compose host port and the two database URLs in `.env`.

**Without Docker:** create a database user and the two databases as a PostgreSQL administrator. Example with `psql`:

```sql
CREATE ROLE sweety LOGIN PASSWORD 'sweety_local';
CREATE DATABASE sweety OWNER sweety;
CREATE DATABASE sweety_test OWNER sweety;
```

Use your chosen local password in both database URLs. If you change `POSTGRES_PASSWORD` after creating the Docker volume, PostgreSQL will retain its existing password; change it inside PostgreSQL or create a fresh development volume (which deletes its data).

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

### 2. Run the server and client

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The API is at http://localhost:4000/api and Vite proxies frontend API requests, so the browser uses the same origin.

Alternatively, run `npm run dev:server` and `npm run dev:client` in separate terminals.

### 3. Production build (local)

```bash
npm run build
npm start
```

Open [http://localhost:4000](http://localhost:4000). Express serves the built frontend and the API from one origin. For an HTTPS deployment, set `COOKIE_SECURE=true` and use a fresh secret and database. Do not seed demo credentials in a public deployment.

### 4. Run tests

```bash
npm test
```

The integration suite uses a real PostgreSQL database via `TEST_DATABASE_URL`; it creates a temporary schema and removes it after testing. If that variable is missing, the integration suite is explicitly skipped; the unit tests and React form tests still run. Keep the test database separate from real patient data.

```bash
npm run test:server
npm run test:client
```

GitHub Actions is configured to provision PostgreSQL 17, run the tests and build the React app on pushes and pull requests.

## How the reports work

All dates are calendar dates in `APP_TIMEZONE` (default Asia/Kolkata), not UTC timestamps. The date picker and API agree on what counts as today. A selected date of **15 October 2026** produces:

| Report                   | Inclusive range     |
| ------------------------ | ------------------- |
| Daily                    | 15 Oct 2026         |
| Month-to-date            | 1 Oct – 15 Oct 2026 |
| Monthly (previous month) | 1 Sep – 30 Sep 2026 |

The previous month is calculated from the first day of the selected month, including leap years and year boundaries. The API calculates summary values over every stored reading in the range, not over averages of individual days. A range with zero readings returns count 0 and null statistics; the UI shows dashes and an empty state. The optional chart shows **daily averages**, with gaps for missing days rather than treating them as zero.

## API

All API routes are prefixed with `/api`. JSON request bodies use `Content-Type: application/json`. Login and signup set an HttpOnly session cookie (7-day expiry); the browser includes it automatically.

| Method | Endpoint                                  | Purpose                                     |
| ------ | ----------------------------------------- | ------------------------------------------- |
| GET    | /health                                   | Database connectivity                       |
| POST   | /auth/register                            | Register with name, email, password         |
| POST   | /auth/login                               | Log in with email, password                 |
| POST   | /auth/logout                              | Clear session cookie; send `{}`             |
| GET    | /auth/me                                  | Current account and server calendar date    |
| GET    | /readings?date=2026-10-15&page=1&limit=20 | Private readings, optional date filter      |
| POST   | /readings                                 | Add reading                                 |
| PUT    | /readings/:id                             | Replace date, slot and value of own reading |
| DELETE | /readings/:id                             | Delete own reading                          |
| GET    | /reports?date=2026-10-15                  | All three reports                           |

Reading request example:

```json
{ "date": "2026-10-15", "slot": "lunch", "value": 135 }
```

Slot keys: `morning`, `breakfast`, `lunch`, `dinner`. API errors include a machine-readable code and a user-facing message; validation errors may include the affected field.

```json
{
  "error": {
    "code": "DUPLICATE_SLOT",
    "message": "You already have an After lunch reading for this date.",
    "field": "slot"
  }
}
```

Typical status codes: 201 for creation, 200 for reads/updates, 204 for deletion/logout, 400 for invalid input, 401 for unauthenticated, 404 for missing or other-user records, 409 for conflicts, 429 for rate-limited auth requests.

The readings endpoint defaults to 20 records, permits up to 100 per page, and returns `readings`, `page`, `limit`, and `total`.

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
├── docs/screenshots/
├── .github/workflows/ci.yml
├── .env.example
├── compose.yaml
└── package.json
```

### Data model

```text
users (1) ──────< readings (many)
  id PK             id PK
  name              user_id FK → users.id
  email UNIQUE      reading_date DATE
  password_hash     slot
                    value INTEGER CHECK (40–600)
                    UNIQUE (user_id, reading_date, slot)
```

The database constrains the allowed slots to exactly the four specified keys, and the unique constraint prevents duplicates. Together, these guarantee at most four readings per user per day, even if two requests arrive simultaneously. A fifth attempt on a full date gets the daily-limit message; a repeat on a partially filled date gets the duplicate-slot message. Updating an existing reading to its own slot is allowed.

All reading queries are parameterized and scoped using the user ID from a verified session, never a user-supplied ID. Email is case-normalized and uniquely constrained. Passwords use bcrypt cost 12; passwords longer than bcrypt's 72-byte input limit are rejected. Cookies are HttpOnly and SameSite=Lax, and auth endpoints are rate-limited. The API does not return password hashes.

## Notes

### Assumptions

- This is an educational single-patient diary, not a medical device or production electronic health record. There are no medical classifications, alerts or treatment suggestions.
- A time slot is a meal-relative label, not a timestamp. The user chooses a date and one of the four slots; actual clock times are not required.
- All users use one configured application time zone. The selected date must be valid and nonfuture, with supported years from 0002 onward.
- Registration signs the user in immediately. The app keeps one session in a signed cookie; logout clears it in that browser. Tokens are not stored in a database.
- Deleting a reading permanently removes it. There is no audit history because the brief does not request one.
- The current React UI focuses on one day at a time; pagination is available at the API level.
- Docker Compose runs PostgreSQL only. The Node/React processes run locally using npm scripts.

### With more time

- Add user-specific time zones, email verification, password reset and revocable server-side sessions.
- Add HTTPS deployment configuration, structured audit logs, security review and regulated-data privacy controls before collecting any real patient data.
- Add a paginated history screen, exportable reports, stronger accessibility checks and automated browser tests.
- Doctor accounts, Redis caching, and background reminders are deferred to avoid unnecessary complexity.
