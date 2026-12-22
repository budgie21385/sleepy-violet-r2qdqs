-- 2026-12-22 · RSVPs for people with the app (stage 4 of the plan brief)
--
-- What it adds:
--   activity_tags.rsvp   the invited friend's reply to a plan:
--                        'going', 'maybe' or 'cant'. NULL = no reply yet.
--
-- How it sits beside what's there (nothing existing changes):
--   "I'm in"   is still the tag being ACCEPTED (status 'accepted'), which
--              puts the plan in their Coming up. rsvp = 'going'.
--   "Can't"    is still the tag being REMOVED (status 'removed').
--              rsvp = 'cant'.
--   "Maybe"    is new: the tag stays 'pending' and rsvp = 'maybe'.
--   The invited person already may update their own tag row
--   (activity_tags_update_tagged), and anyone who can see the plan can
--   already see its tags, so the count of who's going needs no new rule.
--
-- Run it in Supabase > SQL Editor. Until it runs, "I'm in" and "Can't"
-- work as before and "Maybe" says it needs the database update.
-- Safe to run twice. Nothing existing is changed or removed.

alter table public.activity_tags add column if not exists rsvp text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'activity_tags_rsvp_check'
  ) then
    alter table public.activity_tags
      add constraint activity_tags_rsvp_check
      check (rsvp is null or rsvp in ('going', 'maybe', 'cant'));
  end if;
end $$;

-- If the table uses column-level grants, this lets the existing update
-- rule set the new column.
grant update (rsvp) on public.activity_tags to authenticated;
