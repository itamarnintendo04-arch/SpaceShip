# SpaceShip Store

An optional in-app store. **The game and the download stay free — no ads, no subscriptions.**
Players can optionally buy ships, skins, effects and currency. Prices are in USD.

## What ships in the repo

| File | What it is |
|------|------------|
| `supabase/store-items.sql` | Tables, RLS, RPCs and the catalog seed — mirrors what is applied to the live project. Idempotent. |
| `supabase/functions/store-webhook/index.ts` | Payment webhook for a real provider (Xsolla). **Inactive stub, not deployed.** |
| `www/js/net.js` | Client RPC wrappers (`storeCatalog`, `storeCreateOrder`, `storeDemoPay`, `storeHistory`). |
| `www/js/app.js` | Store UI (`openStore`, purchase flow, cross-device sync, history). |
| `www/js/i18n.js` | Store strings in all 14 languages. |

Works on Web, PWA, Capacitor (Android/iOS) and Electron — it is the same client code.

## Purchases are OFF until Xsolla is connected

The **store** (catalog + ownership) is independent of **billing** (taking money), and
**buying is disabled until a real merchant account is connected**:

* Current state — `store_config.provider = 'demo'`, `demo = true`. The store is fully
  browsable, but every item shows **"Soon"** and nothing can be bought. The client only
  enables buying when `provider = 'xsolla'` **and** `demo = false`.
* To take real payments, connect a legally-managed merchant account (Xsolla) and flip
  `store_config` to `provider = 'xsolla'`, `demo = false`. From then on a purchase opens
  the provider's hosted checkout, and only the signed **server webhook** can mark it
  `paid` and grant it — the game client can never confirm a real payment. The in-game
  "Soon" banner disappears automatically.
* `store_demo_pay()` stays in the schema for internal testing only; the shipped client
  never calls it, so players can't get items for free.

**No credit-card details are ever stored.** The card is entered only on the provider's
own PCI-compliant checkout pages.

## What's for sale (not everything is paid)

Ships, coins and diamonds are still **earned by playing** — the store is the optional
premium shelf on top. It sells:

* **Ships & avatars** (e.g. Nebula, Aurora, Cosmos, Crown) — instant unlocks.
* **Special upgrades** (`effect` kind) — permanent power items: Plasma Cannon, Double
  Shield, Super Magnet, Gold Heart, and a Power Bundle of all four. These map to the
  game's existing `D.items` power-ups.
* **Currency** — ready-made coin/diamond packs (repeatable).
* **Bundles** — Starter Pack, Collector Bundle.

### Always-on vs. event-only

A product with a null `event_key` is always on sale. A product with an `event_key`
(e.g. `'ny'`, `'jup'`) only appears **while that event is live** — the client filters the
catalog against `runningEvents()`, so event packs show up and disappear on their own and
carry an **Event** badge. Seeded examples: `event_ny_pack` (New Year), `event_jup_pack`
(Jupiter).

## Web version: play only after "Add to Home Screen"

The full web game at `/play` is playable **only after it's added to the Home Screen** and
opened from there (`display-mode: standalone`). Until then it shows a localized
"Add to Home Screen" guide (iOS Share-sheet steps; Android/desktop Chromium also get a
one-tap Install button). This gate lives **only** in the generated `/play` copy
(`scripts/site-play.mjs`) — the native Capacitor/Electron apps never include it.

## Ownership & cross-device sync

`store_entitlements` is the source of truth for what an account owns. On login the client
calls `store_catalog()` and re-applies owned ships/skins to the local save
(`applyOwnedStore` in `app.js`), so a purchase made on one device appears on all devices
of the same account.

## Activating real payments later

1. `supabase secrets set XSOLLA_WEBHOOK_SECRET=... SB_SERVICE_ROLE_KEY=...`
2. Implement `verifyXsollaSignature()` per Xsolla's current webhook spec, and extend
   `store_create_order` to return a real `checkout_url`.
3. `supabase functions deploy store-webhook`
4. `update public.store_config set provider='xsolla', demo=false where id=1;`

The in-game "Demo mode" banner disappears automatically once `demo = false`.

## Adding / editing products

Insert or update rows in `store_products` (see the seed in `store-items.sql`). `grants`
is `{ ships:[], avatars:[], items:[], coins, gems }` using existing art ids from
`www/js/art.js`. The store **chrome** is translated in 14 languages; product titles live
in `title`/`subtitle` as `{ "en": "...", "he": "..." }` and fall back to English.
