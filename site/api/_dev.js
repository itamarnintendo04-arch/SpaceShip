// Shared helpers for the /dev page (SpaceShip Dev downloads, admins of the GitHub repository only).
// Needs two Vercel env vars from a GitHub OAuth App: GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET.
// The sign-in cookie is encrypted (AES-256-GCM) with a key derived from GITHUB_CLIENT_SECRET.
const crypto = require('crypto');
const REPO = 'itamarnintendo04-arch/SpaceShip';
const COOKIE = 'ss_dev';
const key = () => crypto.createHash('sha256').update('ss-dev-session:' + (process.env.GITHUB_CLIENT_SECRET || '')).digest();
const b64u = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64');

function seal(obj) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return b64u(Buffer.concat([iv, c.getAuthTag(), enc]));
}
function open(s) {
  try {
    const b = unb64u(s), d = crypto.createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    const o = JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'));
    return o && o.e > Date.now() ? o : null;
  } catch (e) { return null; }
}
const cookies = req => Object.fromEntries(String(req.headers.cookie || '').split(/;\s*/).filter(Boolean).map(p => { const i = p.indexOf('='); return [p.slice(0, i), decodeURIComponent(p.slice(i + 1))]; }));
const setCookie = (res, name, val, maxAge) => {   // adds to the cookies already being set
  const prev = res.headers ? res.headers['set-cookie'] : res.getHeader && res.getHeader('Set-Cookie');
  const c = `${name}=${encodeURIComponent(val)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
  res.setHeader('Set-Cookie', prev ? [].concat(prev, c) : c);
};
const gh = (path, token, opts = {}) => fetch('https://api.github.com' + path, Object.assign({}, opts, {
  headers: Object.assign({ 'User-Agent': 'spaceship-site', Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token }, opts.headers || {}) }));
// the signed-in admin, or null (checks the repository permission with GitHub every time)
// GitHub admin AND the authenticator code (s.m) - see api/_devroutes/mfa.js
async function admin(req) {
  // v: 2 - the full sign-in (GitHub, authenticator code, owner's dev token, DEV_ADMIN_SECRET); older sign-ins do the last step again
  const s = open(cookies(req)[COOKIE] || ''); if (!s || !s.m || s.v !== 2) return null;
  // the GitHub sign-in and the owner's dev account are one person on /dev: shown and logged as the dev account (@handle)
  const a = await ghAdmin(s); return a && a.dl ? Object.assign({}, a, { gl: a.l, l: '@' + a.dl }) : a;
}
// signed in with GitHub but the authenticator code is still missing
async function pending(req) {
  const s = open(cookies(req)[COOKIE] || ''); if (!s || (s.m && s.v === 2)) return null;
  return ghAdmin(s);
}
async function ghAdmin(s) {
  const r = await gh('/repos/' + REPO, s.t); if (!r.ok) return null;
  const d = await r.json(); return d.permissions && d.permissions.admin ? s : null;
}
const origin = req => 'https://' + (req.headers['x-forwarded-host'] || req.headers.host);
const configured = () => !!(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET);
// the game's database, for the coupon maker: functions that only work with the /dev key
const SB_URL = 'https://unpzeskbzovolyqsqzna.supabase.co', SB_KEY = 'sb_publishable_iuaATuSyhRd65ZjNdx3Opg_w1KxQdQc';
const devKey = () => process.env.SS_DEV_KEY || crypto.createHmac('sha256', process.env.GITHUB_CLIENT_SECRET || '').update('ss-dev-db-key').digest('base64url');
// SpaceShip Dev has its own server: testers, their tokens and the newest dev build live there (its dev_keys has the same key hash)
const DEV_URL = 'https://blbossglibbqqsbucqov.supabase.co', DEV_KEY = 'sb_publishable_f2U05M-tPoKxgiQPXo26pg_5HZzXDBU';
const ON_DEV = ['dev_token_check', 'dev_testers_list', 'dev_tester_set', 'dev_tester_role', 'dev_set_latest', 'dev_log', 'dev_activity_list', 'dev_access_list', 'dev_access_set'];
async function rpc(fn, args, db) {
  const dev = db === 'dev' || (db !== 'main' && ON_DEV.includes(fn)), url = dev ? DEV_URL : SB_URL, key = dev ? DEV_KEY : SB_KEY;
  const r = await fetch(`${url}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify(Object.assign({ p_key: devKey() }, args || {})) });
  const d = await r.json().catch(() => null);
  if (!r.ok) { const e = new Error((d && d.message) || 'db_error'); e.status = r.status; throw e; }
  return d;
}
const readBody = req => new Promise(ok => { if (req.body !== undefined) return ok(typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body);
  let b = ''; req.on('data', c => { b += c; if (b.length > 200000) req.destroy(); }); req.on('end', () => { try { ok(JSON.parse(b || '{}')); } catch (e) { ok({}); } }); });
// ---- authenticator app codes (TOTP, RFC 6238: 6 digits, 30 seconds, SHA-1 - Google Authenticator, 1Password...) ----
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const b32enc = buf => { let bits = '', out = ''; for (const b of buf) bits += b.toString(2).padStart(8, '0'); for (let i = 0; i < bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)]; return out; };
const b32dec = str => { let bits = ''; for (const c of String(str).replace(/=+$/, '').toUpperCase()) { const v = B32.indexOf(c); if (v < 0) continue; bits += v.toString(2).padStart(5, '0'); }
  const out = []; for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2)); return Buffer.from(out); };
function totp(secret, step) {
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac('sha1', b32dec(secret)).update(msg).digest(), o = h[h.length - 1] & 15;
  return String(((h.readUInt32BE(o) & 0x7fffffff) % 1000000)).padStart(6, '0');
}
// accepts the code of this 30-second step and the ones next to it (phone clocks drift a little)
const totpOk = (secret, code, now = Date.now()) => { const c = String(code || '').replace(/\s/g, ''); if (!/^\d{6}$/.test(c)) return false;
  const st = Math.floor(now / 30000); return [st - 1, st, st + 1].some(x => crypto.timingSafeEqual(Buffer.from(totp(secret, x)), Buffer.from(c))); };
const newTotpSecret = () => b32enc(crypto.randomBytes(20));

// testers: players an admin added on /dev, signed in with the dev token from the SpaceShip Dev app (they can only see and download builds)
const TCOOKIE = 'ss_devt';
async function tester(req) {
  const s = open(cookies(req)[TCOOKIE] || ''); if (!s || s.k !== 'tester') return null;
  try { const p = await rpc('dev_token_check', { p_token: s.tok }); return { l: p.handle, n: p.name, tok: s.tok, role: p.role || 'tester' }; } catch (e) { return null; }   // checked every time
}
// who may make coupons, ships and one-time links: an admin (GitHub + authenticator code) or a tester with the manager role.
// A manager works with the saved admin GitHub sign-in (serviceToken) and can never change who signs in (testers, signing).
async function staff(req) {
  const s = await admin(req); if (s) return s;
  const t = await tester(req); if (!t || (t.role !== 'manager' && t.role !== 'owner')) return null;   // the owner's token alone: what a manager can do
  return { l: '@' + t.l, t: await serviceToken(), manager: true };
}
// every release (newest first), plus dev builds GitHub has not put in its list yet
async function devReleases(tok) {
  const r = await gh(`/repos/${REPO}/releases?per_page=50`, tok);
  const list = r.ok ? await r.json() : [];
  // GitHub sometimes leaves a new draft out of the release list for a long time ("not yet discoverable"): find the dev builds
  // that finished after the newest listed one through their build log (the release job prints the release's id)
  try {
    const top = Math.max(0, ...list.map(d => +((/^dev-(\d+)$/.exec(d.tag_name || '') || [])[1] || 0)));
    const rr = await gh(`/repos/${REPO}/actions/workflows/dev.yml/runs?per_page=8`, tok);
    const runs = rr.ok ? ((await rr.json()).workflow_runs || []).filter(x => x.run_number > top && x.conclusion === 'success') : [];
    for (const run of runs.slice(0, 3)) {
      const jr = await gh(`/repos/${REPO}/actions/runs/${run.id}/jobs`, tok); if (!jr.ok) continue;
      const job = ((await jr.json()).jobs || []).find(j => j.name === 'release' && j.conclusion === 'success'); if (!job) continue;
      const lg = await gh(`/repos/${REPO}/actions/jobs/${job.id}/logs`, tok); if (!lg.ok) continue;
      const m = /Release (\d{6,}) is not yet discoverable|Continuing with newly created release (\d{6,})/.exec(await lg.text()); if (!m) continue;
      const one = await gh(`/repos/${REPO}/releases/${m[1] || m[2]}`, tok);
      if (one.ok) { const d = await one.json(); if (!list.some(x => x.id === d.id)) list.push(d); }
    }
  } catch (e) { /* the list is enough */ }
  return list;
}
// the /dev activity log (dev server, dev_activity): who signed in or opened /dev, and what they made. Never fails the request.
const devLog = (who, role, action, detail) => rpc('dev_log', { p_who: String(who || '?'), p_role: String(role || ''), p_action: action, p_detail: detail == null ? null : String(detail) }).catch(() => {});
const roleOf = s => s && s.manager ? 'manager' : 'admin';
// the builds are private drafts: testers' downloads go through an admin's GitHub sign-in, saved (encrypted) when an admin opens /dev
const saveService = s => rpc('dev_service_set', { p_secret: seal({ t: s.t, l: s.l, e: Date.now() + 365 * 864e5 }), p_by: s.l }).catch(() => {});
async function serviceToken() { try { const x = open(await rpc('dev_service_get')); return x && x.t; } catch (e) { return null; } }
module.exports = { devReleases, devLog, roleOf, REPO, COOKIE, TCOOKIE, seal, open, cookies, setCookie, gh, admin, staff, pending, totp, totpOk, newTotpSecret, b32enc, tester, saveService, serviceToken, origin, configured, rpc, devKey, readBody };
