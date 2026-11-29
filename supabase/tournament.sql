-- SpaceShip: the weekly tournament.
-- Every week (Monday 00:00 UTC to Sunday 23:59 UTC) the best Endless score wins. Every Endless game counts (tourney_submit).
-- When the week is over, every player who played collects their prize by their place (tourney_claim), in the next week.

create table if not exists public.tourney_scores (
  week date not null,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  best integer not null default 0,
  games integer not null default 0,
  at timestamptz not null default now(),     -- when the best score was reached (earlier wins a tie)
  primary key (week, profile_id)
);
create index if not exists tourney_scores_rank on public.tourney_scores (week, best desc, at);
create table if not exists public.tourney_claims (
  week date not null,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  place integer not null, coins integer not null, gems integer not null,
  at timestamptz not null default now(),
  primary key (week, profile_id)
);
alter table public.tourney_scores enable row level security;
alter table public.tourney_claims enable row level security;

create or replace function public.ss_week(ts timestamptz default now()) returns date
language sql stable set search_path = '' as $$ select date_trunc('week', ts at time zone 'utc')::date; $$;

-- the prize for a place
create or replace function public.ss_tourney_prize(p_place integer) returns jsonb
language sql immutable set search_path = '' as $$
  select case when p_place = 1 then '{"coins":15000,"gems":60}'::jsonb
              when p_place = 2 then '{"coins":8000,"gems":40}'::jsonb
              when p_place = 3 then '{"coins":5000,"gems":25}'::jsonb
              when p_place <= 10 then '{"coins":2000,"gems":10}'::jsonb
              else '{"coins":500,"gems":2}'::jsonb end;
$$;

create or replace function public.ss_tourney_place(p_week date, p_id uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select 1 + count(*)::integer from public.tourney_scores s, public.tourney_scores me
  where me.week = p_week and me.profile_id = p_id and s.week = p_week and s.profile_id <> p_id
    and (s.best > me.best or (s.best = me.best and s.at < me.at));
$$;

-- this week's board, my place, and last week's prize if not collected yet
create or replace function public.tourney_board(p_id uuid, p_secret text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare w date := public.ss_week(); lw date := public.ss_week() - 7; me public.tourney_scores; last public.tourney_scores; lp integer;
begin
  perform public.ss_auth(p_id, p_secret);
  select * into me from public.tourney_scores where week = w and profile_id = p_id;
  select * into last from public.tourney_scores where week = lw and profile_id = p_id;
  if last.profile_id is not null and not exists (select 1 from public.tourney_claims c where c.week = lw and c.profile_id = p_id) then
    lp := public.ss_tourney_place(lw, p_id);
  end if;
  return jsonb_build_object(
    'week', w, 'ends_in', extract(epoch from ((w + 7)::timestamp - (now() at time zone 'utc')))::integer,
    'players', (select count(*) from public.tourney_scores where week = w),
    'top', coalesce((select jsonb_agg(jsonb_build_object('place', rn, 'id', x.profile_id, 'handle', p.handle, 'name', p.name, 'avatar', p.avatar, 'skin', p.data->>'skin', 'best', x.best) order by rn)
             from (select s.*, row_number() over (order by s.best desc, s.at) rn from public.tourney_scores s where s.week = w) x
             join public.profiles p on p.id = x.profile_id where rn <= 20), '[]'::jsonb),
    'me', case when me.profile_id is null then null else jsonb_build_object('place', public.ss_tourney_place(w, p_id), 'best', me.best, 'games', me.games) end,
    'last', case when lp is null then null else jsonb_build_object('week', lw, 'place', lp, 'best', last.best) || public.ss_tourney_prize(lp) end,
    'prizes', jsonb_build_array(public.ss_tourney_prize(1), public.ss_tourney_prize(2), public.ss_tourney_prize(3), public.ss_tourney_prize(4), public.ss_tourney_prize(99)));
end $$;

-- an Endless game this week: keeps the best score
create or replace function public.tourney_submit(p_id uuid, p_secret text, p_score integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare w date := public.ss_week(); sc integer := greatest(0, least(10000000, coalesce(p_score, 0))); old integer;
begin
  perform public.ss_auth(p_id, p_secret);
  select best into old from public.tourney_scores where week = w and profile_id = p_id;
  insert into public.tourney_scores (week, profile_id, best, games, at) values (w, p_id, sc, 1, now())
  on conflict (week, profile_id) do update set games = public.tourney_scores.games + 1,
    best = greatest(public.tourney_scores.best, excluded.best),
    at = case when excluded.best > public.tourney_scores.best then now() else public.tourney_scores.at end;
  return jsonb_build_object('best', greatest(coalesce(old, 0), sc), 'new_best', sc > coalesce(old, 0) and sc > 0, 'place', public.ss_tourney_place(w, p_id));
end $$;

-- collect last week's prize
create or replace function public.tourney_claim(p_id uuid, p_secret text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare lw date := public.ss_week() - 7; lp integer; pz jsonb; d jsonb;
begin
  perform public.ss_auth(p_id, p_secret);
  if not exists (select 1 from public.tourney_scores where week = lw and profile_id = p_id) then raise exception 'tourney_no_prize'; end if;
  if exists (select 1 from public.tourney_claims where week = lw and profile_id = p_id) then raise exception 'tourney_claimed'; end if;
  lp := public.ss_tourney_place(lw, p_id); pz := public.ss_tourney_prize(lp);
  insert into public.tourney_claims (week, profile_id, place, coins, gems) values (lw, p_id, lp, (pz->>'coins')::integer, (pz->>'gems')::integer);
  select coalesce(data, '{}'::jsonb) into d from public.profiles where id = p_id for update;
  d := jsonb_set(jsonb_set(d, '{coins}', to_jsonb(coalesce((d->>'coins')::numeric, 0)::bigint + (pz->>'coins')::bigint)),
                 '{gems}', to_jsonb(coalesce((d->>'gems')::numeric, 0)::bigint + (pz->>'gems')::bigint));
  update public.profiles set data = d, updated_at = now() where id = p_id returning data into d;
  return jsonb_build_object('place', lp, 'got_coins', (pz->>'coins')::integer, 'got_gems', (pz->>'gems')::integer, 'coins', d->'coins', 'gems', d->'gems');
end $$;

revoke all on function public.ss_tourney_place(date, uuid) from public, anon, authenticated;
grant execute on function public.tourney_board(uuid, text), public.tourney_submit(uuid, text, integer), public.tourney_claim(uuid, text) to anon, authenticated;
