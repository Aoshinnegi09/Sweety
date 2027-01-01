# Verification

Local verification was performed using Node.js 24.24.0 and a real PostgreSQL 17.12 instance. The screenshots use fictional seed data and a running Express API, not a frontend mock.

| Check | Result |
| --- | --- |
| PostgreSQL schema migration and demo seed | Passed |
| Backend tests (`node --test`) | 20 passed, 0 failed, 0 skipped (including the integration suite's parent test) |
| React Testing Library form tests | 4 passed, 0 failed |
| Production React build | Passed |
| Desktop Chromium smoke flow (1440px) | Passed |
| Mobile Chromium smoke flow (390px) | Passed; no horizontal overflow in overview/reports |
| npm dependency audit (including dev dependencies) | 0 vulnerabilities reported at verification time |

## Requirement coverage

- Registration/login/logout; bcrypt hash verification; invalid credentials; private routes.
- Add, view, update, delete; user ownership in SQL; cross-user attempts return 404.
- Missing value, decimal, bounds (40 and 600 inclusive), invalid or future dates, invalid slots.
- Duplicate slot and full-day conflict; concurrent insert returns one success and one conflict.
- Daily reading order; inclusive daily/month-to-date/previous-month ranges; January and leap-year boundaries; one-decimal average; empty reports.
- API pagination: stable ordering, count and invalid page values.
- Frontend required/invalid/duplicate errors; corrected form submission; editing/canceling.
- Browser workflow: login, selected-date report navigation, create/edit/delete, empty states, mobile navigation, logout, new account registration.

## Scope and limitations

The database integration tests used native PostgreSQL, not a Docker container. The Compose configuration is supplied for easy setup but Docker itself was not available in the verification environment. The GitHub workflow is included; its hosted run must be checked after the repository is pushed. These tests are useful assignment checks, not a medical-data compliance or security certification.
