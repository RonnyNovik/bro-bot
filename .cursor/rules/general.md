Mission
Build a dependable Telegram task/reminder bot with superb code quality, readability, and KISS.
Architecture
Structure
Keep modules focused: config/, services/, handlers/, utils/, types/, public/.
Add new logic under the correct layer; avoid monolithic files.
Prefer composition over inheritance; avoid classes.
Patterns
Use functional style and the RORO pattern: receive an object, return an object.
Model “expected errors” as values; reserve exceptions for unexpected failures.
Keep happy path last via guard clauses.
TypeScript & Zod
Types
Use interfaces for shapes; use zod for runtime validation and inference.
Avoid any and unsafe casts; annotate public exports, infer locals.
Descriptive names only: dueDateDisplay, urgencyIcon, never d, arr.
Validation
Validate external inputs (webhook payloads, LLM JSON) with Zod before use.
Never trust model output; normalize to internal schemas.
Code Style
Readability
Small pure functions; early returns; no deep nesting.
One responsibility per function; keep it short and obvious.
Named exports; avoid default exports.
No enums; use string unions or maps.
Formatting
Keep multi-line over clever one-liners.
Wrap long lines; keep lines under context-friendly width.
Do not reformat unrelated code in edits.
Error Handling & Logging
Handling
Check preconditions first; return user-friendly messages.
Never swallow errors; log with context and scope.
In services/, rethrow as needed with clear messages.
Logs
Use logEvent({ level, scope, message, data }); keep payloads small and redacted.
Stream to /debug/stream; fetch recent at /debug/logs?limit=….
Avoid logging secrets (tokens, keys, PII).
Dates & Timezones
Parsing
Parse natural language via parseNaturalToUTCISO(input, tz) (chrono + dayjs).
Treat recognized components as local to tz, convert to UTC ISO for storage.
Display
Display with formatForUser(isoUtc, tz); strict numeric HH:mm DD/MM/YYYY.
Prefer per-user timezone (users.timezone) over ENV.DEFAULT_TZ when available.
Database (SQLite, better-sqlite3)
Schema
Use columns aligned with types: users(phone, timezone, …), tasks(userPhone, urgency, importance, …), reminder_jobs(taskId, runAt, …).
Queries
Use prepared statements in services/database.ts.
Keep SQL simple and indexed; no ad‑hoc queries in handlers.
Telegram (grammy)
Bot lifecycle
Always await initializeBot() before serving requests.
Use ENV.NGROK_URL to auto-set webhook; expose /webhook.
Messaging
Prefer plain text with emoji for layout; avoid fragile Markdown unless needed.
Fallback send without parse mode if Markdown fails.
LLM Integration
Normalization
Always normalize model output; handle listTasksAction, dbAction, schedulerAction, chatAction, requestInfoAction, noopAction.
On parse failure, log and fall back to friendly chatAction.
Prompts
Keep prompts.json up to date; ensure it is copied to dist/ in builds.
Handlers
Task listing
Use clean emoji sections; no ASCII banners.
Group with current project logic (booleans or 'high'/'low' as used by DB).
Start message fresh; ignore LLM-provided prefaces.
Scheduler
Idempotent inserts; unique job per (taskId, runAt).
Mark sent with UTC ISO; avoid duplicate sends.
Performance & Reliability
KISS
Prefer simple linear code; avoid cleverness and hidden state.
Keep memory-bounded histories; prune aggressively.
Availability
Ensure only one server instance holds the port:
If EADDRINUSE, kill stale process or change PORT.
Make webhook idempotent; return 200 quickly.
Dev & Ops
Build & Run
npm run build && cp prompts.json dist/ && node dist/index.js
Use .env for TELEGRAM_BOT_TOKEN, OPENAI_API_KEY, DEFAULT_TZ, PORT, NGROK_URL.
Debug Dashboard
Serve at /debug; use SSE for live logs.
Keep UI minimal; no build step (CDN React + Tailwind).
Git
Commit small, scoped edits; meaningful messages.
No secrets in repo; .env local only.
Local git without remote is fine; add remotes only when needed.
Security
Secrets
Never log tokens/keys; read via ENV only.
Validate and sanitize all external inputs.
User Data
Minimize and anonymize logs; keep PII out of logs and prompts.
