// Copies the game (www/) to the website as the browser demo: https://<site>/demo
// The demo is the same game with window.SS_DEMO = true (offline, the first 10 levels, 5 ships, no shop; the rest says FULL VERSION).
// Run after changing the game:  node scripts/site-demo.mjs
import fs from 'fs';
fs.rmSync('site/demo', { recursive: true, force: true });
fs.cpSync('www', 'site/demo', { recursive: true });
fs.writeFileSync('site/demo/js/version.js', "window.SS_VERSION = 'demo'; window.SS_DEMO = true; window.SS_DOMAIN = 'spaceship-site.vercel.app';\n");
// not for search engines / not an installable copy of the game
let html = fs.readFileSync('site/demo/index.html', 'utf8');
html = html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="robots" content="noindex">').replace(/<link rel="manifest"[^>]*>\n?/, '').replace('<title>SpaceShip</title>', '<title>SpaceShip – Demo</title>');
fs.writeFileSync('site/demo/index.html', html);
fs.rmSync('site/demo/manifest.webmanifest', { force: true });
console.log('demo copied:', fs.readdirSync('site/demo').join(' '));
