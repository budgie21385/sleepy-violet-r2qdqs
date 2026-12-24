-- 2026-12-24 · "Is that you?" on the invite page
--
-- Someone replies from Instagram's browser, then again from Safari. The
-- second browser doesn't know them, so they were counted twice. Now, when
-- a new browser types a name that already replied, reply_via_plan_link says
-- so (error 'name_taken', with the earlier reply), and the page asks "Is
-- that you?". On yes it calls again with p_same = true and the earlier
-- reply moves to this browser.
--
-- Only the function changes: it gains p_same (default false). No table, no
-- reply and no link is touched. Run it in Supabase > SQL Editor AFTER
-- sql/2026-12-23_plan-link-replies.sql. Until it runs, replying works as it
-- does today. Safe to run twice.

begin;

-- The old three-part version goes, so there is only ever one.
drop function if exists public.reply_via_plan_link(text, text, text);

create or replace function public.reply_via_plan_link(
  p_token text,
  p_reply text,
  p_name text default null,
  p_same boolean default false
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
  v_old record;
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

  -- Someone new to this browser, typing a name that already replied. Ask
  -- first ("Is that you?"); on yes, their earlier reply moves here instead
  -- of counting twice. Only replies from people without an account can move.
  if not v_member and not exists (
    select 1 from plan_link_replies
    where activity_id = v_root and user_id = auth.uid()
  ) then
    select user_id, reply into v_old from plan_link_replies
    where activity_id = v_root
      and user_id <> auth.uid()
      and not is_member
      and lower(regexp_replace(trim(name), '\s+', ' ', 'g'))
        = lower(regexp_replace(v_name, '\s+', ' ', 'g'))
    order by updated_at desc
    limit 1;
    if v_old.user_id is not null then
      if not coalesce(p_same, false) then
        raise exception 'name_taken' using detail = v_old.reply;
      end if;
      delete from plan_link_replies
      where activity_id = v_root and user_id = v_old.user_id;
    end if;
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

revoke all on function public.reply_via_plan_link(text, text, text, boolean) from public, anon;
grant execute on function public.reply_via_plan_link(text, text, text, boolean) to authenticated;

commit;
