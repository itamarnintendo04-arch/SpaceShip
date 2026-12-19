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

## Store vs. billing (kept separate on purpose)

The **store** (catalog + ownership) is independent of **billing** (taking money):

* `store_config.provider = 'demo'`, `demo = true` → **demo mode**. `store_demo_pay()`
  confirms a purchase **without charging**, so the whole flow can be tested. This is
  the current state.
* To take real payments, connect a legally-managed merchant account (Xsolla) and flip
  `store_config` to `provider = 'xsolla'`, `demo = false`. From then on only the signed
  **server webhook** can mark a purchase `paid` and grant it — the game client can never
  confirm a real payment.

**No credit-card details are ever stored.** The card is entered only on the provider's
own PCI-compliant checkout pages.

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
