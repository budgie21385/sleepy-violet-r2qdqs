-- 2026-12-21 · Night looks: allow the Contact sheet look
--
-- What it does:
--   activities.look may now be 'sheet' (Contact sheet) as well as
--   'darkroom' and 'magazine' (NULL = Plain, as before). Nothing else
--   changes: no new columns, no data touched.
--
-- Run it in Supabase > SQL Editor BEFORE the Contact sheet code goes live.
-- Safe to run twice. Until it runs, picking Contact sheet in the app just
-- says "Looks need the database update first" and the night stays as it was.

alter table public.activities
  drop constraint if exists activities_look_check;

alter table public.activities
  add constraint activities_look_check
  check (look is null or look in ('darkroom', 'magazine', 'sheet'));
