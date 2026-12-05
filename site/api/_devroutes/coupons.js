// /api/dev/coupons: the coupon maker for the signed-in admin.
//   GET           -> every coupon of both versions (srv: main | dev, with its players) and the players to choose from
//   POST {..}     -> create a coupon (server: main | dev): code, coins, gems, ships[], design, design_name, note, max_uses, access, players[]
//   PATCH {..}    -> change only who can use it: code, access, players[], server (main | dev)
const { staff, configured, rpc, readBody, devLog, roleOf } = require('../_dev');
module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store');
  const send = (st, o) => { res.statusCode = st; res.end(JSON.stringify(o)); };
  if (!configured()) return send(503, { error: 'not_configured' });
  // writes must come from the /dev page itself (a form on another site cannot set this header)
  if (req.method !== 'GET' && req.headers['x-ss-dev'] !== '1') return send(403, { error: 'bad_request' });
  const s = await staff(req); if (!s) return send(401, { error: 'sign_in' });   // admins and managers
  try {
    if (req.method === 'GET') {
      // both versions: the regular server and SpaceShip Dev (if the dev server can't be reached, show the regular one only)
      const [m, d] = await Promise.all([rpc('dev_coupons', {}, 'main'), rpc('dev_coupons', {}, 'dev').catch(() => null)]);
      const tag = (list, srv) => (list || []).map(c => Object.assign(c, { srv }));
      return send(200, { coupons: tag(m.coupons, 'main').concat(tag(d && d.coupons, 'dev')).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))),
        players: m.players || [], dev_players: (d && d.players) || [], dev_ok: !!d });
    }
    const b = await readBody(req), db = b.server === 'dev' ? 'dev' : 'main';
    if (req.method === 'POST') { b.by = s.l; const r = await rpc('dev_coupon_create', { p: b }, db); await devLog(s.l, roleOf(s), 'coupon', `${r.code}${db === 'dev' ? ' (dev)' : ''} · ${b.access || 'code'} · 🪙${b.coins || 0} 💎${b.gems || 0}${(b.ships || []).length ? ' · ' + b.ships.join(',') : ''}${(b.players || []).length ? ' → ' + b.players.join(',') : ''}`); return send(200, r); }
    if (req.method === 'PATCH') await devLog(s.l, roleOf(s), 'coupon_edit', `${b.code}${db === 'dev' ? ' (dev)' : ''} · ${b.access}${(b.players || []).length ? ' → ' + b.players.join(',') : ''}`);
    if (req.method === 'PATCH') return send(200, await rpc('dev_coupon_update', { p_code: String(b.code || ''), p_access: String(b.access || ''),
      p_players: Array.isArray(b.players) ? b.players.map(String).slice(0, 500) : [] }, db));
    return send(405, { error: 'method' });
  } catch (e) { return send(e.status === 400 || /_|:/.test(e.message) ? 400 : 500, { error: String(e.message).slice(0, 120) }); }
};
