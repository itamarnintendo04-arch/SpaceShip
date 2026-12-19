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
// Home-Screen gate (ONLY in this /play web copy — never in the native apps, which load www/ directly):
// /play is for iPhone/iPad ONLY. On any other device it shows "get the app" and blocks. On iOS it is
// playable only after it is added to the Home Screen and opened from there (display-mode: standalone);
// until then it shows the localized Share-sheet "Add to Home Screen" guide.
const gate = `<style id="ss-gate-css">
#ss-gate{position:fixed;inset:0;z-index:100000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;padding:28px 22px;background:#05021a;color:#eef2ff;font-family:system-ui,-apple-system,"Segoe UI",Rubik,Arial,sans-serif}
#ss-gate .ssg-logo{font-size:60px;line-height:1}
#ss-gate h2{margin:0;font-size:22px;background:linear-gradient(90deg,#06b6d4,#8b5cf6,#ec4899);-webkit-background-clip:text;background-clip:text;color:transparent}
#ss-gate p{margin:0;max-width:520px;color:#a5b4fc;line-height:1.5}
#ss-gate .ssg-steps{color:#eef2ff;font-weight:700;background:rgba(40,32,90,.6);border:1.5px solid rgba(148,130,255,.25);border-radius:16px;padding:12px 16px;max-width:520px}
#ss-gate button{font:inherit;font-weight:800;font-size:16px;color:#fff;border:0;border-radius:16px;padding:12px 22px;background:linear-gradient(135deg,#06b6d4,#8b5cf6 60%,#ec4899);box-shadow:0 6px 24px rgba(139,92,246,.45);cursor:pointer}
#ss-gate .ssg-wait{font-size:13px}
html.ss-gated,html.ss-gated body{overflow:hidden !important}
</style>
<div id="ss-gate"><div class="ssg-logo">🚀</div><h2 id="ssg-title"></h2><p id="ssg-body"></p><p class="ssg-steps" id="ssg-steps"></p><button id="ssg-install" style="display:none"></button><p class="ssg-wait" id="ssg-wait"></p></div>
<script>(function(){
  function sa(){try{return (window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true||(document.referrer||'').indexOf('android-app://')===0;}catch(e){return false;}}
  var g=document.getElementById('ss-gate');
  if(!g)return;
  var ua=navigator.userAgent||'',ios=/iphone|ipad|ipod/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  if(ios&&sa()){ if(g.parentNode)g.parentNode.removeChild(g); return; }   // iPhone, added to Home Screen → play
  document.documentElement.classList.add('ss-gated');
  try{var s=JSON.parse(localStorage.getItem('ss_settings')||'{}');if(window.I18N)I18N.set(s.lang||I18N.detect());}catch(e){}
  var T=window.t||function(k){return k;};
  function set(id,k){var el=g.querySelector(id);if(el)el.textContent=T(k);}
  try{g.setAttribute('dir',(window.I18N&&I18N.dir)||'ltr');}catch(e){}
  var btn=g.querySelector('#ssg-install');
  if(ios){
    // iPhone/iPad, not added yet → show the Add-to-Home-Screen guide
    set('#ssg-title','inst_title');set('#ssg-body','inst_body');set('#ssg-steps','inst_ios');set('#ssg-wait','inst_wait');
    if(btn)btn.style.display='none';
    if(window.matchMedia){try{matchMedia('(display-mode: standalone)').addEventListener('change',function(ev){if(ev.matches)location.reload();});}catch(e){}}
  }else{
    // any other device → /play is iPhone-only; send them to the app download
    set('#ssg-title','inst_only_title');set('#ssg-body','inst_only_body');
    var st=g.querySelector('#ssg-steps');if(st)st.style.display='none';
    var wt=g.querySelector('#ssg-wait');if(wt)wt.style.display='none';
    if(btn){btn.textContent=T('inst_get');btn.style.display='';btn.onclick=function(){location.href='https://'+(window.SS_DOMAIN||'spaceship-site.vercel.app')+'/#download';};}
  }
})();</script>`;

html = html.replace('</body>', gate + `
<script>if('serviceWorker' in navigator){addEventListener('load',function(){navigator.serviceWorker.register('sw.js').then(function(r){setInterval(function(){try{r.update();}catch(e){}},60000);}).catch(function(){});});}</script>
</body>`);
fs.writeFileSync(OUT + '/index.html', html);

console.log('play (full PWA) built:', ver, domain, '->', OUT);
