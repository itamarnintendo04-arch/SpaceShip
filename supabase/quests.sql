-- SpaceShip: daily quests.
-- Every player gets 3 quests a day (UTC), picked from the pool below by their id and the date, so they are the same on every device.
-- The game reports what happened in each round (quest_progress); the server caps each report, keeps the progress and pays the rewards.
-- Finishing all 3 opens the daily chest: diamonds that grow with the streak (days in a row with the chest opened, up to 7).

create table if not exists public.quest_days (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  quests jsonb not null,                       -- [{id, kind, goal, coins, gems}]
  progress jsonb not null default '{}'::jsonb, -- kind -> amount
  claimed text[] not null default '{}',
  chest boolean not null default false,
  primary key (profile_id, day)
);
create table if not exists public.quest_streaks (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  streak integer not null default 0,
  last_day date
);
alter table public.quest_days enable row level security;
alter table public.quest_streaks enable row level security;

-- the pool: kind, goal, coins, diamonds (one kind is never picked twice on the same day)
create or replace function public.ss_quest_pool() returns jsonb
language sql immutable set search_path = '' as $$
  select '[
    {"kind":"kills","goal":100,"coins":300,"gems":0},  {"kind":"kills","goal":250,"coins":600,"gems":0},  {"kind":"kills","goal":500,"coins":1000,"gems":2},
    {"kind":"wins","goal":3,"coins":400,"gems":0},     {"kind":"wins","goal":5,"coins":700,"gems":1},     {"kind":"wins","goal":10,"coins":1200,"gems":3},
    {"kind":"stars3","goal":1,"coins":200,"gems":3},   {"kind":"stars3","goal":3,"coins":400,"gems":6},
    {"kind":"coins","goal":500,"coins":300,"gems":0},  {"kind":"coins","goal":1500,"coins":600,"gems":1}, {"kind":"coins","goal":3000,"coins":1000,"gems":2},
    {"kind":"boss","goal":1,"coins":300,"gems":4},     {"kind":"boss","goal":2,"coins":500,"gems":7},
    {"kind":"nohit","goal":1,"coins":300,"gems":5},
    {"kind":"games","goal":5,"coins":300,"gems":0},    {"kind":"games","goal":10,"coins":600,"gems":1},
    {"kind":"endless","goal":2000,"coins":500,"gems":1},{"kind":"endless","goal":5000,"coins":900,"gems":3},
    {"kind":"coop","goal":1,"coins":400,"gems":4}
  ]'::jsonb;
$$;

-- today's row for a player (made the first time it is asked for)
create or replace function public.ss_quest_day(p_id uuid) returns public.quest_days
language plpgsql volatile security definer set search_path = '' as $$
declare r public.quest_days; d date := (now() at time zone 'utc')::date; pool jsonb := public.ss_quest_pool(); picked jsonb := '[]'::jsonb;
  kinds text[] := '{}'; i integer := 0; n integer := jsonb_array_length(pool); q jsonb; seed bigint;
begin
  select * into r from public.quest_days where profile_id = p_id and day = d;
  if r.profile_id is not null then return r; end if;
  seed := ('x' || substr(md5(p_id::text || d::text), 1, 12))::bit(48)::bigint;
  while jsonb_array_length(picked) < 3 and i < 200 loop
    q := pool -> ((seed + i * 7919) % n)::integer;
    if not (q->>'kind') = any (kinds) then
      kinds := kinds || (q->>'kind');
      picked := picked || jsonb_build_array(q || jsonb_build_object('id', q->>'kind'));
    end if;
    i := i + 1;
  end loop;
  insert into public.quest_days (profile_id, day, quests) values (p_id, d, picked)
    on conflict (profile_id, day) do nothing;
  select * into r from public.quest_days where profile_id = p_id and day = d;
  return r;
end $$;

create or replace function public.ss_quest_view(r public.quest_days) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'day', r.day,
    'resets_in', extract(epoch from ((r.day + 1)::timestamp - (now() at time zone 'utc')))::integer,
    'quests', (select jsonb_agg(q || jsonb_build_object('progress', least((q->>'goal')::integer, coalesce((r.progress->>(q->>'kind'))::integer, 0)),
                                                     'claimed', (q->>'id') = any (r.claimed)) order by o)
               from jsonb_array_elements(r.quests) with ordinality as x(q, o)),
    'chest', r.chest,
    'chest_gems', 5 * least(7, coalesce((select case when r.chest then s.streak when s.last_day = r.day - 1 then s.streak + 1 when s.last_day = r.day then s.streak else 1 end
                                         from public.quest_streaks s where s.profile_id = r.profile_id), 1)),
    'streak', coalesce((select case when s.last_day >= r.day - 1 then s.streak else 0 end from public.quest_streaks s where s.profile_id = r.profile_id), 0));
$$;

create or replace function public.quests_today(p_id uuid, p_secret text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.ss_auth(p_id, p_secret);
  return public.ss_quest_view(public.ss_quest_day(p_id));
end $$;

-- one round of the game: {kills, coins, win, stars3, boss, nohit, endless, coop}. Each report is capped.
create or replace function public.quest_progress(p_id uuid, p_secret text, p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.quest_days; pr jsonb; add jsonb; k text; done_before text[]; done_after text[];
  num jsonb := coalesce(p, '{}'::jsonb);
  f_kills integer := greatest(0, least(400, coalesce((num->>'kills')::numeric, 0)::integer));
  f_coins integer := greatest(0, least(20000, coalesce((num->>'coins')::numeric, 0)::integer));
  f_win boolean := coalesce((num->>'win')::boolean, false);
begin
  perform public.ss_auth(p_id, p_secret);
  r := public.ss_quest_day(p_id);
  select array_agg(q->>'id') into done_before from jsonb_array_elements(r.quests) q
    where coalesce((r.progress->>(q->>'kind'))::integer, 0) >= (q->>'goal')::integer;
  add := jsonb_build_object(
    'kills', f_kills, 'coins', f_coins, 'games', 1,
    'wins', case when f_win then 1 else 0 end,
    'stars3', case when f_win and coalesce((num->>'stars3')::boolean, false) then 1 else 0 end,
    'boss', case when f_win and coalesce((num->>'boss')::boolean, false) then 1 else 0 end,
    'nohit', case when f_win and coalesce((num->>'nohit')::boolean, false) then 1 else 0 end,
    'coop', case when f_win and coalesce((num->>'coop')::boolean, false) then 1 else 0 end);
  pr := r.progress;
  for k in select jsonb_object_keys(add) loop
    pr := jsonb_set(pr, array[k], to_jsonb(coalesce((pr->>k)::integer, 0) + (add->>k)::integer));
  end loop;
  -- Endless: the best single score of the day counts
  pr := jsonb_set(pr, '{endless}', to_jsonb(greatest(coalesce((pr->>'endless')::integer, 0), least(10000000, greatest(0, coalesce((num->>'endless')::numeric, 0)::integer)))));
  update public.quest_days set progress = pr where profile_id = r.profile_id and day = r.day returning * into r;
  select array_agg(q->>'id') into done_after from jsonb_array_elements(r.quests) q
    where coalesce((r.progress->>(q->>'kind'))::integer, 0) >= (q->>'goal')::integer;
  return public.ss_quest_view(r) || jsonb_build_object('new_done',
    to_jsonb(array(select x from unnest(coalesce(done_after, '{}')) x where not x = any (coalesce(done_before, '{}')))));
end $$;

-- collect a finished quest's reward
create or replace function public.quest_claim(p_id uuid, p_secret text, p_quest text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.quest_days; q jsonb; d jsonb;
begin
  perform public.ss_auth(p_id, p_secret);
  r := public.ss_quest_day(p_id);
  select x into q from jsonb_array_elements(r.quests) x where x->>'id' = p_quest;
  if q is null then raise exception 'quest_not_found'; end if;
  if p_quest = any (r.claimed) then raise exception 'quest_claimed'; end if;
  if coalesce((r.progress->>(q->>'kind'))::integer, 0) < (q->>'goal')::integer then raise exception 'quest_not_done'; end if;
  update public.quest_days set claimed = claimed || p_quest where profile_id = r.profile_id and day = r.day returning * into r;
  select coalesce(data, '{}'::jsonb) into d from public.profiles where id = p_id for update;
  d := jsonb_set(jsonb_set(d, '{coins}', to_jsonb(coalesce((d->>'coins')::numeric, 0)::bigint + (q->>'coins')::bigint)),
                 '{gems}', to_jsonb(coalesce((d->>'gems')::numeric, 0)::bigint + (q->>'gems')::bigint));
  update public.profiles set data = d, updated_at = now() where id = p_id returning data into d;
  return public.ss_quest_view(r) || jsonb_build_object('coins', d->'coins', 'gems', d->'gems', 'got_coins', (q->>'coins')::integer, 'got_gems', (q->>'gems')::integer);
end $$;

-- the daily chest: all 3 quests collected
create or replace function public.quest_chest(p_id uuid, p_secret text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.quest_days; s public.quest_streaks; st integer; g integer; d jsonb;
begin
  perform public.ss_auth(p_id, p_secret);
  r := public.ss_quest_day(p_id);
  if r.chest then raise exception 'quest_claimed'; end if;
  if cardinality(r.claimed) < jsonb_array_length(r.quests) then raise exception 'quest_not_done'; end if;
  select * into s from public.quest_streaks where profile_id = p_id for update;
  st := case when s.last_day = r.day - 1 then s.streak + 1 when s.last_day = r.day then s.streak else 1 end;
  insert into public.quest_streaks (profile_id, streak, last_day) values (p_id, st, r.day)
    on conflict (profile_id) do update set streak = excluded.streak, last_day = excluded.last_day;
  g := 5 * least(7, st);
  update public.quest_days set chest = true where profile_id = r.profile_id and day = r.day returning * into r;
  select coalesce(data, '{}'::jsonb) into d from public.profiles where id = p_id for update;
  d := jsonb_set(d, '{gems}', to_jsonb(coalesce((d->>'gems')::numeric, 0)::bigint + g));
  update public.profiles set data = d, updated_at = now() where id = p_id returning data into d;
  return public.ss_quest_view(r) || jsonb_build_object('coins', d->'coins', 'gems', d->'gems', 'got_gems', g, 'streak', st);
end $$;

revoke all on function public.ss_quest_pool(), public.ss_quest_day(uuid), public.ss_quest_view(public.quest_days) from public, anon, authenticated;
grant execute on function public.quests_today(uuid, text), public.quest_progress(uuid, text, jsonb), public.quest_claim(uuid, text, text), public.quest_chest(uuid, text) to anon, authenticated;
