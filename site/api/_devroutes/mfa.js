// /api/dev/mfa: the second step of the /dev sign-in - a 6-digit code from an authenticator app (Google Authenticator, 1Password...).
//   GET  -> { need: 'code' } or, the first time for this GitHub account, { need: 'setup', uri, secret } (the page shows the uri as a QR code)
//   POST { code } -> checks it; right: the full sign-in cookie (7 days). 5 wrong codes: sign in with GitHub again.
//   Also needed: the owner's dev token (a tester with the 'owner' role, dev server) and DEV_ADMIN_SECRET (a Supabase secret,
//   checked by the dev-admin function). All three in one try; 5 wrong tries: sign in with GitHub again.
// The secret is kept on the server (dev_totp), encrypted with the website's key. To set up a new phone: delete the row of that login in dev_totp.
const { COOKIE, seal, open, cookies, setCookie, pending, rpc, readBody, totpOk, newTotpSecret, configured, devLog, devKey } = require('../_dev');
const ADMIN_FN = 'https://unpzeskbzovolyqsqzna.supabase.co/functions/v1/dev-admin';
// the Supabase secret: { ok } or { error: 'not_set' }
async function adminSecret(secret) {
  try { const r = await fetch(ADMIN_FN, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-dev-key': devKey() }, body: JSON.stringify({ secret }) });
    return await r.json(); } catch (e) { return { error: 'server' }; }
}
const SETUP = 'ss_dev_mfa';
module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store');
  const send = (st, o) => { res.statusCode = st; res.end(JSON.stringify(o)); };
  if (!configured()) return send(503, { error: 'not_configured' });
  if (req.method !== 'GET' && req.headers['x-ss-dev'] !== '1') return send(403, { error: 'bad_request' });
  const s = await pending(req); if (!s) return send(401, { error: 'sign_in' });
  let saved = null; try { const x = await rpc('dev_totp_get', { p_login: s.l }); saved = x ? open(x) : null; } catch (e) { return send(500, { error: 'server' }); }
  if (req.method === 'GET') {
    if (saved && saved.k) return send(200, { need: 'code', login: s.l });
    const sec = newTotpSecret();
    setCookie(res, SETUP, seal({ k: sec, l: s.l, e: Date.now() + 15 * 60000 }), 15 * 60);
    const label = encodeURIComponent('SpaceShip Dev:' + s.l);
    return send(200, { need: 'setup', login: s.l, secret: sec, uri: `otpauth://totp/${label}?secret=${sec}&issuer=${encodeURIComponent('SpaceShip Dev')}&algorithm=SHA1&digits=6&period=30` });
  }
  if (req.method !== 'POST') return send(405, { error: 'method' });
  const body = await readBody(req), code = String(body.code || ''), tok = String(body.token || '').trim().toUpperCase(), sec = String(body.secret || '');
  const adm = await adminSecret(sec);
  if (adm.error === 'not_set') return send(503, { error: 'admin_secret_not_set' });
  if (adm.error) return send(500, { error: 'server' });
  let owner = false; try { const p = await rpc('dev_token_check', { p_token: tok }); owner = p && p.role === 'owner'; } catch (e) { owner = false; }
  let secret = saved && saved.k, first = false;
  if (!secret) { const st = open(cookies(req)[SETUP] || ''); if (!st || st.l !== s.l) return send(400, { error: 'setup_expired' }); secret = st.k; first = true; }
  // one answer for any wrong part, so a guess never tells which one was right
  if (!totpOk(secret, code) || !owner || !adm.ok) {
    const f = (s.f || 0) + 1;
    if (f >= 5) { setCookie(res, COOKIE, '', 0); return send(401, { error: 'too_many' }); }
    setCookie(res, COOKIE, seal(Object.assign({}, s, { f })), Math.max(60, Math.round((s.e - Date.now()) / 1000)));
    return send(400, { error: 'bad_code', left: 5 - f });
  }
  if (first) { try { await rpc('dev_totp_set', { p_login: s.l, p_secret: seal({ k: secret, e: Date.now() + 100 * 365 * 864e5 }) }); } catch (e) { return send(500, { error: 'server' }); } setCookie(res, SETUP, '', 0); }
  setCookie(res, COOKIE, seal({ t: s.t, l: s.l, a: s.a, m: true, v: 2, e: Date.now() + 7 * 864e5 }), 7 * 86400);
  await devLog(s.l, 'admin', 'sign_in');
  return send(200, { ok: true });
};
