-- 2026-12-17 · Profile: friends see your lists by default; Saved privacy;
--              a safe way to read a friend's lists; Spots as a shared map.
--
-- Mark, Dec 17: "they should be on by default for friends" and "we don't
-- have any users, so we just switch them" (every existing list too).
--
-- What it does:
--   1. venue_lists.is_public ("friends can see") now defaults to TRUE, and
--      every existing list is switched on. Owners can still make one
--      private from the list's ⋯ menu.
--   2. profiles.saved_public: the same switch for the built-in Saved list.
--      Defaults to TRUE (friends can see).
--   3. get_profile_lists(user): what a FRIEND (or you) may see of someone's
--      lists for their profile: Saved count (if shared), Spots count, and
--      every list they let friends see. Anyone else gets NULL.
--   4. get_profile_list_venues(user, kind, list_id): the venue ids inside
--      one of those, with the same checks, so the app can open it on the map.
--   5. Shared maps learn a 'spots' kind ("Spots should also be a shareable
--      list"), and get_shared_map returns the owner's spots for it.
--
-- Run it in Supabase > SQL Editor BEFORE the profile code goes live.
-- Safe to run twice.

-- 1. Lists: visible to friends by default, existing ones switched on ------
alter table public.venue_lists alter column is_public set default true;
update public.venue_lists set is_public = true where is_public is distinct from true;

-- 2. Saved: the same switch, on by default ---------------------------------
alter table public.profiles add column if not exists saved_public boolean not null default true;
grant update (saved_public) on public.profiles to authenticated;

-- helper: is this person an accepted friend of ME (the caller)? It only
-- ever answers about the caller, so nobody can probe other people's
-- friendships with it.
create or replace function public.flanit_is_my_friend(p_other uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select auth.uid() is not null and exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester_id = auth.uid() and f.addressee_id = p_other)
        or (f.requester_id = p_other and f.addressee_id = auth.uid()))
  );
$$;
revoke all on function public.flanit_is_my_friend(uuid) from public, anon;
grant execute on function public.flanit_is_my_friend(uuid) to authenticated;

-- 3. What a friend may see of someone's lists -----------------------------
create or replace function public.get_profile_lists(p_user uuid)
returns jsonb
language sql
security definer
set search_path = ''
stable
as $$
  with who as (
    select
      auth.uid() = p_user as is_me,
      (auth.uid() = p_user or public.flanit_is_my_friend(p_user)) as allowed,
      coalesce((select pr.saved_public from public.profiles pr where pr.id = p_user), true) as saved_public
  )
  select case
    when auth.uid() is null or not (select allowed from who) then null
    else jsonb_build_object(
      'saved_public', (select saved_public from who),
      'saved', case
        when (select is_me or saved_public from who)
        then (select count(*) from public.saved_venues s where s.user_id = p_user)
        else null
      end,
      'spots', (select count(*) from public.spots sp where sp.user_id = p_user),
      'lists', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', l.id,
          'name', l.name,
          'emoji', l.emoji,
          'is_public', l.is_public,
          'count', (select count(*) from public.venue_list_items i where i.list_id = l.id)
        ) order by l.id desc)
        from public.venue_lists l
        where l.owner_id = p_user
          and (l.is_public or (select is_me from who))
      ), '[]'::jsonb)
    )
  end;
$$;
revoke all on function public.get_profile_lists(uuid) from public, anon;
grant execute on function public.get_profile_lists(uuid) to authenticated;

-- 4. The venues inside one of them (same checks) --------------------------
create or replace function public.get_profile_list_venues(
  p_user uuid,
  p_kind text,
  p_list_id bigint default null
)
returns bigint[]
language sql
security definer
set search_path = ''
stable
as $$
  select case
    when auth.uid() is null then null
    when not (auth.uid() = p_user or public.flanit_is_my_friend(p_user)) then null
    when p_kind = 'saved' then (
      case
        when auth.uid() = p_user
          or coalesce((select pr.saved_public from public.profiles pr where pr.id = p_user), true)
        then (select coalesce(array_agg(s.venue_id::bigint), '{}'::bigint[])
              from public.saved_venues s where s.user_id = p_user)
        else null
      end
    )
    when p_kind = 'list' then (
      select coalesce(array_agg(i.venue_id::bigint), '{}'::bigint[])
      from public.venue_list_items i
      join public.venue_lists l on l.id = i.list_id
      where l.id = p_list_id
        and l.owner_id = p_user
        and (l.is_public or auth.uid() = p_user)
    )
    else null
  end;
$$;
revoke all on function public.get_profile_list_venues(uuid, text, bigint) from public, anon;
grant execute on function public.get_profile_list_venues(uuid, text, bigint) to authenticated;

-- 5. Spots as a shared map ------------------------------------------------
alter table public.shared_maps drop constraint if exists shared_maps_kind_check;
alter table public.shared_maps
  add constraint shared_maps_kind_check
  check (kind in ('snapshot', 'list', 'saved', 'spots'));

alter table public.shared_maps drop constraint if exists shared_maps_shape;
alter table public.shared_maps
  add constraint shared_maps_shape check (
    (kind = 'snapshot' and list_id is null
       and cardinality(venue_ids) between 1 and 100)
    or (kind = 'list' and list_id is not null)
    or (kind = 'saved' and list_id is null)
    or (kind = 'spots' and list_id is null)
  );

-- get_shared_map: same as Dec 14, plus a 'spots' array for kind = 'spots'
-- (title, place, category, pin, directions; no photos, the link is public).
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
        ), '[]'::jsonb),
        'spots', case
          when m.kind = 'spots' and not m.revoked then coalesce((
            select jsonb_agg(jsonb_build_object(
              'id', sp.id, 'title', sp.title, 'place_name', sp.place_name,
              'category', sp.category, 'venue_id', sp.venue_id,
              'lat', sp.lat, 'lng', sp.lng,
              'directions', sp.directions, 'details', sp.details
            ) order by sp.created_at desc)
            from public.spots sp
            where sp.user_id = m.owner_id
              and sp.lat is not null
              and sp.lng is not null
          ), '[]'::jsonb)
          else '[]'::jsonb
        end
      )
      from m
    )
  end;
$$;

grant execute on function public.get_shared_map(uuid) to anon, authenticated;
