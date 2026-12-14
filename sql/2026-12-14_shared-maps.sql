-- SHARED MAPS (Dec 14, 2026 · Mark).
--
-- What it does: lets a member share a set of places as a link anyone can
-- open, flanit.co/m/<token>. Members land on their own map with the places
-- as a lens; people not on Flanit get a guest map. Three kinds:
--   snapshot  exactly the places shared at that moment (venue_ids frozen)
--   list      one of the sharer's custom lists, LIVE (follows its items)
--   saved     the sharer's Saved list, LIVE (follows saved_venues)
--
-- Code depends on this: run it BEFORE the Share map code goes live.
-- Safe to run twice. Never edit after running: fix forward with a new file.
-- No secrets in here.

-- 1) The table ---------------------------------------------------------------
create table if not exists public.shared_maps (
  id          bigint generated always as identity primary key,
  token       uuid not null unique default gen_random_uuid(),
  owner_id    uuid not null default auth.uid()
              references auth.users(id) on delete cascade,
  kind        text not null check (kind in ('snapshot', 'list', 'saved')),
  list_id     bigint references public.venue_lists(id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 80),
  emoji       text not null default '📍',
  venue_ids   bigint[] not null default '{}',
  revoked     boolean not null default false,
  created_at  timestamptz not null default now(),
  constraint shared_maps_shape check (
    (kind = 'snapshot' and list_id is null
       and cardinality(venue_ids) between 1 and 100)
    or (kind = 'list' and list_id is not null)
    or (kind = 'saved' and list_id is null)
  )
);

create index if not exists shared_maps_owner_idx
  on public.shared_maps (owner_id, created_at desc);

-- 2) Access rules ------------------------------------------------------------
-- Owners see, create and switch off their own shares. Nobody reads the table
-- directly otherwise: the link goes through get_shared_map below.
alter table public.shared_maps enable row level security;

drop policy if exists shared_maps_select_own on public.shared_maps;
create policy shared_maps_select_own on public.shared_maps
  for select to authenticated
  using (owner_id = auth.uid());

drop policy if exists shared_maps_insert_own on public.shared_maps;
create policy shared_maps_insert_own on public.shared_maps
  for insert to authenticated
  with check (
    owner_id = auth.uid()
    -- guests (anonymous sessions) can't share maps
    and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    -- a live list share needs a list you own or are a member of
    and (
      kind <> 'list'
      or exists (
        select 1 from public.venue_lists l
        where l.id = list_id
          and (l.owner_id = auth.uid()
               or public.is_list_member(l.id, auth.uid()))
      )
    )
  );

drop policy if exists shared_maps_update_own on public.shared_maps;
create policy shared_maps_update_own on public.shared_maps
  for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- 3) Opening a link ----------------------------------------------------------
-- Anyone with the token can open it, signed in or not (same model as
-- session links: the 122-bit token is the gate). Returns null for an unknown
-- token; for a switched-off share, revoked = true and no places.
-- Places: only real, mappable places. Personal places (source 'personal',
-- e.g. "My house") are never included, whatever the list holds.
-- A live list shows the list's CURRENT name and emoji.
drop function if exists public.get_shared_map(uuid);
create or replace function public.get_shared_map(p_token uuid)
returns jsonb
language sql
security definer
set search_path = ''
stable
as $$
  with m as (
    select
      sm.kind,
      sm.owner_id,
      sm.revoked,
      sm.venue_ids,
      sm.list_id,
      coalesce(l.name, sm.title) as title,
      coalesce(l.emoji, sm.emoji) as emoji,
      coalesce(nullif(trim(p.display_name), ''), 'A friend') as owner_name
    from public.shared_maps sm
    left join public.venue_lists l on l.id = sm.list_id
    left join public.profiles p on p.id = sm.owner_id
    where sm.token = p_token
  ),
  ids as (
    select unnest(m.venue_ids) as venue_id
    from m where m.kind = 'snapshot' and not m.revoked
    union
    select i.venue_id
    from public.venue_list_items i
    join m on m.kind = 'list' and i.list_id = m.list_id and not m.revoked
    union
    select s.venue_id
    from public.saved_venues s
    join m on m.kind = 'saved' and s.user_id = m.owner_id and not m.revoked
  )
  select case
    when not exists (select 1 from m) then null
    else (
      select jsonb_build_object(
        'title', m.title,
        'emoji', m.emoji,
        'kind', m.kind,
        'owner_id', m.owner_id,
        'owner_name', m.owner_name,
        'revoked', m.revoked,
        'venues', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', v.id, 'name', v.name, 'address', v.address,
            'suburb', v.suburb, 'latitude', v.latitude,
            'longitude', v.longitude, 'type', v.type, 'cuisine', v.cuisine,
            'cuisine_bucket', v.cuisine_bucket,
            'google_types', v.google_types, 'rating', v.rating,
            'review_count', v.review_count, 'price_level', v.price_level,
            'primary_image', v.primary_image, 'verified', v.verified,
            'created_by', v.created_by, 'google_place_id', v.google_place_id,
            'monday_hours', v.monday_hours, 'tuesday_hours', v.tuesday_hours,
            'wednesday_hours', v.wednesday_hours,
            'thursday_hours', v.thursday_hours,
            'friday_hours', v.friday_hours,
            'saturday_hours', v.saturday_hours,
            'sunday_hours', v.sunday_hours,
            'serves_breakfast', v.serves_breakfast,
            'serves_brunch', v.serves_brunch,
            'serves_coffee', v.serves_coffee,
            'serves_cocktails', v.serves_cocktails,
            'serves_dessert', v.serves_dessert,
            'serves_wine', v.serves_wine,
            'serves_vegetarian_food', v.serves_vegetarian_food,
            'outdoor_seating', v.outdoor_seating,
            'live_music', v.live_music, 'allows_dogs', v.allows_dogs,
            'good_for_groups', v.good_for_groups,
            'reservable', v.reservable, 'takeout', v.takeout,
            'delivery', v.delivery
          ) order by v.name)
          from public.venues v
          where v.id in (select venue_id from ids)
            and coalesce(v.source, '') <> 'personal'
            and v.latitude is not null
            and v.longitude is not null
        ), '[]'::jsonb)
      )
      from m
    )
  end;
$$;

grant execute on function public.get_shared_map(uuid) to anon, authenticated;

comment on function public.get_shared_map(uuid) is
  'Shared map link (flanit.co/m/<token>): title, emoji, kind, sharer name, '
  'revoked flag and the mappable non-personal places (light columns). '
  'Live for list/saved kinds. Anon-callable; the token is the gate.';
