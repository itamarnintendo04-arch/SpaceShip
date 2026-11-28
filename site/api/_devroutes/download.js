// /api/dev/download?id=…: a file of a draft release, for an admin or a tester (GitHub gives a short-lived link; the browser is sent there)
const { REPO, admin, tester, serviceToken, gh } = require('../_dev');
module.exports = async (req, res) => {
  const s = await admin(req);
  const tok = s ? s.t : (await tester(req)) ? await serviceToken() : null;
  if (!tok) { res.statusCode = 302; res.setHeader('Location', '/dev'); return res.end(); }
  const id = String(new URL(req.url, 'http://x').searchParams.get('id') || '');
  if (!/^\d+$/.test(id)) { res.statusCode = 400; return res.end('bad id'); }
  const r = await gh(`/repos/${REPO}/releases/assets/${id}`, tok, { headers: { Accept: 'application/octet-stream' }, redirect: 'manual' });
  const to = r.headers.get('location');
  if (!to) { res.statusCode = 404; return res.end('not found'); }
  res.statusCode = 302; res.setHeader('Location', to); res.setHeader('Cache-Control', 'no-store'); res.end();
};
