// SpaceShip Beta: turns this checkout into the public beta app before a build (never committed back).
// Its own app id, name, link scheme and BETA icon on every device, so it installs next to the regular game,
// but on the regular server with the regular accounts. www/js/version.js (with window.SS_BETA) is written by beta.yml.
import { readFileSync, writeFileSync, copyFileSync, existsSync } from 'fs';
const ID = 'com.spaceship.game.beta';
const edit = (f, fn) => writeFileSync(f, fn(readFileSync(f, 'utf8')));
edit('capacitor.config.json', s => { const c = JSON.parse(s); c.appId = ID; c.appName = 'SpaceShip Beta'; return JSON.stringify(c, null, 2); });
edit('package.json', s => {
  const p = JSON.parse(s); p.name = 'spaceship-beta';
  const b = p.build; b.appId = ID; b.productName = 'SpaceShip Beta';
  for (const k of ['nsis', 'portable', 'mac', 'linux']) if (b[k] && b[k].artifactName) b[k].artifactName = b[k].artifactName.replace(/^SpaceShip-/, 'SpaceShip-Beta-');
  return JSON.stringify(p, null, 2);
});
// sign-in links come back to the beta app, not the regular one
for (const f of ['www/js/config.js', 'electron/main.js']) edit(f, s => s.split('com.spaceship.game://oauth').join(ID + '://oauth'));
// the BETA icon (assets/beta) instead of the regular one
for (const n of ['icon-only.png', 'icon-foreground.png', 'icon-background.png']) if (existsSync('assets/beta/' + n)) copyFileSync('assets/beta/' + n, 'assets/' + n);
console.log('SpaceShip Beta');
