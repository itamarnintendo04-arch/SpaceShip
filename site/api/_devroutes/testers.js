// /api/dev/testers: who may sign in on /dev with a dev token (admins only).
//   GET -> testers and the players to choose from (players of the SpaceShip Dev server);  POST {handle, on} -> add / remove a tester
const { admin, configured, rpc, readBody, devLog } = require('../_dev');
module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store');
  const send = (st, o) => { res.statusCode = st; res.end(JSON.stringify(o)); };
  if (!configured()) return send(503, { error: 'not_configured' });
  if (req.method !== 'GET' && req.headers['x-ss-dev'] !== '1') return send(403, { error: 'bad_request' });
  const s = await admin(req); if (!s) return send(401, { error: 'sign_in' });
  try {
    if (req.method === 'GET') {
      const [testers, d, activity, access] = await Promise.all([rpc('dev_testers_list'), rpc('dev_coupons', {}, 'dev'), rpc('dev_activity_list').catch(() => []), rpc('dev_access_list').catch(() => [])]);
      return send(200, { testers, players: (d && d.players) || [], activity, access });
    }
    const b = await readBody(req);
    // {handle, access: 'approved' | 'denied'}: may this new player play SpaceShip Dev at all
    if (b.access) { await rpc('dev_access_set', { p_handle: String(b.handle || ''), p_status: String(b.access), p_by: s.l }); await devLog(s.l, 'admin', 'access_' + b.access, '@' + b.handle);
      return send(200, { access: await rpc('dev_access_list') }); }
    // {handle, role}: tester <-> manager (coupons, ships and one-time links; never who signs in)
    if (b.role) await rpc('dev_tester_role', { p_handle: String(b.handle || ''), p_role: String(b.role) });
    else await rpc('dev_tester_set', { p_handle: String(b.handle || ''), p_on: !!b.on, p_by: s.l });
    return send(200, { testers: await rpc('dev_testers_list') });
  } catch (e) { return send(400, { error: String(e.message).slice(0, 120) }); }
};
