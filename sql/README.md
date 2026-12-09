# Database changes (run by hand)

Nothing in this folder runs by itself. Mark runs each file once, by hand, in
Supabase's SQL Editor (Supabase dashboard → SQL Editor → New query → paste →
Run).

Rules for every file here:
- Name it `YYYY-MM-DD_what-it-does.sql` (for example
  `2026-12-09_add-night-ratings.sql`).
- It must be safe to run twice: use `create table if not exists`,
  `create or replace function`, `drop policy if exists` before
  `create policy`, and so on.
- Never edit a file after Mark has run it. To change something, add a new
  file.
- Never put a real secret in a file (this repo is public). Use a placeholder
  like `<CRON_SECRET from Vercel>` and tell Mark where to get the value.
- Say at the top of the file what it does and whether code depends on it
  (if so, it runs BEFORE that code is pushed).

Older SQL from before Dec 2026 lives in Mark's desktop notes folder.
