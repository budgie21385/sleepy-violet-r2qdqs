-- 2026-12-23 · Replies from people without the app (stage 5 of the plan brief)
--
-- ONE link per plan (flanit.co/c/<token>, the photo link that already
-- exists): before the plan it is the invite, from the start it is the photo
-- page.
--
-- What it adds:
--   1. checkin_collect_links.collect_photos   does this link take photos?
--      True for every link that exists today (nothing changes for them).
--      False for a plan that only asks for RSVPs.
--   2. plan_link_replies   a reply from someone who opened the link: the
--      name they typed and going / maybe / cant. Lives on the plan's ROOT.
--      Seen by whoever can see the plan. Written only through the function
--      below. The host can remove one.
--   3. get_plan_invite(token)    what the invite page shows. Works signed
--      out: the token is the key. First names only, and NEVER the street
--      address of a home (only its suburb).
--   4. reply_via_plan_link(token, reply, name)   saves or changes a reply.
--   5. A guard so a replies-only link can't be used to add photos.
--
-- Run it in Supabase > SQL Editor. Until it runs, every link works exactly
-- as it does today. Safe to run twice. Nothing existing is removed.

-- 1. Does the link take photos? --------------------------------------------
alter table public.checkin_collect_links
  add column if not exists collect_photos boolean not null default true;

-- 2. The replies -------------------------------------------------------------
create table if not exists public.plan_link_replies (
  activity_id bigint not null references public.activities(id) on delete cascade,
  user_id     uuid   not null references auth.users(id) on delete cascade,
  name        text   not null check (char_length(name) between 1 and 40),
  reply       text   not null check (reply in ('going', 'maybe', 'cant')),
  is_member   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (activity_id, user_id)
);

alter table public.plan_link_replies enable row level security;
revoke all on public.plan_link_replies from anon, authenticated;
grant select, delete on public.plan_link_replies to authenticated;

drop policy if exists plan_link_replies_select on public.plan_link_replies;
create policy plan_link_replies_select on public.plan_link_replies
  for select to authenticated
  using (user_id = auth.uid() or public.can_see_activity(activity_id));

drop policy if exists plan_link_replies_delete_host on public.plan_link_replies;
create policy plan_link_replies_delete_host on public.plan_link_replies
  for delete to authenticated
  using (
    exists (
      select 1 from public.activities a
      where a.id = activity_id and a.user_id = auth.uid()
    )
  );

-- 3. What the invite page shows ------------------------------------------------
create or replace function public.get_plan_invite(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_link_activity bigint;
  v_collect boolean;
  v_root bigint;
  a record;
  v_people jsonb;
  v_mine jsonb;
  v_on_card boolean;
begin
  select l.activity_id, l.collect_photos into v_link_activity, v_collect
  from checkin_collect_links l
  where l.token = p_token and not l.revoked;
  if v_link_activity is null then
    return null;
  end if;
  v_root := coalesce(night_root(v_link_activity), v_link_activity);

  select act.id, act.user_id, act.label, act.created_at, act.ask_rsvps,
         act.venue_id,
         coalesce(nullif(trim(p.display_name), ''), 'A friend') as host_name,
         p.avatar_url as host_avatar,
         v.name as venue_name, v.suburb,
         case when v.source = 'personal' then null else v.address end as address
    into a
  from activities act
  left join profiles p on p.id = act.user_id
  left join venues v on v.id = act.venue_id
  where act.id = v_root;
  if a.id is null then
    return null;
  end if;

  -- Everyone's answer, one each: tags on the plan (the stronger answer
  -- wins), then link replies from people who aren't tagged. Mirror tags and
  -- unanswered join requests are left out, as on the card.
  with recursive tree as (
    select id from activities where id = v_root
    union
    select c.id from activities c join tree t on c.joined_from = t.id
  ),
  tagged as (
    select t.tagged_user_id as uid,
           max(case when t.status = 'accepted' then 3
                    when t.status = 'pending' and t.rsvp = 'maybe' then 2
                    when t.status = 'removed' then 1
                    else 0 end) as rank
    from activity_tags t
    where t.activity_id in (select id from tree)
      and not t.reciprocal
      and t.tagged_user_id <> a.user_id
      and not (t.status = 'pending'
               and t.requested_by is not distinct from t.tagged_user_id)
    group by t.tagged_user_id
  ),
  answers as (
    select a.user_id as uid, a.host_name as name, a.host_avatar as avatar,
           'going' as reply, true as host, 0 as ord, null::timestamptz as at
    union all
    select g.uid,
           coalesce(nullif(trim(p.display_name), ''), 'Someone'),
           p.avatar_url,
           case g.rank when 3 then 'going' when 2 then 'maybe' else 'cant' end,
           false, 1, null
    from tagged g left join profiles p on p.id = g.uid
    where g.rank > 0
    union all
    select r.user_id, r.name,
           case when r.is_member then p.avatar_url end,
           r.reply, false, 2, r.created_at
    from plan_link_replies r left join profiles p on p.id = r.user_id
    where r.activity_id = v_root
      and r.user_id <> a.user_id
      and not exists (select 1 from tagged g where g.uid = r.user_id)
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'name', split_part(trim(name), ' ', 1),
           'avatar', avatar,
           'reply', reply,
           'host', host,
           'you', uid is not distinct from auth.uid()
         ) order by ord, at, name), '[]'::jsonb)
    into v_people
  from answers;

  select jsonb_build_object('name', r.name, 'reply', r.reply) into v_mine
  from plan_link_replies r
  where r.activity_id = v_root and r.user_id = auth.uid();

  -- The host, and friends already invited in the app, reply on the card.
  v_on_card := auth.uid() is not null and (
    a.user_id = auth.uid()
    or exists (
      with recursive tree as (
        select id from activities where id = v_root
        union
        select c.id from activities c join tree t on c.joined_from = t.id
      )
      select 1 from activity_tags t
      where t.activity_id in (select id from tree)
        and t.tagged_user_id = auth.uid()
        and not t.reciprocal
    )
  );

  return jsonb_build_object(
    'activity_id', a.id,
    'host_id', a.user_id,
    'host_name', split_part(a.host_name, ' ', 1),
    'host_avatar', a.host_avatar,
    'label', a.label,
    'venue_id', a.venue_id,
    'venue_name', a.venue_name,
    'place_line', coalesce(nullif(a.address, ''), a.suburb),
    'starts_at', a.created_at,
    'ask_rsvps', a.ask_rsvps,
    'collect_photos', v_collect,
    'has_design', exists (
      select 1 from activity_invites i
      where i.activity_id = v_root and i.image_path is not null
    ),
    -- Names only when the host is asking for replies.
    'people', case when a.ask_rsvps then v_people else '[]'::jsonb end,
    'mine', v_mine,
    'on_card', v_on_card
  );
end
$$;

revoke all on function public.get_plan_invite(text) from public;
grant execute on function public.get_plan_invite(text) to anon, authenticated;

-- 4. Replying --------------------------------------------------------------------
create or replace function public.reply_via_plan_link(
  p_token text,
  p_reply text,
  p_name text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_link_activity bigint;
  v_root bigint;
  v_starts timestamptz;
  v_ask boolean;
  v_host uuid;
  v_member boolean;
  v_name text;
  v_count int;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  if p_reply is null or p_reply not in ('going', 'maybe', 'cant') then
    raise exception 'bad_reply';
  end if;
  select l.activity_id into v_link_activity
  from checkin_collect_links l
  where l.token = p_token and not l.revoked;
  if v_link_activity is null then
    raise exception 'link_inactive';
  end if;
  v_root := coalesce(night_root(v_link_activity), v_link_activity);
  select user_id, created_at, ask_rsvps into v_host, v_starts, v_ask
  from activities where id = v_root;
  if v_host = auth.uid() then
    raise exception 'is_host';
  end if;
  if not v_ask then
    raise exception 'rsvps_off';
  end if;
  if v_starts <= now() then
    raise exception 'plan_started';
  end if;

  v_member := not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false);
  if v_member then
    select nullif(trim(display_name), '') into v_name
    from profiles where id = auth.uid();
  end if;
  v_name := left(trim(coalesce(v_name, p_name, '')), 40);
  if v_name = '' then
    raise exception 'name_needed';
  end if;

  select count(*) into v_count from plan_link_replies
  where activity_id = v_root and user_id <> auth.uid();
  if v_count >= 300 then
    raise exception 'link_full';
  end if;

  insert into plan_link_replies (activity_id, user_id, name, reply, is_member)
  values (v_root, auth.uid(), v_name, p_reply, v_member)
  on conflict (activity_id, user_id) do update
    set name = excluded.name,
        reply = excluded.reply,
        is_member = excluded.is_member,
        updated_at = now();
end
$$;

revoke all on function public.reply_via_plan_link(text, text, text) from public, anon;
grant execute on function public.reply_via_plan_link(text, text, text) to authenticated;

-- 5. A replies-only link takes no photos -------------------------------------------
create or replace function public.guard_link_photos()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.via_link and exists (
    select 1 from checkin_collect_links l
    where l.activity_id = new.activity_id
      and not l.revoked
      and not l.collect_photos
  ) then
    raise exception 'link_inactive';
  end if;
  return new;
end
$$;

drop trigger if exists activity_photos_link_guard on public.activity_photos;
create trigger activity_photos_link_guard
  before insert on public.activity_photos
  for each row execute function public.guard_link_photos();
