// Over-the-air (OTA) update endpoint for the native apps.
// @capgo/capacitor-updater runs in auto-update mode and POSTs here on launch/resume. We answer with the
// newest web bundle (SpaceShip-www-<version>.zip, attached to the latest GitHub release) when it is newer
// than the bundle the app is already running; the plugin downloads it and applies it on the next launch.
//
// This keeps OTA updates within the app stores' rules: only the web assets (HTML/JS/CSS) are swapped — the
// native shell and its permissions never change. No user data is stored or forwarded here; Capgo's own cloud
// stats are disabled in capacitor.config.json (statsUrl: "").
const REPO = 'itamarnintendo04-arch/SpaceShip';

// "1.1.135" > "1.1.134". Returns 1 / 0 / -1.
function cmp(a, b) {
  const x = String(a).split('.').map(n => parseInt(n, 10) || 0);
  const y = String(b).split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d < 0 ? -1 : 1; }
  return 0;
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS'); res.setHeader('Access-Control-Allow-Headers', 'content-type'); return res.status(204).end(); }

  // what the device is already running (Capgo sends both the built-in app version and the current bundle version)
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  body = body || {};
  const current = String(body.version_name && body.version_name !== 'builtin' ? body.version_name : (body.version_build || body.version_code || '0'));

  const noUpdate = (msg) => res.status(200).send(JSON.stringify({ message: msg || 'up_to_date' }));

  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`,
      { headers: { 'User-Agent': 'spaceship-ota', Accept: 'application/vnd.github+json' } });
    if (!r.ok) return noUpdate('no_release');
    const d = await r.json();
    const version = (d.name || d.tag_name || '').replace(/^SpaceShip\s*/i, '').trim();
    const asset = (d.assets || []).find(a => /^SpaceShip-www-.*\.zip$/i.test(a.name));
    if (!version || !asset) return noUpdate('no_bundle');
    if (cmp(version, current) <= 0) return noUpdate('up_to_date');
    // newer web bundle available → tell the plugin to download it
    return res.status(200).send(JSON.stringify({ version, url: asset.browser_download_url }));
  } catch (e) {
    return noUpdate('unreachable');
  }
};
