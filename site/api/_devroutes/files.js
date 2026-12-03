// /api/dev/files: the SpaceShip Dev builds (draft releases dev-N) for a signed-in admin, or a tester (dev token)
const { REPO, admin, tester, saveService, serviceToken, gh, configured, rpc, devLog, devReleases } = require('../_dev');
module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store');
  const send = (st, o) => { res.statusCode = st; res.end(JSON.stringify(o)); };
  if (!configured()) return send(503, { error: 'not_configured' });
  let tok, user;
  const s = await admin(req);
  if (s) { tok = s.t; user = { login: s.dl || s.l, github: s.gl || null, avatar: s.a, role: 'admin' }; await saveService(s); }
  else {
    const t = await tester(req); if (!t) return send(401, { error: 'sign_in' });
    tok = await serviceToken(); user = { login: t.l, name: t.n, role: t.role === 'manager' || t.role === 'owner' ? 'manager' : 'tester' };
    if (!tok) return send(200, { user, builds: [], error: 'no_service' });
  }
  devLog(user.role === 'admin' && !user.github ? user.login : '@' + user.login, user.role, 'open');
  const list = await devReleases(tok);
  const builds = list.filter(d => /^dev-\d+$/.test(d.tag_name || '')).map(d => ({
    tag: d.tag_name, name: d.name, at: d.created_at,
    files: (d.assets || []).map(a => ({ id: a.id, name: a.name, size: a.size })),
  })).sort((a, b) => +b.tag.slice(4) - +a.tag.slice(4));
  // the dev app's update window learns about the newest build from here (the drafts are private)
  // (on both servers: builds before dev-13 talk to the main server, newer ones to the dev server)
  if (builds.length) await Promise.all(['dev', 'main'].map(db => rpc('dev_set_latest', { p_tag: builds[0].tag }, db).catch(() => {})));
  send(200, { user, builds });
};
