-- 2026-12-16 · Night looks (Darkroom) + photo captions
--
-- What it adds:
--   1. activities.look      the night's look. NULL = Plain (today's card).
--                           'darkroom' = the Darkroom look. Lives on the
--                           night's ROOT check-in, like show_map and
--                           guests_can_invite. Host sets it from the cog.
--   2. activities.tagline   the "line under it" (optional, max 120). Empty
--                           means the card falls back to the first comment,
--                           as the album cover line does today.
--   3. activity_photos.caption   host-written caption per photo (max 60).
--   4. set_photo_caption()  the only way to write a caption: checks the
--                           caller is the HOST (owner of the night's root),
--                           whoever uploaded the photo.
--
-- Run it in Supabase > SQL Editor BEFORE the code that uses it goes live.
-- Safe to run twice. Nothing existing is changed or removed.

-- 1 + 2. The look and the line under the headline -------------------------
alter table public.activities add column if not exists look text;
alter table public.activities add column if not exists tagline text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'activities_look_check'
  ) then
    alter table public.activities
      add constraint activities_look_check
      check (look is null or look in ('darkroom'));
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'activities_tagline_len'
  ) then
    alter table public.activities
      add constraint activities_tagline_len
      check (tagline is null or char_length(tagline) <= 120);
  end if;
end $$;

-- The host already updates their own night's row from the cog (show_map,
-- guests_can_invite) under the existing RLS policies. If the table uses
-- column-level grants, this lets the same update set the two new columns.
grant update (look, tagline) on public.activities to authenticated;

-- 3. Photo captions -------------------------------------------------------
alter table public.activity_photos add column if not exists caption text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'activity_photos_caption_len'
  ) then
    alter table public.activity_photos
      add constraint activity_photos_caption_len
      check (caption is null or char_length(caption) <= 60);
  end if;
end $$;

-- 4. Host-only caption writer ---------------------------------------------
-- Walks the photo's check-in up the joined_from chain to the night's root
-- (same 4-hop walk the card does), and only lets that root's owner write.
-- Empty text clears the caption. Returns the saved caption (or NULL).
create or replace function public.set_photo_caption(
  p_photo_id public.activity_photos.id%type,
  p_caption text
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_root   public.activities.id%type;
  v_parent public.activities.id%type;
  v_owner  uuid;
  v_text   text := nullif(btrim(coalesce(p_caption, '')), '');
  v_hop    int := 0;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;

  select activity_id into v_root
  from public.activity_photos
  where id = p_photo_id;
  if v_root is null then
    raise exception 'photo not found';
  end if;

  loop
    v_parent := null;
    select joined_from into v_parent
    from public.activities
    where id = v_root;
    exit when v_parent is null or v_hop >= 4;
    v_root := v_parent;
    v_hop := v_hop + 1;
  end loop;

  select user_id into v_owner
  from public.activities
  where id = v_root;
  if v_owner is distinct from auth.uid() then
    raise exception 'only the host can caption photos';
  end if;

  if v_text is not null then
    v_text := left(v_text, 60);
  end if;

  update public.activity_photos
  set caption = v_text
  where id = p_photo_id;

  return v_text;
end;
$$;

revoke all on function public.set_photo_caption from public, anon;
grant execute on function public.set_photo_caption to authenticated;
