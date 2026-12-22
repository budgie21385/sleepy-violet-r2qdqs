-- 2026-12-22 · Plan invites (stage 3 of the plan brief)
--
-- What it adds:
--   1. activity_invites   one row per plan that has an invite. Lives on the
--                         plan's ROOT check-in, like the look and the other
--                         card settings. Holds the finished 4:5 picture that
--                         is shown as the card's cover.
--                         kind       'upload' = the host's own finished
--                                    invite. Later (stage 6) a look's key,
--                                    for app-drawn invites.
--                         image_path the picture in the private
--                                    checkin-photos storage.
--                         bg_path, fit   NOT used yet. Stage 6: the host's
--                                    photo behind an app-drawn invite and
--                                    how they placed it.
--   2. Who can do what    Anyone who can already see the card can see its
--                         invite (the same can_see_activity rule the photos
--                         use). Only the plan's owner can add, change or
--                         remove it.
--   3. Storage read rule  Lets those same people open the invite picture.
--                         Uploading already works: the existing rule lets
--                         you write inside your own folder.
--
-- Run it in Supabase > SQL Editor BEFORE the code that uses it goes live.
-- Safe to run twice. Nothing existing is changed or removed.

-- 1. The table -------------------------------------------------------------
create table if not exists public.activity_invites (
  activity_id bigint primary key
    references public.activities(id) on delete cascade,
  kind        text not null default 'upload',
  image_path  text,
  bg_path     text,
  fit         jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'activity_invites_kind_len'
  ) then
    alter table public.activity_invites
      add constraint activity_invites_kind_len
      check (char_length(kind) between 1 and 40);
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'activity_invites_paths_len'
  ) then
    alter table public.activity_invites
      add constraint activity_invites_paths_len
      check (
        (image_path is null or char_length(image_path) <= 300)
        and (bg_path is null or char_length(bg_path) <= 300)
      );
  end if;
end $$;

-- 2. Who can do what -------------------------------------------------------
alter table public.activity_invites enable row level security;

drop policy if exists activity_invites_select_visible on public.activity_invites;
create policy activity_invites_select_visible on public.activity_invites
  for select to authenticated
  using (public.can_see_activity(activity_id));

drop policy if exists activity_invites_insert_owner on public.activity_invites;
create policy activity_invites_insert_owner on public.activity_invites
  for insert to authenticated
  with check (
    exists (
      select 1 from public.activities a
      where a.id = activity_id and a.user_id = auth.uid()
    )
  );

drop policy if exists activity_invites_update_owner on public.activity_invites;
create policy activity_invites_update_owner on public.activity_invites
  for update to authenticated
  using (
    exists (
      select 1 from public.activities a
      where a.id = activity_id and a.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.activities a
      where a.id = activity_id and a.user_id = auth.uid()
    )
  );

drop policy if exists activity_invites_delete_owner on public.activity_invites;
create policy activity_invites_delete_owner on public.activity_invites
  for delete to authenticated
  using (
    exists (
      select 1 from public.activities a
      where a.id = activity_id and a.user_id = auth.uid()
    )
  );

grant select, insert, update, delete on public.activity_invites to authenticated;

-- 3. Storage: who can open the invite picture --------------------------------
-- Added beside the photos' own read rule (checkin_photos_select_visible);
-- that rule is not touched. Signed links are only made for someone this
-- rule lets through.
drop policy if exists "checkin_invites_select_visible" on storage.objects;
create policy "checkin_invites_select_visible"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'checkin-photos'
    and exists (
      select 1 from public.activity_invites ai
      where (ai.image_path = name or ai.bg_path = name)
        and public.can_see_activity(ai.activity_id)
    )
  );
