// /api/ipa: the unsigned iPhone app (.ipa) of the newest release, served from this website so the signing page (/sign)
// can read it (GitHub's download address does not allow other websites to read files). Only that one file - not a proxy.
const REPO = 'itamarnintendo04-arch/SpaceShip';
const { Readable } = require('stream');
module.exports = async (req, res) => {
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { 'User-Agent': 'spaceship-site', Accept: 'application/vnd.github+json' } });
    const d = r.ok ? await r.json() : null;
    const a = d && (d.assets || []).find(x => /unsigned.*\.ipa$/i.test(x.name));
    if (!a) { res.statusCode = 404; return res.end('no ipa'); }
    if (req.method === 'HEAD' || (req.query && req.query.info)) {
      res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'public, s-maxage=300');
      return res.end(JSON.stringify({ name: a.name, size: a.size, version: (d.name || d.tag_name || '').replace(/^SpaceShip\s*/i, '') }));
    }
    const f = await fetch(a.browser_download_url, { headers: { 'User-Agent': 'spaceship-site' } });
    if (!f.ok || !f.body) { res.statusCode = 502; return res.end('github'); }
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Length', String(a.size));
    res.setHeader('Content-Disposition', `attachment; filename="${a.name}"`);
    res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=3600');
    Readable.fromWeb(f.body).pipe(res);
  } catch (e) { res.statusCode = 500; res.end('error'); }
};
