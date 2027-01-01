# Demo walkthrough (about 2–3 minutes)

Before recording, run the migration and seed commands and start the app. Use the seeded demo account, or create your own account using fictional information. Never show real patient readings or credentials.

1. **0:00–0:25 — Authentication.** Open the login page. Show login and signup. Explain that passwords are hashed and readings are scoped to the authenticated account.
2. **0:25–0:55 — Overview.** Select a day in the previous month with seeded readings. Show the four meal slots and the day's highest, lowest, average and count.
3. **0:55–1:30 — CRUD and validation.** Select an empty past date. Add a reading; try an empty value and then a decimal to show the validation. Save an integer, edit it, and confirm the updated report. Delete it.
4. **1:30–2:00 — Report ranges.** Open Reports and switch between Daily, Month-to-date and Previous month. Explain that the previous-month range is relative to the selected date (not a rolling 30 days).
5. **2:00–2:25 — Data integrity and tests.** Explain the unique database constraint on user, date and slot. Mention the real PostgreSQL integration tests and form tests.
6. **2:25–2:45 — Responsive UI and notes.** Show the mobile layout and explain one limitation (single configured time zone) and one improvement (password reset or revocable sessions).

## What to be ready to explain

- **Why PostgreSQL?** The app has two related tables. SQL makes date-range queries and unique constraints simple.
- **Why also validate in the backend?** A client can bypass UI validation. The backend checks the request before saving it; the database protects consistency under concurrent writes.
- **Why store dates separately from slots?** The assignment asks for meal-based labels and calendar dates, not exact clock times. A PostgreSQL DATE avoids accidental UTC date shifts.
- **How do you prevent access to another user's reading?** Authentication verifies the session cookie and loads its user. Every data operation includes that user ID in the SQL WHERE clause; another account's ID returns 404.
- **How is the average calculated?** Sum the actual readings in the selected range, divide by the count, and round once to one decimal. An empty range gives null statistics.
- **Why no Redis or BullMQ?** The ranges contain at most about two months of readings, so the database query is small; extra infrastructure would complicate this assignment.

For the enhanced version, show History (date/slot filters and pagination) and use Export CSV on the Reports page. Demonstrate that the selected report range controls the exported rows.
