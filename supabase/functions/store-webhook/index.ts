// SpaceShip Store — payment webhook (INACTIVE STUB, not deployed)
// ---------------------------------------------------------------------------
// This is the server-side half of the store/billing separation. When a real,
// legally-managed merchant account (Xsolla) is connected, deploy this function
// and point the provider's webhook at it. It is the ONLY thing that may mark a
// purchase 'paid' for a real provider — the game client never confirms a real
// payment, and no card details are stored.
//
// Flow:
//   1. Client calls store_create_order() → a 'pending' row in store_purchases,
//      then is sent to the provider's hosted checkout (checkout_url).
//   2. Provider charges the player on their own PCI-compliant pages.
//   3. Provider POSTs a signed notification here.
//   4. We verify the signature, then mark the purchase 'paid' and insert the
//      entitlement with the service-role key (bypasses RLS). The next time the
//      player opens the game, store_catalog() reports it as owned and the grant
//      is applied on every device.
//
// To activate later:
//   * supabase secrets set XSOLLA_WEBHOOK_SECRET=...  SB_SERVICE_ROLE_KEY=...
//   * update store_config:  provider='xsolla', demo=false
//   * implement verifyXsollaSignature() per Xsolla's webhook spec and extend
//     store_create_order to return a real checkout_url.
//   * supabase functions deploy store-webhook
// Until then it stays in the repo, undeployed, and changes nothing.
// ---------------------------------------------------------------------------

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// Xsolla signs webhooks as: sha1( body + secret ), sent as
// `Authorization: Signature <hex>`. Confirm against current Xsolla docs before go-live.
async function verifyXsollaSignature(req: Request, rawBody: string, secret: string): Promise<boolean> {
  const header = req.headers.get('authorization') || '';
  const sent = header.replace(/^Signature\s+/i, '').trim().toLowerCase();
  if (!sent) return false;
  const data = new TextEncoder().encode(rawBody + secret);
  const digest = await crypto.subtle.digest('SHA-1', data);
  const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  // constant-time-ish compare
  if (hex.length !== sent.length) return false;
  let diff = 0;
  for (let i = 0; i < hex.length; i++) diff |= hex.charCodeAt(i) ^ sent.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });

  const secret = Deno.env.get('XSOLLA_WEBHOOK_SECRET') || '';
  const serviceKey = Deno.env.get('SB_SERVICE_ROLE_KEY') || '';
  const url = Deno.env.get('SUPABASE_URL') || '';
  if (!secret || !serviceKey || !url) {
    // Not configured yet → treat as disabled so nothing can be granted for free.
    return new Response('store webhook not configured', { status: 503 });
  }

  const raw = await req.text();
  if (!(await verifyXsollaSignature(req, raw, secret))) {
    return new Response('bad signature', { status: 401 });
  }

  let body: any;
  try { body = JSON.parse(raw); } catch { return new Response('bad json', { status: 400 }); }

  // Xsolla sends { notification_type, transaction, custom_parameters, ... }.
  // store_create_order should put our purchase id in custom_parameters.order_id.
  if (body?.notification_type === 'user_validation') {
    return new Response(JSON.stringify({}), { headers: { 'content-type': 'application/json' } });
  }
  if (body?.notification_type !== 'payment') {
    return new Response(JSON.stringify({}), { headers: { 'content-type': 'application/json' } });
  }

  const orderId = body?.custom_parameters?.order_id || body?.transaction?.external_id;
  const providerRef = String(body?.transaction?.id ?? '');
  if (!orderId) return new Response('missing order_id', { status: 400 });

  const db = createClient(url, serviceKey, { auth: { persistSession: false } });

  // Idempotent: only a still-pending demo/real order is advanced.
  const { data: ord, error: e1 } = await db
    .from('store_purchases').select('id, profile_id, product_id, status').eq('id', orderId).single();
  if (e1 || !ord) return new Response('order not found', { status: 404 });
  if (ord.status === 'paid') return new Response(JSON.stringify({}), { headers: { 'content-type': 'application/json' } });

  const { data: prod } = await db
    .from('store_products').select('repeatable').eq('id', ord.product_id).single();

  await db.from('store_purchases')
    .update({ status: 'paid', provider: 'xsolla', provider_ref: providerRef, updated_at: new Date().toISOString() })
    .eq('id', orderId);

  if (prod && !prod.repeatable) {
    await db.from('store_entitlements')
      .upsert({ profile_id: ord.profile_id, product_id: ord.product_id, order_id: orderId },
              { onConflict: 'profile_id,product_id', ignoreDuplicates: true });
  }

  return new Response(JSON.stringify({}), { headers: { 'content-type': 'application/json' } });
});
