// /api/alerts-manifest?app=dev|main&t=…&d=…&lang=…: the notifications page's manifest, with the game's links in start_url.
// On iPhone, notifications from a website work only from its Home Screen icon, and that icon opens in storage of its own
// (not Safari's) - so the icon itself has to carry the links from the game, or it would not know the accounts.
// copies of alerts.webmanifest and dev-alerts.webmanifest (keep in step with them)
const MAIN = {"name": "SpaceShip Alerts", "short_name": "SS Alerts", "description": "Notifications from your SpaceShip friends and party", "start_url": "/notify", "scope": "/", "display": "standalone", "background_color": "#05021a", "theme_color": "#4c1d95", "icons": [{"src": "/img/alerts-192.png", "sizes": "192x192", "type": "image/png"}, {"src": "/img/alerts-512.png", "sizes": "512x512", "type": "image/png"}, {"src": "/img/alerts-maskable.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}], "related_applications": [{"platform": "play", "id": "com.spaceship.game", "url": "https://spaceship.games.itamaros.online/"}]};
const DEV = {"name": "SpaceShip Dev Alerts", "short_name": "SS Dev Alerts", "description": "Notifications from SpaceShip Dev", "start_url": "/dev-alerts", "scope": "/dev-alerts", "display": "standalone", "background_color": "#05021a", "theme_color": "#ea580c", "icons": [{"src": "/img/dev-alerts-192.png", "sizes": "192x192", "type": "image/png"}, {"src": "/img/dev-alerts-512.png", "sizes": "512x512", "type": "image/png"}, {"src": "/img/dev-alerts-maskable.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}], "related_applications": [{"platform": "play", "id": "com.spaceship.game.dev", "url": "https://spaceship-site.vercel.app/dev"}]};
module.exports = (req, res) => {
  const q = new URL(req.url, 'http://x').searchParams, dev = q.get('app') === 'dev';
  const clean = (v, re, max) => String(v || '').slice(0, max).replace(re, '');
  const t = clean(q.get('t'), /[^A-Za-z0-9_\-,]/g, 600), d = clean(q.get('d'), /[^A-Za-z0-9_\-]/g, 80), lang = clean(q.get('lang'), /[^a-z]/g, 5);
  const m = JSON.parse(JSON.stringify(dev ? DEV : MAIN));
  const page = dev ? '/dev-alerts' : '/notify';
  // the special link: the accounts' links are in the address itself (/n/<links> or /dev-alerts/<links>), they don't run out
  const params = new URLSearchParams(); if (d) params.set('d', d); if (lang) params.set('lang', lang); params.set('home', '1');
  m.id = page; m.start_url = (t ? (dev ? '/dev-alerts/' : '/n/') + t : page) + '?' + params.toString(); m.scope = dev ? '/dev-alerts' : '/';
  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(m));
};
