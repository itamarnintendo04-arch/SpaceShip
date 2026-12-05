// /api/dev/ships: ships made on /dev, saved in a server's ship catalog (the game loads them with the shop list).
//   GET   ?server=main|dev                 -> the ships made here (with how many players have each)
//   POST  { server, ship, give }           -> make a ship: ship = { name:{en,he}, mode:'shop'|'coupon', price, gems, shape, colors, aura, fx,
//                                              style, rate, dmg, side, pierce, design[] }; give = { kind:'none'|'gift'|'code', code, note }
//                                              gift / code also makes a coupon that gives the ship (free in Codes & gifts / by typing the code)
//   PATCH { server, id, active }           -> take a ship out (players keep it) or bring it back
const crypto = require('crypto');
const { staff, configured, rpc, readBody, devLog, roleOf } = require('../_dev');
module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store');
  const send = (st, o) => { res.statusCode = st; res.end(JSON.stringify(o)); };
  if (!configured()) return send(503, { error: 'not_configured' });
  if (req.method !== 'GET' && req.headers['x-ss-dev'] !== '1') return send(403, { error: 'bad_request' });
  const s = await staff(req); if (!s) return send(401, { error: 'sign_in' });   // admins and managers
  try {
    const q = new URL(req.url, 'http://x').searchParams;
    if (req.method === 'GET') return send(200, { ships: await rpc('dev_ships', {}, q.get('server') === 'dev' ? 'dev' : 'main') });
    const b = await readBody(req), db = b.server === 'dev' ? 'dev' : 'main';
    if (req.method === 'PATCH') { const r = await rpc('dev_ship_active', { p_id: String(b.id || ''), p_active: !!b.active }, db); await devLog(s.l, roleOf(s), b.active ? 'ship_on' : 'ship_off', `${b.id} · ${db}`); return send(200, r); }
    if (req.method !== 'POST') return send(405, { error: 'method' });
    const ship = b.ship || {}, give = b.give || {};
    if (ship.mode === 'shop' && give.kind && give.kind !== 'none') return send(400, { error: 'shop_and_gift' });
    const made = await rpc('dev_ship_create', { p: ship }, db);
    let coupon = null;
    if (give.kind === 'gift' || give.kind === 'code') {
      const code = String(give.code || '').trim().toUpperCase() || 'SHIP' + crypto.randomBytes(3).toString('hex').toUpperCase();
      coupon = await rpc('dev_coupon_create', { p: { code, ships: [made.id], access: give.kind, note: give.note || '', max_uses: null, players: [], by: s.l } }, db);
    }
    await devLog(s.l, roleOf(s), 'ship', `${made.id} · ${db} · ${ship.mode === 'shop' ? 'shop ' + (ship.gems ? '💎' + ship.gems : '🪙' + ship.price) : give.kind || 'coupon'}${coupon ? ' · ' + coupon.code : ''}`);
    return send(200, { id: made.id, coupon: coupon && coupon.code });
  } catch (e) { return send(e.status === 400 || /_|:/.test(e.message) ? 400 : 500, { error: String(e.message).slice(0, 120) }); }
};
