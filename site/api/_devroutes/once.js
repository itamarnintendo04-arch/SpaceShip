// /api/dev/once: the public side of a one-time link (anyone with the link, no sign-in).
//   GET  ?id=   -> what the page shows: ok / used / expired / missing, the file name and size (does not use the link)
//   POST {id, model} -> (a locked link: only from the player's phone model) uses the link up (only the first press wins) and returns GitHub's short-lived download address
// A link preview (chat apps open links to show a card) only does GET, so it never uses the link up.
const { REPO, configured, rpc, readBody, open, seal, gh, origin } = require('../_dev');
const KINDS = [/unsigned.*\.ipa$/i, /^(?!.*unsigned).*\.ipa$/i, /\.apk$/i, /setup.*\.exe$/i, /portable.*\.exe$/i, /\.dmg$/i, /\.appimage$/i];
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
    let asset = l.asset, name = l.name, builds = null;
    const listBuilds = async () => { const rl = await gh(`/repos/${REPO}/releases?per_page=50`, s.t);
      return rl.ok ? (await rl.json()).filter(d => /^dev-\d+$/.test(d.tag_name || '')).sort((a, b) => +b.tag_name.slice(4) - +a.tag_name.slice(4)) : []; };
    // "always the newest": the same kind of file (Android, iPhone, Windows...) from the newest dev-N build
    if (s && l.latest) {
      const kind = KINDS.find(k => k.test(l.name));
      builds = await listBuilds();
      for (const b of builds) { const f = kind && (b.assets || []).find(a => kind.test(a.name)); if (f) { asset = f.id; name = f.name; break; } }
    }
    // the signed iPhone app: installed in one tap (itms-services://, through /api/dev/ios), not downloaded as a file
    if (s && String(s.a) === String(l.asset) && /\.ipa$/i.test(name) && !/unsigned/i.test(name)) {
      builds = builds || await listBuilds();
      const b = builds.find(d => (d.assets || []).some(a => String(a.id) === String(asset))), pl = b && (b.assets || []).find(a => /\.plist$/i.test(a.name));
      if (pl) {
        const m = seal({ k: 'ios', p: String(pl.id), i: String(asset), e: Date.now() + 3600e3 });
        return send(200, { install: 'itms-services://?action=download-manifest&url=' + encodeURIComponent(origin(req) + '/api/dev/ios?m=' + encodeURIComponent(m)), name });
      }
    }
    const r = s && String(s.a) === String(l.asset) ? await gh(`/repos/${REPO}/releases/assets/${asset}`, s.t, { headers: { Accept: 'application/octet-stream' }, redirect: 'manual' }) : null;
    const to = r && r.headers.get('location');
    if (!to) { await rpc('dev_link_release', { p_id: id }).catch(() => {}); return send(502, { error: 'github' }); }
    return send(200, { url: to, name });
  } catch (e) { return send(500, { error: 'server' }); }
};
