// POST target for the "save sign-in" form on /key.
// IMPORTANT: this does NOT read, log or store the posted username/password. Its only job is to be a
// real top-level navigation so the browser's own password manager offers "Save password?". It then
// returns a friendly page with a button that re-opens the SpaceShip app.
module.exports = (req, res) => {
  const q = req.query || {};
  let app = String(q.app || 'com.spaceship.game').trim();
  if (!/^com\.spaceship\.game(\.dev|\.beta)?$/.test(app)) app = 'com.spaceship.game';
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.status(200).send(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex"><title>Saved — SpaceShip</title>
<meta name="theme-color" content="#05021a">
<link rel="icon" href="/img/icon-256.png"><link rel="stylesheet" href="/style.css">
<style>.kp{min-height:100vh;display:grid;place-items:center;padding:24px 16px;text-align:center}
.kc{width:min(440px,100%);padding:28px 20px;border-radius:18px;background:#120a2e;border:1px solid #22d3ee}
.kc .btn{display:inline-block;width:100%;margin-top:12px}
.kc p{color:#a3a3c2;line-height:1.6}</style></head>
<body><main class="kp"><div class="kc">
<img src="/img/icon-256.png" alt="" width="76" height="76" style="border-radius:20px">
<h1>&#9989; Saved on this device</h1>
<p>If your phone asked &ldquo;Save password?&rdquo;, tap <b>Save</b>. Next time, SpaceShip can sign you in with your saved password.</p>
<a class="btn primary" href="${app}://key?done=1">&larr; Back to SpaceShip</a>
</div></main></body></html>`);
};
