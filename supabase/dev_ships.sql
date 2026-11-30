-- SpaceShip: ships made on the website's /dev page (repository admins, website key - see dev_coupons.sql).
-- A ship goes into the server's ship catalog (shop_ships), so every game gets it with the shop list:
--   shop    - for sale in the shop, for coins (price) or diamonds (gems)
--   coupon  - not in the shop: only from coupons, gifts and codes (secret + coupon)
-- The look: one of the built-ship shapes, colors, aura, effect, a design (layers drawn on the ship, e.g. stickers)
-- and the shot (style, rate, damage, side shots, pierce).
-- ids are letters only (shop_ships_id_check: 2-20 letters), so ships made here are marked by dev_made
alter table public.shop_ships add column if not exists dev_made boolean not null default false;

create or replace function public.dev_ships(p_key text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.ss_dev_auth(p_key);
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'price', s.price, 'gems', s.gems, 'coupon', s.coupon,
    'secret', s.secret, 'active', s.active, 'sort', s.sort,
    'owners', (select count(*) from public.profiles p where coalesce(p.data->'ships', '[]'::jsonb) ? s.id)) order by s.updated_at desc)
    from public.shop_ships s where s.dev_made), '[]'::jsonb);
end $$;

create or replace function public.dev_ship_create(p_key text, p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_id text; v_mode text := coalesce(p->>'mode', 'coupon'); v_price integer; v_gems integer; v_design jsonb; v_name jsonb; v_sort integer;
  hex text := '^#[0-9a-fA-F]{6}$';
begin
  perform public.ss_dev_auth(p_key);
  if v_mode not in ('shop', 'coupon') then raise exception 'bad_mode'; end if;
  v_name := jsonb_strip_nulls(jsonb_build_object('en', nullif(left(trim(coalesce(p->'name'->>'en', '')), 24), ''), 'he', nullif(left(trim(coalesce(p->'name'->>'he', '')), 24), '')));
  if v_name = '{}'::jsonb then raise exception 'ship_no_name'; end if;
  v_id := left(regexp_replace(lower(coalesce(v_name->>'en', '')), '[^a-z]+', '', 'g'), 16);
  if length(v_id) < 2 then v_id := 'ship'; end if;
  while exists (select 1 from public.shop_ships where id = v_id) loop
    v_id := left(v_id, 16) || translate(substr(md5(random()::text), 1, 4), '0123456789', 'ghijklmnop');
  end loop;
  v_price := greatest(0, least(100000000, coalesce((p->>'price')::numeric, 0)::integer));
  v_gems := greatest(0, least(1000000, coalesce((p->>'gems')::numeric, 0)::integer));
  if v_mode = 'shop' and v_price = 0 and v_gems = 0 then raise exception 'ship_no_price'; end if;
  if v_mode = 'coupon' then v_price := 0; v_gems := 0; end if;
  v_design := case when jsonb_typeof(p->'design') = 'array' and length((p->'design')::text) < 60000 then p->'design' end;
  select case when v_mode = 'shop' then coalesce(max(sort) filter (where not coupon and not secret), 0) + 5 else coalesce(max(sort) filter (where coupon), 900) + 1 end
    into v_sort from public.shop_ships;
  insert into public.shop_ships (id, sort, price, gems, secret, coupon, shape, body, accent, glow, aura, fx, rate, dmg, side, style, pierce, name, description, active, design, dev_made)
  values (v_id, v_sort, v_price, v_gems, v_mode = 'coupon', v_mode = 'coupon',
    case when p->>'shape' in ('arrow', 'delta', 'saucer', 'twin', 'stealth', 'dragon', 'titan', 'crystal', 'phoenix') then p->>'shape' else 'arrow' end,
    case when p->>'body' ~ hex then p->>'body' else '#d7e3ff' end, case when p->>'accent' ~ hex then p->>'accent' else '#3b82f6' end,
    case when p->>'glow' ~ hex then p->>'glow' else '#60a5fa' end,
    case when p->>'aura' in ('pulse', 'sparks', 'spin', 'cloak', 'embers', 'shine', 'trail', 'orbit', 'storm', 'prism') then p->>'aura' end,
    case when p->>'fx' in ('rainbow', 'aurora', 'ghost', 'cosmic') then p->>'fx' end,
    greatest(0.5, least(2.5, coalesce((p->>'rate')::numeric, 1.5))), greatest(0.5, least(5, coalesce((p->>'dmg')::numeric, 2))),
    greatest(0, least(5, coalesce((p->>'side')::numeric, 0)::integer)),
    case when p->>'style' in ('line', 'needle', 'flame', 'ring', 'twin', 'laser', 'fireball', 'star', 'comet', 'beam', 'shard', 'wisp') then p->>'style' else 'laser' end,
    coalesce((p->>'pierce')::boolean, false), v_name,
    jsonb_strip_nulls(jsonb_build_object('en', nullif(left(trim(coalesce(p->'description'->>'en', '')), 80), ''), 'he', nullif(left(trim(coalesce(p->'description'->>'he', '')), 80), ''))),
    true, v_design, true);
  return jsonb_build_object('id', v_id);
end $$;

-- take a ship out of the shop / coupons (players who have it keep it), or bring it back
create or replace function public.dev_ship_active(p_key text, p_id text, p_active boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.ss_dev_auth(p_key);
  update public.shop_ships set active = p_active, updated_at = now() where id = p_id and dev_made;
  if not found then raise exception 'ship_not_found'; end if;
  return jsonb_build_object('id', p_id, 'active', p_active);
end $$;

grant execute on function public.dev_ships(text), public.dev_ship_create(text, jsonb), public.dev_ship_active(text, text, boolean) to anon;
