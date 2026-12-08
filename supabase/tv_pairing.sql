-- TV pairing: sign in on a television by scanning a QR code with a phone that is already signed in.
-- The TV asks for a short code (pair_new), shows it as a QR that opens the app on the phone; the phone, while
-- signed in, approves it (pair_approve); the TV polls (pair_poll) and gets its OWN fresh session secret
-- (ss_session_login -> ss_new_session), never the phone's secret. Codes are single-use and expire in 10 minutes.

create table if not exists public.device_pairings (
  code       text primary key,
  created_at timestamptz not null default now(),
  approved   boolean not null default false,
  profile_id uuid references public.profiles(id) on delete cascade
);
alter table public.device_pairings enable row level security;   -- reached only through the SECURITY DEFINER functions below
revoke all on public.device_pairings from anon, authenticated;

-- a code the TV can show: 6 characters from an alphabet without look-alikes (no 0/O, 1/I/L)
create or replace function public.ss_pair_code() returns text
language sql volatile set search_path = '' as
$$ select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 30)::int, 1), '') from generate_series(1, 6) $$;

-- the TV starts: make a fresh pending code (and clear old rows so the table stays tiny)
create or replace function public.pair_new() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_code text;
begin
  delete from public.device_pairings where created_at < now() - interval '10 minutes';
  for i in 1..10 loop
    v_code := public.ss_pair_code();
    begin
      insert into public.device_pairings(code) values (v_code);
      return jsonb_build_object('code', v_code);
    exception when unique_violation then  -- try another code
    end;
  end loop;
  raise exception 'pair_busy';
end $$;

-- the phone (signed in) approves a code it scanned; stores only the profile id, never a secret
create or replace function public.pair_approve(p_id uuid, p_secret text, p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  perform public.ss_auth(p_id, p_secret);
  update public.device_pairings
     set approved = true, profile_id = p_id
   where code = v_code and created_at > now() - interval '10 minutes' and not approved;
  if not found then raise exception 'pair_bad_code'; end if;
  return jsonb_build_object('ok', true);
end $$;

-- the TV polls: pending until the phone approves; then returns a brand-new session login and burns the code
create or replace function public.pair_poll(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
        v_row public.device_pairings; v_prof public.profiles;
begin
  select * into v_row from public.device_pairings where code = v_code;
  if v_row.code is null or v_row.created_at < now() - interval '10 minutes' then
    delete from public.device_pairings where code = v_code;
    return jsonb_build_object('error', 'expired');
  end if;
  if not v_row.approved then return jsonb_build_object('pending', true); end if;
  select * into v_prof from public.profiles where id = v_row.profile_id;
  delete from public.device_pairings where code = v_code;   -- single use
  if v_prof.id is null then return jsonb_build_object('error', 'expired'); end if;
  return public.ss_session_login(v_prof);
end $$;

revoke all on function public.pair_new()                              from public;
revoke all on function public.pair_approve(uuid, text, text)         from public;
revoke all on function public.pair_poll(text)                        from public;
grant execute on function public.pair_new()                          to anon, authenticated;
grant execute on function public.pair_approve(uuid, text, text)      to anon, authenticated;
grant execute on function public.pair_poll(text)                     to anon, authenticated;
