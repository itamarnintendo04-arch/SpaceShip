// SpaceShip TV: the private Android TV / Google TV build. Run AFTER scripts/dev-mark.mjs — it keeps the dev server
// and free coins, and only changes what makes it a separate TV app: its own id/name/scheme, window.SS_TV = true
// (QR pairing + remote navigation turn on), and the APK file name. Never committed back.
import { readFileSync, writeFileSync } from 'fs';
const N = process.env.DEV_N || '0', DOMAIN = process.env.SS_DOMAIN || 'spaceship-site.vercel.app';
const edit = (f, fn) => writeFileSync(f, fn(readFileSync(f, 'utf8')));

// keep SS_DEV (dev server, events, free coins) and add SS_TV
writeFileSync('www/js/version.js', `window.SS_VERSION = 'dev-${N}'; window.SS_DEV = true; window.SS_TV = true; window.SS_DOMAIN = '${DOMAIN}';\n`);

edit('capacitor.config.json', s => { const c = JSON.parse(s); c.appId = 'com.spaceship.game.tv'; c.appName = 'SpaceShip TV'; return JSON.stringify(c, null, 2); });
edit('package.json', s => {
  const p = JSON.parse(s); p.name = 'spaceship-tv';
  const b = p.build; b.appId = 'com.spaceship.game.tv'; b.productName = 'SpaceShip TV';
  return JSON.stringify(p, null, 2);
});
// the pairing deep link comes back to the TV app
for (const f of ['www/js/config.js']) edit(f, s => s.split('com.spaceship.game.dev://oauth').join('com.spaceship.game.tv://oauth'));
console.log('SpaceShip TV', N);
