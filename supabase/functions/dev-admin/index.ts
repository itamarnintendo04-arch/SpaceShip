// "dev-admin": the 4th step of the /dev sign-in with GitHub - the owner's secret, kept only as a Supabase secret
// (Edge Functions -> Secrets -> DEV_ADMIN_SECRET; nobody else, not the website and not the code, holds it).
// Only the website can ask (its key, x-dev-key, must be in dev_keys), and the website allows 5 tries per sign-in.
//   POST { secret } -> { ok: true } | { ok: false } | { error: 'not_set' }
import { createClient } from 'npm:@supabase/supabase-js@2';
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } });
const enc = new TextEncoder();
const sha256 = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)))).map(b => b.toString(16).padStart(2, '0')).join('');
// compare without leaking the length or the first difference through the time it takes
async function same(a: string, b: string) { const [x, y] = await Promise.all([sha256('a:' + a), sha256('a:' + b)]); let d = 0; for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i); return d === 0; }
Deno.serve(async req => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const key = req.headers.get('x-dev-key') || '';
  if (key.length < 32) return json({ error: 'denied' }, 403);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const { data } = await db.from('dev_keys').select('hash').eq('hash', await sha256(key)).maybeSingle();
  if (!data) return json({ error: 'denied' }, 403);
  const want = (Deno.env.get('DEV_ADMIN_SECRET') || '').trim();
  if (!want) return json({ error: 'not_set' });
  const { secret } = await req.json().catch(() => ({ secret: '' }));
  return json({ ok: await same(String(secret || '').trim(), want) });
});
