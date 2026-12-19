// Copies the game (www/) to the website as the FULL installable web app (PWA): https://<site>/play
// Unlike /demo (10 levels, no account), this is the COMPLETE game - online, accounts, shop, everything.
// It ships a service worker that always loads the newest build when online and still works offline,
// so once it is added to the Home Screen it "updates by itself". Relative asset paths keep it under /play.
// Run after changing the game:  node scripts/site-play.mjs
import fs from 'fs';

const SRC = 'www', OUT = 'site/play';
fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(SRC, OUT, { recursive: true });

// version.js: the full game (no SS_DEMO), pointing at the live site. Keep the SS_VERSION that the CI
// wrote into www/js/version.js, so /play shows the same version number as the native app build.
let ver = 'web';
try { const m = /SS_VERSION\s*=\s*'([^']*)'/.exec(fs.readFileSync('www/js/version.js', 'utf8')); if (m && m[1]) ver = m[1]; } catch (e) {}
const domain = (process.env.IOS_ASSOCIATED_DOMAIN || 'spaceship-site.vercel.app').trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
fs.writeFileSync(OUT + '/js/version.js', `window.SS_VERSION = '${ver}'; window.SS_DOMAIN = '${domain}';\n`);

// An installable manifest scoped to /play (relative start_url/scope + icon).
fs.writeFileSync(OUT + '/manifest.webmanifest', JSON.stringify({
  name: 'SpaceShip', short_name: 'SpaceShip', start_url: '.', scope: '.',
  display: 'standalone', orientation: 'portrait',
  background_color: '#05021a', theme_color: '#05021a',
  icons: [
    { src: 'icon.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: 'icon.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
}) + '\n');

// Service worker: network-first for same-origin GETs (always the newest build when online), cache
// fallback when offline. Cross-origin requests (Supabase and friends) are left untouched so live data
// is never served stale.
fs.writeFileSync(OUT + '/sw.js', `const CACHE = 'ss-play';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  let url; try { url = new URL(req.url); } catch (er) { return; }
  if (url.origin !== self.location.origin) return;
  e.respondWith(fetch(req).then(res => {
    if (res && res.status === 200 && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {}); }
    return res;
  }).catch(() => caches.match(req).then(r => r || (req.mode === 'navigate' ? caches.match('./index.html') : undefined))));
});
`);

// index.html: iOS standalone meta tags + register the service worker (only in this web copy, never in
// the native apps). The manifest link stays (the demo removes it; the full PWA keeps it).
let html = fs.readFileSync(OUT + '/index.html', 'utf8');
html = html.replace('<meta charset="utf-8">', `<meta charset="utf-8">
<meta name="robots" content="noindex">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="SpaceShip">
<link rel="apple-touch-icon" href="icon.png">`);
html = html.replace('</body>', `<script>if('serviceWorker' in navigator){addEventListener('load',function(){navigator.serviceWorker.register('sw.js').then(function(r){setInterval(function(){try{r.update();}catch(e){}},60000);}).catch(function(){});});}</script>
</body>`);
fs.writeFileSync(OUT + '/index.html', html);

console.log('play (full PWA) built:', ver, domain, '->', OUT);
