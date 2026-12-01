// /api/dev/token: a tester signs in on /dev with the dev token from the SpaceShip Dev app (Settings).
// Works only for players an admin added as testers; checked again on every request, so removing a tester takes effect at once.
const { TCOOKIE, seal, setCookie, configured, rpc, readBody, devLog } = require('../_dev');
module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store');
  const send = (st, o) => { res.statusCode = st; res.end(JSON.stringify(o)); };
  if (!configured()) return send(503, { error: 'not_configured' });
  if (req.method !== 'POST' || req.headers['x-ss-dev'] !== '1') return send(403, { error: 'bad_request' });
  const tok = String((await readBody(req)).token || '').trim().toUpperCase();
  if (!/^SSDEV-[0-9A-F]{24}$/.test(tok)) return send(400, { error: 'bad_token' });
  try {
    const p = await rpc('dev_token_check', { p_token: tok });
    setCookie(res, TCOOKIE, seal({ k: 'tester', tok, e: Date.now() + 30 * 864e5 }), 30 * 86400);
    await devLog('@' + p.handle, p.role || 'tester', 'sign_in');
    return send(200, { handle: p.handle, name: p.name });
  } catch (e) { return send(401, { error: 'bad_token' }); }
};
