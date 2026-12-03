-- The Google address of a linked player is kept on the server (profiles.google_email) and returned on every sign-in
-- (login, ss_session_login), so "Linked to Google" no longer disappears on a new device or after switching accounts.
alter table public.profiles add column if not exists google_email text;
update public.profiles p set google_email = lower(u.email) from auth.users u where p.google_id = u.id and p.google_email is null;

create or replace function public.login(p_id uuid, p_secret text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_row public.profiles;
begin
  perform public.ss_auth(p_id, p_secret);
  select * into v_row from public.profiles where id = p_id;
  return public.ss_public(v_row) || jsonb_build_object('friend_code', v_row.friend_code, 'data', v_row.data,
    'email', v_row.email, 'has_token', v_row.token_hash is not null, 'cutvid', v_row.cutvid_id is not null,
    'google', case when v_row.google_id is not null then coalesce(v_row.google_email, 'Google') end);
end $$;
create or replace function public.ss_session_login(v_row public.profiles) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  return public.ss_public(v_row) || jsonb_build_object('secret', public.ss_new_session(v_row.id), 'friend_code', v_row.friend_code,
    'data', v_row.data, 'email', v_row.email, 'has_token', v_row.token_hash is not null, 'cutvid', v_row.cutvid_id is not null,
    'google', case when v_row.google_id is not null then coalesce(v_row.google_email, 'Google') end);
end $$;
create or replace function public.google_login() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := auth.uid(); v_row public.profiles; v_email text := lower(coalesce(auth.jwt()->>'email', ''));
begin
  if uid is null then raise exception 'unauthorized'; end if;
  select * into v_row from public.profiles where google_id = uid;
  if v_row.id is not null then
    update public.profiles set google_email = nullif(v_email, '') where id = v_row.id and google_email is distinct from nullif(v_email, '');
    return public.ss_session_login(v_row) || jsonb_build_object('google', v_email);
  end if;
  return jsonb_build_object('new', true, 'email', v_email);
end $$;
create or replace function public.google_register(p_handle text, p_name text, p_avatar text default 'rocket') returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := auth.uid(); r jsonb; v_email text := lower(coalesce(auth.jwt()->>'email', ''));
begin
  if uid is null then raise exception 'unauthorized'; end if;
  if exists (select 1 from public.profiles where google_id = uid) then raise exception 'google_used'; end if;
  r := public.register(p_handle, p_name, p_avatar);
  update public.profiles set google_id = uid, google_email = nullif(v_email, '') where id = (r->>'id')::uuid;
  if v_email <> '' and not exists (select 1 from public.profiles where lower(email) = v_email) then
    update public.profiles set email = v_email where id = (r->>'id')::uuid;
    r := r || jsonb_build_object('email', v_email);
  end if;
  return r || jsonb_build_object('google', v_email);
end $$;
create or replace function public.google_link(p_id uuid, p_secret text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := auth.uid(); v_email text := lower(coalesce(auth.jwt()->>'email', ''));
begin
  perform public.ss_auth(p_id, p_secret);
  if uid is null then raise exception 'unauthorized'; end if;
  if exists (select 1 from public.profiles where google_id = uid and id <> p_id) then raise exception 'google_used'; end if;
  update public.profiles set google_id = uid, google_email = nullif(v_email, '') where id = p_id;
  return jsonb_build_object('google', v_email);
end $$;
