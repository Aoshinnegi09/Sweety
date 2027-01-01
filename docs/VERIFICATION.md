# Verification

Local verification used Node.js 24.24.0 and native PostgreSQL 17.12. Screenshots use fictional demo or browser-test readings from a real running API.

| Check | Result |
| --- | --- |
| PostgreSQL schema migration and demo seed | Passed |
| Backend tests (Node test runner) | 21 passed, 0 failed, 0 skipped (including integration parent test) |
| Frontend unit/form tests (Vitest) | 7 passed, 0 failed |
| Production React build | Passed |
| Playwright end-to-end suite | 3 passed, 0 failed |
| Axe WCAG 2.0/2.1 A and AA scans (6 selected states) | 0 violations detected |
| npm dependency audit (including dev dependencies) | 0 vulnerabilities reported at verification time |

## Requirement coverage

- Registration, login, logout, bcrypt hash verification, invalid credentials, private routes and cross-account isolation.
- Create, view, edit and delete; all required validation and the database constraints.
- Concurrent duplicate inserts produce one success and one conflict.
- Inclusive date ranges, ordered daily slots, one-decimal averages, leap years, January boundaries and empty reports.
- History API: inclusive combined date-range and slot filters, stable ordering, page totals, invalid filters, ownership and pagination.
- Frontend: reading form validation and correction, CSV output without account identifiers, month navigation and boundaries.
- Browser scenarios: signup and login, create/edit/delete, invalid and duplicate values, report calculations, CSV downloaded content, privacy, history page filtering and navigation, responsive mobile layout and selected axe-core WCAG A/AA scans.

## Scope and limitations

Tests use real PostgreSQL and Chromium, including a disposable schema for end-to-end tests. The optional full-stack Docker configuration is supplied and structurally checked, but Docker itself is not available in the verification environment, so container build and startup still need to be tested on a Docker-enabled computer. The GitHub Actions workflow is configured; its hosted results can only be verified after the public repository is pushed. Automated accessibility tests cover selected UI states, not a complete manual accessibility audit. These are educational assignment checks, not a medical-data compliance or security certification.
