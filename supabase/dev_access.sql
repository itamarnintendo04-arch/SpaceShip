-- SpaceShip Dev (dev server only): a new player can play only after approval - by an admin on /dev (dev_access_set),
-- or automatically when they play from the same internet address (IP) as a tester with an approved dev token
-- (seen in the last 30 days). Separate from being a tester. ss_auth checks it on every player action (dev_not_approved).
create table if not exists public.dev_access (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'denied')),
  ip text, requested_at timestamptz not null default now(), decided_at timestamptz, decided_by text
);
create table if not exists public.dev_trusted_ips (
  ip text not null, profile_id uuid not null references public.profiles(id) on delete cascade, seen_at timestamptz not null default now(),
  primary key (ip, profile_id)
);
alter table public.dev_access enable row level security;
alter table public.dev_trusted_ips enable row level security;
insert into public.dev_access (profile_id, status, decided_at, decided_by) select id, 'approved', now(), 'existing player' from public.profiles on conflict do nothing;

create or replace function public.ss_client_ip() returns text
language sql stable set search_path = '' as $$
  select nullif(trim(coalesce(
    nullif(current_setting('request.headers', true), '')::json->>'cf-connecting-ip',
    split_part(nullif(current_setting('request.headers', true), '')::json->>'x-forwarded-for', ',', 1),
    nullif(current_setting('request.headers', true), '')::json->>'x-real-ip', '')), '');
$$;
create or replace function public.ss_dev_tester(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.dev_testers d join public.dev_tokens k on k.profile_id = d.profile_id where d.profile_id = p_id);
$$;
create or replace function public.ss_secret_ok(p_id uuid, p_secret text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = p_id and secret_hash = public.ss_hash(p_secret))
      or exists (select 1 from public.sessions where profile_id = p_id and secret_hash = public.ss_hash(p_secret));
$$;
create or replace function public.ss_auth(p_id uuid, p_secret text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.ss_secret_ok(p_id, p_secret) then raise exception 'unauthorized' using errcode = '28000'; end if;
  if not public.ss_dev_tester(p_id) and not exists (select 1 from public.dev_access where profile_id = p_id and status = 'approved') then
    raise exception 'dev_not_approved' using errcode = '28000';
  end if;
  return p_id;
end $$;
create or replace function public.dev_access(p_id uuid, p_secret text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_ip text := public.ss_client_ip(); a public.dev_access; who text;
begin
  if not public.ss_secret_ok(p_id, p_secret) then raise exception 'unauthorized' using errcode = '28000'; end if;
  if public.ss_dev_tester(p_id) then
    if v_ip is not null then insert into public.dev_trusted_ips (ip, profile_id) values (v_ip, p_id) on conflict (ip, profile_id) do update set seen_at = now(); end if;
    insert into public.dev_access (profile_id, status, ip, decided_at, decided_by) values (p_id, 'approved', v_ip, now(), 'tester')
      on conflict (profile_id) do update set status = 'approved', decided_at = coalesce(public.dev_access.decided_at, now()), decided_by = coalesce(public.dev_access.decided_by, 'tester')
      where public.dev_access.status <> 'approved';
    return jsonb_build_object('status', 'approved', 'tester', true);
  end if;
  select * into a from public.dev_access where profile_id = p_id;
  if a.status in ('approved', 'denied') then return jsonb_build_object('status', a.status); end if;
  select '@' || p.handle into who from public.dev_trusted_ips t join public.profiles p on p.id = t.profile_id
    where v_ip is not null and t.ip = v_ip and t.seen_at > now() - interval '30 days' and public.ss_dev_tester(t.profile_id) limit 1;
  if who is not null then
    insert into public.dev_access (profile_id, status, ip, decided_at, decided_by) values (p_id, 'approved', v_ip, now(), 'same IP as ' || who)
      on conflict (profile_id) do update set status = 'approved', ip = excluded.ip, decided_at = now(), decided_by = excluded.decided_by;
    return jsonb_build_object('status', 'approved', 'auto', true);
  end if;
  insert into public.dev_access (profile_id, status, ip) values (p_id, 'pending', v_ip)
    on conflict (profile_id) do update set ip = coalesce(excluded.ip, public.dev_access.ip);
  return jsonb_build_object('status', 'pending');
end $$;
create or replace function public.dev_access_list(p_key text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.ss_dev_auth(p_key);
  return coalesce((select jsonb_agg(jsonb_build_object('handle', p.handle, 'name', p.name, 'status', a.status, 'ip', a.ip, 'requested_at', a.requested_at,
      'decided_at', a.decided_at, 'decided_by', a.decided_by) order by (a.status = 'pending') desc, coalesce(a.decided_at, a.requested_at) desc)
    from (select * from public.dev_access where status = 'pending' or decided_at > now() - interval '30 days' or decided_by is distinct from 'existing player' order by requested_at desc limit 60) a
    join public.profiles p on p.id = a.profile_id), '[]'::jsonb);
end $$;
create or replace function public.dev_access_set(p_key text, p_handle text, p_status text, p_by text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v uuid;
begin
  perform public.ss_dev_auth(p_key);
  if p_status not in ('approved', 'denied', 'pending') then raise exception 'bad_status'; end if;
  select id into v from public.profiles where lower(handle) = lower(ltrim(trim(coalesce(p_handle, '')), '@'));
  if v is null then raise exception 'no_player:%', p_handle; end if;
  insert into public.dev_access (profile_id, status, decided_at, decided_by) values (v, p_status, now(), left(p_by, 60))
    on conflict (profile_id) do update set status = excluded.status, decided_at = now(), decided_by = excluded.decided_by;
end $$;
revoke all on function public.ss_client_ip(), public.ss_dev_tester(uuid), public.ss_secret_ok(uuid, text) from public, anon, authenticated;
grant execute on function public.dev_access(uuid, text) to anon, authenticated;
grant execute on function public.dev_access_list(text), public.dev_access_set(text, text, text, text) to anon;
