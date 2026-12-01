// Download links for the site.
// IOS_DOWNLOAD_URL (Vercel env var, used when the latest release has no signed app): the signed iPhone/iPad link — a direct .ipa, an itms-services:// link,
// a TestFlight or App Store link. Optional: IOS_NOTE (short text shown under the iPhone button).
// The other platforms come from the latest GitHub release of the game.
const REPO = 'itamarnintendo04-arch/SpaceShip';

// ?manifest=ios: the install manifest of the signed iPhone app (SpaceShip-iOS.plist from the latest release), for
// itms-services://?action=download-manifest&url=https://<site>/api/config?manifest=ios
const SITE = 'https://spaceship-site.vercel.app';
module.exports = async (req, res) => {
  const mq = String((req.query || {}).manifest || '');
  if (mq === 'ios') return manifest(res);
  if (mq === 'beta') return betaManifest(res);
  const out = { ios: (process.env.IOS_DOWNLOAD_URL || '').trim() || null, iosNote: (process.env.IOS_NOTE || '').trim() || null,
    version: null, published: null, page: `https://github.com/${REPO}/releases/latest`, files: {} };
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { 'User-Agent': 'spaceship-site', Accept: 'application/vnd.github+json' } });
    if (r.ok) {
      const d = await r.json();
      out.version = (d.name || d.tag_name || '').replace(/^SpaceShip\s*/i, '');
      out.published = d.published_at; out.page = d.html_url;
      for (const a of d.assets || []) {
        const n = a.name, f = { url: a.browser_download_url, size: a.size, name: n };
        if (/\.apk$/i.test(n)) out.files.android = f;
        else if (/setup.*\.exe$/i.test(n)) out.files.windows = f;
        else if (/portable.*\.exe$/i.test(n)) out.files.windowsPortable = f;
        else if (/\.dmg$/i.test(n)) out.files.mac = f;
        else if (/\.appimage$/i.test(n)) out.files.linux = f;
        else if (/unsigned.*\.ipa$/i.test(n)) out.files.ios = f;          // unsigned (Sideloadly / AltStore), used when there is no signed one
        else if (/\.ipa$/i.test(n)) out.files.iosSigned = f;
        else if (/^SpaceShip-iOS\.plist$/i.test(n)) out.files.iosManifest = f;
      }
      // signed by the build: install straight from Safari
      // (it comes before IOS_DOWNLOAD_URL, which stays as the fallback for a release without a signed app)
      if (out.files.iosSigned && out.files.iosManifest)
        out.ios = 'itms-services://?action=download-manifest&url=' + encodeURIComponent(SITE + '/api/config?manifest=ios');
    }
    out.beta = await beta();
  } catch (e) { out.error = 'github_unreachable'; }
  // the game asks this too (Update button), so allow any origin
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
  res.status(200).send(JSON.stringify(out));
};

async function manifest(res) {
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { 'User-Agent': 'spaceship-site', Accept: 'application/vnd.github+json' } });
    const a = r.ok && ((await r.json()).assets || []).find(x => /^SpaceShip-iOS\.plist$/i.test(x.name));
    if (!a) return res.status(404).send('no signed iPhone build');
    const p = await fetch(a.browser_download_url, { headers: { 'User-Agent': 'spaceship-site' } });
    if (!p.ok) return res.status(502).send('manifest unavailable');
    res.setHeader('Content-Type', 'text/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
    return res.status(200).send(await p.text());
  } catch (e) { return res.status(502).send('github_unreachable'); }
}

// the public beta: the newest pre-release whose tag is beta-N (made by beta.yml), with its files
async function betaRelease() {
  const r = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=15`, { headers: { 'User-Agent': 'spaceship-site', Accept: 'application/vnd.github+json' } });
  if (!r.ok) return null;
  return (await r.json()).find(d => d.prerelease && !d.draft && /^beta-\d+$/.test(d.tag_name)) || null;
}
async function beta() {
  const d = await betaRelease().catch(() => null); if (!d) return null;
  const files = {};
  for (const a of d.assets || []) {
    const n = a.name, f = { url: a.browser_download_url, size: a.size, name: n };
    if (/\.apk$/i.test(n)) files.android = f;
    else if (/setup.*\.exe$/i.test(n)) files.windows = f;
    else if (/portable.*\.exe$/i.test(n)) files.windowsPortable = f;
    else if (/\.dmg$/i.test(n)) files.mac = f;
    else if (/\.appimage$/i.test(n)) files.linux = f;
    else if (/unsigned.*\.ipa$/i.test(n)) files.ipa = f;
    else if (/\.ipa$/i.test(n)) files.iosSigned = f;
    else if (/\.plist$/i.test(n)) files.iosManifest = f;
  }
  if (!Object.keys(files).length) return null;   // still building
  return { version: (d.name || d.tag_name).replace(/^SpaceShip\s*/i, ''), tag: d.tag_name, published: d.published_at, page: d.html_url, files,
    ios: files.iosSigned && files.iosManifest ? 'itms-services://?action=download-manifest&url=' + encodeURIComponent(SITE + '/api/config?manifest=beta') : null };
}
async function betaManifest(res) {
  try {
    const d = await betaRelease(), a = d && (d.assets || []).find(x => /\.plist$/i.test(x.name));
    if (!a) return res.status(404).send('no beta');
    const p = await fetch(a.browser_download_url, { headers: { 'User-Agent': 'spaceship-site' } });
    if (!p.ok) return res.status(502).send('manifest unavailable');
    res.setHeader('Content-Type', 'text/xml; charset=utf-8'); res.setHeader('Cache-Control', 'public, s-maxage=300');
    return res.status(200).send(await p.text());
  } catch (e) { return res.status(502).send('github_unreachable'); }
}
