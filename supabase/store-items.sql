-- ============================================================================
--  SpaceShip Store  —  optional in-app purchases (ships, skins, effects, items)
-- ----------------------------------------------------------------------------
--  This mirrors the schema already applied to the live Supabase project, kept
--  in the repo for reproducibility. Re-running it is safe (idempotent).
--
--  Design notes
--  * The game and the download stay FREE. No ads, no subscriptions.
--  * The STORE (catalog + ownership) is kept SEPARATE from BILLING:
--      - `store_config.provider = 'demo'` + `demo = true`  → test purchases that
--        never charge (store_demo_pay).
--      - Later, a legally-managed merchant account (e.g. Xsolla) flips the
--        provider; its signed server webhook marks purchases 'paid' and inserts
--        entitlements with the service-role key. The game client never confirms
--        a real payment and NO card details are ever stored here.
--  * Ownership lives in `store_entitlements` and is the source of truth, so a
--    ship/skin bought on one device shows up on every device of the same account
--    (the client re-applies owned grants on login — see www/js/app.js applyOwnedStore).
--  * All access is through SECURITY DEFINER RPCs; RLS is on with no policies,
--    so the tables are not reachable directly by anon/authenticated clients.
--  * This file does NOT touch the older coin/gem pack system
--    (store_packs / store_orders in supabase/store.sql) — that stays as is.
-- ============================================================================

-- ---------- tables ----------------------------------------------------------
create table if not exists public.store_products (
  id          text primary key,
  kind        text not null default 'ship',          -- ship | skin | effect | bundle | currency
  title       jsonb not null default '{}'::jsonb,     -- { "en": "...", "he": "..." } (client falls back to en)
  subtitle    jsonb not null default '{}'::jsonb,
  price_cents int  not null default 0,
  currency    text not null default 'USD',
  grants      jsonb not null default '{}'::jsonb,      -- { ships:[], avatars:[], items:[], coins, gems }
  preview     jsonb,                                   -- { ship:'id' } | { avatar:'id' } | { icon:'gem'|'coin' }
  badge       text,                                    -- popular | best | bundle | null
  repeatable  boolean not null default false,          -- currency packs: can be bought again
  active      boolean not null default true,
  sort        int not null default 100,
  event_key   text,                                    -- null = always on sale; else shown only while that event is live
  created_at  timestamptz not null default now()
);
alter table public.store_products add column if not exists event_key text;

create table if not exists public.store_purchases (
  id           uuid primary key default gen_random_uuid(),
  profile_id   uuid not null references public.profiles(id) on delete cascade,
  product_id   text not null references public.store_products(id),
  price_cents  int not null default 0,
  currency     text not null default 'USD',
  status       text not null default 'pending',        -- pending | paid | failed | refunded
  provider     text not null default 'demo',           -- demo | xsolla
  provider_ref text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists store_purchases_profile_idx on public.store_purchases(profile_id, created_at desc);

create table if not exists public.store_entitlements (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  product_id text not null references public.store_products(id),
  order_id   uuid,
  granted_at timestamptz not null default now(),
  primary key (profile_id, product_id)
);

create table if not exists public.store_config (
  id         int primary key default 1,
  provider   text not null default 'demo',
  demo       boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into public.store_config (id, provider, demo) values (1, 'demo', true)
  on conflict (id) do nothing;

-- ---------- RLS: on, no policies (RPC-only access) --------------------------
alter table public.store_products     enable row level security;
alter table public.store_purchases    enable row level security;
alter table public.store_entitlements enable row level security;
alter table public.store_config       enable row level security;

-- ---------- RPCs ------------------------------------------------------------
-- All run as definer with an empty search_path; public.ss_auth(id, secret)
-- validates the player and raises 'unauthorized' (SQLSTATE 28000) on failure.

create or replace function public.store_catalog(p_id uuid, p_secret text)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare cfg record;
begin
  perform public.ss_auth(p_id, p_secret);
  select * into cfg from public.store_config where id = 1;
  return jsonb_build_object(
    'demo', coalesce(cfg.demo, true),
    'provider', coalesce(cfg.provider, 'demo'),
    'owned', coalesce((select jsonb_agg(e.product_id) from public.store_entitlements e where e.profile_id = p_id), '[]'::jsonb),
    'products', coalesce((select jsonb_agg(to_jsonb(x) order by x.sort, x.price_cents) from (
        select id, kind, title, subtitle, price_cents, currency, grants, preview, badge, repeatable, event_key, sort
        from public.store_products where active
      ) x), '[]'::jsonb)
  );
end $$;

-- Creates a PENDING purchase. Never charges. Blocks re-buying a non-repeatable
-- item that is already owned.
create or replace function public.store_create_order(p_id uuid, p_secret text, p_product text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare prod record; cfg record; oid uuid;
begin
  perform public.ss_auth(p_id, p_secret);
  select * into cfg from public.store_config where id = 1;
  select * into prod from public.store_products where id = p_product and active;
  if not found then raise exception 'product_unavailable'; end if;
  if not prod.repeatable and exists (select 1 from public.store_entitlements e where e.profile_id = p_id and e.product_id = p_product) then
    raise exception 'already_owned';
  end if;
  insert into public.store_purchases (profile_id, product_id, price_cents, currency, status, provider)
    values (p_id, p_product, prod.price_cents, prod.currency, 'pending', coalesce(cfg.provider, 'demo'))
    returning id into oid;
  return jsonb_build_object('order_id', oid, 'price_cents', prod.price_cents, 'currency', prod.currency,
                            'provider', coalesce(cfg.provider, 'demo'), 'demo', coalesce(cfg.demo, true));
end $$;

-- DEMO-ONLY confirmation: marks a demo order paid and grants it. A real
-- (xsolla) order is rejected here — only the signed webhook can mark it paid.
create or replace function public.store_demo_pay(p_id uuid, p_secret text, p_order uuid)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare ord record; prod record;
begin
  perform public.ss_auth(p_id, p_secret);
  select * into ord from public.store_purchases where id = p_order and profile_id = p_id for update;
  if not found then raise exception 'order_not_found'; end if;
  if ord.provider <> 'demo' then raise exception 'not_a_demo_order'; end if;
  select * into prod from public.store_products where id = ord.product_id;
  if ord.status = 'pending' then
    update public.store_purchases set status = 'paid', provider_ref = 'demo', updated_at = now() where id = p_order;
    if not prod.repeatable then
      insert into public.store_entitlements (profile_id, product_id, order_id)
        values (p_id, ord.product_id, p_order) on conflict (profile_id, product_id) do nothing;
    end if;
  elsif ord.status <> 'paid' then
    raise exception 'order_closed';
  end if;
  return jsonb_build_object('status', 'paid', 'product_id', ord.product_id, 'grants', prod.grants, 'repeatable', prod.repeatable);
end $$;

create or replace function public.store_history(p_id uuid, p_secret text)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  perform public.ss_auth(p_id, p_secret);
  return coalesce((select jsonb_agg(to_jsonb(h) order by h.created_at desc) from (
    select o.id, o.product_id, o.price_cents, o.currency, o.status, o.provider, o.created_at,
           p.title as product_title, p.kind
    from public.store_purchases o join public.store_products p on p.id = o.product_id
    where o.profile_id = p_id
  ) h), '[]'::jsonb);
end $$;

revoke all on function public.store_catalog(uuid, text)                from public;
revoke all on function public.store_create_order(uuid, text, text)     from public;
revoke all on function public.store_demo_pay(uuid, text, uuid)         from public;
revoke all on function public.store_history(uuid, text)                from public;
grant execute on function public.store_catalog(uuid, text)             to anon, authenticated;
grant execute on function public.store_create_order(uuid, text, text)  to anon, authenticated;
grant execute on function public.store_demo_pay(uuid, text, uuid)      to anon, authenticated;
grant execute on function public.store_history(uuid, text)             to anon, authenticated;

-- ---------- catalog seed ----------------------------------------------------
-- Titles/subtitles are English here; the whole store CHROME is translated in
-- www/js/i18n.js (14 languages). Add more { "he": ... } keys per product freely.
-- Always-on products, the special-upgrade shelf, and two event-only packs
-- (event_key: shown only while that event is live — matched on the client against runningEvents()).
insert into public.store_products (id, kind, title, subtitle, price_cents, currency, grants, preview, badge, repeatable, active, sort, event_key) values
  ('starter_pack',     'bundle',   '{"en":"Starter Pack"}',     '{"en":"5,000 coins + 60 diamonds to kick things off"}', 299, 'USD', '{"coins":5000,"gems":60}',                        null,                'popular', false, true, 10, null),
  ('gem_small',        'currency', '{"en":"Pouch of Diamonds"}','{"en":"80 diamonds"}',                                  199, 'USD', '{"gems":80}',                                     '{"icon":"gem"}',    null,      true,  true, 20, null),
  ('gem_big',          'currency', '{"en":"Vault of Diamonds"}','{"en":"250 diamonds"}',                                 499, 'USD', '{"gems":250}',                                    '{"icon":"gem"}',    'best',    true,  true, 21, null),
  ('coin_big',         'currency', '{"en":"Crate of Coins"}',   '{"en":"20,000 coins"}',                                 299, 'USD', '{"coins":20000}',                                 '{"icon":"coin"}',   null,      true,  true, 22, null),
  ('ship_nebula',      'ship',     '{"en":"Nebula"}',           '{"en":"Unlock the Nebula ship instantly"}',             399, 'USD', '{"ships":["nebula"]}',                            '{"ship":"nebula"}', null,      false, true, 30, null),
  ('ship_aurora',      'ship',     '{"en":"Aurora"}',           '{"en":"Unlock the Aurora ship instantly"}',             499, 'USD', '{"ships":["aurora"]}',                            '{"ship":"aurora"}', null,      false, true, 31, null),
  ('ship_cosmos',      'ship',     '{"en":"Cosmos"}',           '{"en":"Unlock the Cosmos ship instantly"}',             599, 'USD', '{"ships":["cosmos"]}',                            '{"ship":"cosmos"}', null,      false, true, 32, null),
  ('avatar_crown',     'skin',     '{"en":"Crown Avatar"}',     '{"en":"A royal profile icon"}',                         149, 'USD', '{"avatars":["crown"]}',                           '{"avatar":"crown"}',null,      false, true, 40, null),
  ('item_plasma',      'effect',   '{"en":"Plasma Cannon"}',    '{"en":"Permanent plasma shots"}',                       249, 'USD', '{"items":["plasma"]}',                            '{"icon":"plasma"}', null,      false, true, 41, null),
  ('item_shield2',     'effect',   '{"en":"Double Shield"}',    '{"en":"+2 shield on every run"}',                       199, 'USD', '{"items":["shield2"]}',                           '{"icon":"shield"}', null,      false, true, 42, null),
  ('item_supermag',    'effect',   '{"en":"Super Magnet"}',     '{"en":"Pulls coins from far away"}',                     149, 'USD', '{"items":["supermag"]}',                          '{"icon":"magnet"}', null,      false, true, 43, null),
  ('power_bundle',     'bundle',   '{"en":"Power Bundle"}',     '{"en":"Plasma + Double Shield + Super Magnet + Gold Heart"}', 699, 'USD', '{"items":["plasma","shield2","supermag","goldheart"]}', '{"icon":"bolt"}', 'bundle', false, true, 44, null),
  ('collector_bundle', 'bundle',   '{"en":"Collector Bundle"}', '{"en":"Eclipse ship + Diamond avatar + 150 diamonds"}', 999, 'USD', '{"ships":["eclipse"],"avatars":["diamond"],"gems":150}', '{"ship":"eclipse"}', 'bundle', false, true, 50, null),
  ('event_ny_pack',    'bundle',   '{"en":"New Year Pack"}',    '{"en":"120 diamonds + Plasma Cannon, event only"}',     399, 'USD', '{"gems":120,"items":["plasma"]}',                 '{"icon":"gem"}',    null,      false, true, 60, 'ny'),
  ('event_jup_pack',   'bundle',   '{"en":"Jupiter Pack"}',     '{"en":"120 diamonds + Gold Heart, event only"}',        399, 'USD', '{"gems":120,"items":["goldheart"]}',              '{"icon":"heart"}',  null,      false, true, 61, 'jup')
on conflict (id) do update set
  kind = excluded.kind, title = excluded.title, subtitle = excluded.subtitle,
  price_cents = excluded.price_cents, currency = excluded.currency, grants = excluded.grants,
  preview = excluded.preview, badge = excluded.badge, repeatable = excluded.repeatable,
  active = excluded.active, sort = excluded.sort, event_key = excluded.event_key;
