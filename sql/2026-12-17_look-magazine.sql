-- 2026-12-17 · Night looks: allow the Magazine look
--
-- What it does:
--   activities.look may now be 'magazine' as well as 'darkroom'
--   (NULL = Plain, as before). Nothing else changes: no new columns, no
--   data touched. The line under the headline and photo captions already
--   exist (sql/2026-12-16_night-looks.sql).
--
-- Run it in Supabase > SQL Editor BEFORE the Magazine code goes live.
-- Safe to run twice. Until it runs, picking Magazine in the app just says
-- "Looks need the database update first" and the night stays as it was.

alter table public.activities
  drop constraint if exists activities_look_check;

alter table public.activities
  add constraint activities_look_check
  check (look is null or look in ('darkroom', 'magazine'));
