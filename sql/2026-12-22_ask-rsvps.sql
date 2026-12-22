-- 2026-12-22 · "Ask for RSVPs" switch
--
-- Adds activities.ask_rsvps, read on the plan's ROOT check-in (the host's
-- own row), like the look and guests_can_invite. Starts ON, so every plan
-- already made keeps showing replies.
--   on  = the card shows the reply buttons, the count and the replies
--   off = the card shows none of them; friends can still accept or decline
--         the invite in Activity, as they could before RSVPs existed
--
-- Only the host can change it: the existing "update your own check-in"
-- rule covers that. Table updates are granted column by column here, so the
-- new column needs its own grant.
--
-- Run it in Supabase > SQL Editor. Until it runs, RSVPs stay on and the
-- switch says it needs the database update.
-- Safe to run twice. Nothing existing is changed or removed.

alter table public.activities
  add column if not exists ask_rsvps boolean not null default true;

grant update (ask_rsvps) on public.activities to authenticated;
