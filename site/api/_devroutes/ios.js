// /api/dev/ios: install the signed SpaceShip Dev on an iPhone in one tap (itms-services://).
//   GET ?plist=<asset id>&ipa=<asset id>  (an admin or a tester) -> { link: "itms-services://..." }, valid for 1 hour
//   GET ?m=<ticket>                        the manifest (the iPhone asks for it, without cookies)
//   GET ?f=<ticket>                        the signed .ipa (sent on to GitHub's short-lived download link)
// The tickets are sealed with the site's key, so they can't be made up or changed.
const { REPO, admin, tester, serviceToken, gh, seal, open, origin } = require('../_dev');

async function assetUrl(id, tok) {
  const r = await gh(`/repos/${REPO}/releases/assets/${id}`, tok, { headers: { Accept: 'application/octet-stream' }, redirect: 'manual' });
  return r.headers.get('location');
}

module.exports = async (req, res) => {
  const q = new URL(req.url, 'http://x').searchParams;
  const fail = (code, msg) => { res.statusCode = code; res.setHeader('Cache-Control', 'no-store'); return res.end(msg); };
  const ticket = x => { const t = open(String(x || '')); return t && t.k === 'ios' && t.e > Date.now() && /^\d+$/.test(t.p) && /^\d+$/.test(t.i) ? t : null; };

  if (q.get('m') || q.get('f')) {
    const t = ticket(q.get('m') || q.get('f')); if (!t) return fail(403, 'expired');
    const tok = await serviceToken(); if (!tok) return fail(503, 'no_service');
    if (q.get('f')) {
      const to = await assetUrl(t.i, tok); if (!to) return fail(404, 'not found');
      res.statusCode = 302; res.setHeader('Location', to); res.setHeader('Cache-Control', 'no-store'); return res.end();
    }
    const to = await assetUrl(t.p, tok); if (!to) return fail(404, 'not found');
    const r = await fetch(to); if (!r.ok) return fail(502, 'manifest unavailable');
    const ipa = origin(req) + '/api/dev/ios?f=' + encodeURIComponent(q.get('m'));
    const xml = (await r.text()).split('__IPA_URL__').join(ipa.replace(/&/g, '&amp;'));
    res.setHeader('Content-Type', 'text/xml; charset=utf-8'); res.setHeader('Cache-Control', 'no-store');
    return res.end(xml);
  }

  const s = await admin(req);
  if (!s && !(await tester(req))) return fail(401, '{"error":"sign_in"}');
  const p = String(q.get('plist') || ''), i = String(q.get('ipa') || '');
  if (!/^\d+$/.test(p) || !/^\d+$/.test(i)) return fail(400, '{"error":"bad_id"}');
  const m = seal({ k: 'ios', p, i, e: Date.now() + 3600e3 });
  const link = 'itms-services://?action=download-manifest&url=' + encodeURIComponent(origin(req) + '/api/dev/ios?m=' + encodeURIComponent(m));
  res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store');
  return res.end(JSON.stringify({ link }));
};
