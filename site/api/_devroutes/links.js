// /api/dev/links: one-time download links for SpaceShip Dev files (admins and managers).
//   GET              -> the latest links and whether they were used
//   POST {asset, name, size, tag, hours, player} -> a new link: https://<site>/get/<id>
//   player (optional): only a phone of the model that player uses in the game can download
// The admin's GitHub token goes into the link's row encrypted with the website's key (needed to fetch a private draft file later).
const crypto = require('crypto');
const { staff, configured, rpc, readBody, seal, origin, devLog, roleOf } = require('../_dev');
module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store');
  const send = (st, o) => { res.statusCode = st; res.end(JSON.stringify(o)); };
  if (!configured()) return send(503, { error: 'not_configured' });
  if (req.method !== 'GET' && req.headers['x-ss-dev'] !== '1') return send(403, { error: 'bad_request' });
  const s = await staff(req); if (!s) return send(401, { error: 'sign_in' });
  if (!s.t) return send(503, { error: 'no_service' });
  try {
    if (req.method === 'GET') return send(200, { links: await rpc('dev_links_list'), base: origin(req) + '/get/' });
    if (req.method !== 'POST') return send(405, { error: 'method' });
    const b = await readBody(req), id = crypto.randomBytes(18).toString('base64url');
    const hours = Math.max(1, Math.min(336, +b.hours || 72));
    const made = await rpc('dev_link_create', { p: { id, asset: String(b.asset || ''), name: String(b.name || 'file'), size: String(+b.size || ''), tag: String(b.tag || ''),
      hours, by: s.l, player: String(b.player || ''), latest: b.latest !== false, secret: seal({ t: s.t, a: String(b.asset), e: Date.now() + hours * 3600e3 + 600e3 }) } });
    await devLog(s.l, roleOf(s), 'link', `${b.name || 'file'}${b.player ? ' → @' + b.player : ''}`);
    return send(200, { id, url: origin(req) + '/get/' + id, player: made.player, models: made.models, latest: made.latest });
  } catch (e) { return send(400, { error: String(e.message).slice(0, 120) }); }
};
