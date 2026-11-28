// /api/dev/once: the public side of a one-time link (anyone with the link, no sign-in).
//   GET  ?id=   -> what the page shows: ok / used / expired / missing, the file name and size (does not use the link)
//   POST {id, model} -> (a locked link: only from the player's phone model) uses the link up (only the first press wins) and returns GitHub's short-lived download address
// A link preview (chat apps open links to show a card) only does GET, so it never uses the link up.
const { REPO, configured, rpc, readBody, open, gh } = require('../_dev');
module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Robots-Tag', 'noindex');
  const send = (st, o) => { res.statusCode = st; res.end(JSON.stringify(o)); };
  if (!configured()) return send(503, { error: 'not_configured' });
  try {
    if (req.method === 'GET') {
      const id = String(new URL(req.url, 'http://x').searchParams.get('id') || '');
      if (!/^[A-Za-z0-9_-]{20,64}$/.test(id)) return send(200, { state: 'missing' });
      return send(200, await rpc('dev_link_state', { p_id: id }));
    }
    if (req.method !== 'POST') return send(405, { error: 'method' });
    const body = await readBody(req), id = String(body.id || ''), model = String(body.model || '').slice(0, 60);
    if (!/^[A-Za-z0-9_-]{20,64}$/.test(id)) return send(404, { state: 'missing' });
    let l; try { l = await rpc('dev_link_use', { p_id: id, p_model: model }); }
    catch (e) { return /wrong_device/.test(e.message) ? send(403, { state: 'wrong_device' }) : send(410, { state: 'used' }); }
    const s = open(l.secret);
    const r = s && String(s.a) === String(l.asset) ? await gh(`/repos/${REPO}/releases/assets/${l.asset}`, s.t, { headers: { Accept: 'application/octet-stream' }, redirect: 'manual' }) : null;
    const to = r && r.headers.get('location');
    if (!to) { await rpc('dev_link_release', { p_id: id }).catch(() => {}); return send(502, { error: 'github' }); }
    return send(200, { url: to, name: l.name });
  } catch (e) { return send(500, { error: 'server' }); }
};
