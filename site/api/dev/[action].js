// /api/dev/<action>: one serverless function for the whole /dev area (Vercel's free plan allows only 12 functions).
// Each action lives in api/_devroutes/<action>.js (folders starting with "_" are not routes of their own).
const ACTIONS = ['login', 'callback', 'logout', 'files', 'download', 'coupons', 'claim', 'links', 'once', 'token', 'testers', 'mfa', 'ships', 'ios'];
const routes = {};
module.exports = async (req, res) => {
  const a = String((req.query && req.query.action) || new URL(req.url, 'http://x').pathname.split('/').pop() || '');
  if (!ACTIONS.includes(a)) { res.statusCode = 404; res.setHeader('Content-Type', 'application/json'); return res.end('{"error":"not_found"}'); }
  return (routes[a] = routes[a] || require('../_devroutes/' + a + '.js'))(req, res);
};
