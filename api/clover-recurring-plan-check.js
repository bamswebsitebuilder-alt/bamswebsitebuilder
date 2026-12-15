import { timingSafeEqual } from 'node:crypto';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (req.method !== 'GET') return res.status(405).json({error:'Method not allowed'});
  const secret = process.env.CLOVER_RELEASE_CHECK_TOKEN;
  const supplied = req.headers.authorization;
  if (!secret || typeof supplied !== 'string') return res.status(404).end();
  const expected = Buffer.from('Bearer ' + secret);
  const actual = Buffer.from(supplied);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return res.status(404).end();
  const merchant = process.env.CLOVER_MERCHANT_ID;
  const token = process.env.CLOVER_RECURRING_API_TOKEN;
  if (!merchant || !token) return res.status(503).json({error:'Clover credentials unavailable'});
  const production = process.env.VERCEL_ENV === 'production';
  const host = production ? 'https://api.clover.com' : 'https://apisandbox.dev.clover.com';
  try {
    const upstream = await fetch(host + '/recurring/v1/plans?limit=100&offset=0', {
      method:'GET', redirect:'error', signal:AbortSignal.timeout(10000),
      headers:{Authorization:'Bearer '+token,'X-Clover-Merchant-Id':merchant,'User-Agent':'BamsWebsiteBuilder/1.0',Accept:'application/json'}
    });
    if (!upstream.ok) return res.status(502).json({error:'Clover plan lookup failed',upstreamStatus:upstream.status});
    const data = await upstream.json();
    const plans = Array.isArray(data) ? data : (data.elements ?? data.plans ?? data.data);
    if (!Array.isArray(plans)) return res.status(502).json({error:'Unrecognized plan response'});
    return res.status(200).json({environment:production?'production':'sandbox',plans:plans.map(p=>({id:p.id,name:p.name,amount:p.amount,active:p.active,interval:p.interval,intervalCount:p.intervalCount}))});
  } catch {
    return res.status(502).json({error:'Clover plan lookup unavailable'});
  }
}
