// Copies the game (www/) to the website as the SpaceShip TV web build: https://<site>/tv
// The full game, on the DEV server, in TV mode (window.SS_TV + SS_DEV): remote-friendly menus and QR sign-in, so a
// smart TV without Android (e.g. VIDAA / Hisense) can play it in its own browser, opened from /dev. Private: the dev
// gate still needs an approved account, like the other dev builds.
// Run after changing the game:  node scripts/tv-web.mjs
import fs from 'fs';
const MAIN = 'https://unpzeskbzovolyqsqzna.supabase.co', DEV = 'https://blbossglibbqqsbucqov.supabase.co';
const MAIN_KEY = 'sb_publishable_iuaATuSyhRd65ZjNdx3Opg_w1KxQdQc', DEV_KEY = 'sb_publishable_f2U05M-tPoKxgiQPXo26pg_5HZzXDBU';

fs.rmSync('site/tv', { recursive: true, force: true });
fs.cpSync('www', 'site/tv', { recursive: true });
fs.writeFileSync('site/tv/js/version.js', "window.SS_VERSION = 'dev-web'; window.SS_DEV = true; window.SS_TV = true; window.SS_DOMAIN = 'spaceship-site.vercel.app';\n");
// point the browser build at the dev server (separate players, free coins) — same rewrite as scripts/dev-mark.mjs
let cfg = fs.readFileSync('site/tv/js/config.js', 'utf8');
cfg = cfg.split(MAIN).join(DEV).split(MAIN_KEY).join(DEV_KEY);
fs.writeFileSync('site/tv/js/config.js', cfg);
// not for search engines, not an installable copy
let html = fs.readFileSync('site/tv/index.html', 'utf8');
html = html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="robots" content="noindex">').replace(/<link rel="manifest"[^>]*>\n?/, '').replace('<title>SpaceShip</title>', '<title>SpaceShip TV</title>');
fs.writeFileSync('site/tv/index.html', html);
fs.rmSync('site/tv/manifest.webmanifest', { force: true });
console.log('TV web build copied:', fs.readdirSync('site/tv').join(' '));
