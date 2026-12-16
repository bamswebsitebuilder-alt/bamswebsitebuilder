// Server-only catalog. The plan name, price and frequency are pinned to the owner's published offer.
// No customer data or provider credentials are returned by the public status endpoint.
export const CATALOG = Object.freeze({
  starter: {name:'Starter Website Package', amount:2499, cycles:12},
  business: {name:'Business Website Package', amount:4499, cycles:12},
  premium: {name:'Premium Website Package', amount:7499, cycles:12},
  hosting: {name:'Website Hosting', amount:3900, cycles:null},
  hostingMaintenance: {name:'Hosting & Maintenance', amount:4900, cycles:null}
});
const normalized = value => String(value ?? '').trim().replace(/\s+/g,' ').toLowerCase();
export function matchCatalog(rows) {
  return Object.fromEntries(Object.entries(CATALOG).map(([key,expected])=>{
    const matches=rows.filter(p=>normalized(p.name)===normalized(expected.name) &&
      p.active===true && p.amount===expected.amount && p.interval==='MONTH' && p.intervalCount===1 &&
      typeof p.id==='string' && /^[A-Za-z0-9_-]{8,80}$/.test(p.id));
    return [key,matches.length===1?{...expected,id:matches[0].id}:null];
  }));
}
export async function loadCloverCatalog() {
  const merchant=process.env.CLOVER_MERCHANT_ID;
  const token=process.env.CLOVER_RECURRING_API_TOKEN;
  if(process.env.VERCEL_ENV!=='production'||!merchant||!token) return {status:'configuration-unavailable',plans:{}};
  try {
    const response=await fetch('https://api.clover.com/recurring/v1/plans?limit=100&offset=0',{
      headers:{Authorization:'Bearer '+token,'X-Clover-Merchant-Id':merchant,'User-Agent':'BAMWebsiteBuilder/1.0',Accept:'application/json'}, redirect:'error',signal:AbortSignal.timeout(10000)
    });
    if(!response.ok) return {status:'provider-rejected',providerStatus:response.status,plans:{}};
    const data=await response.json();
    const rows=Array.isArray(data)?data:data.elements??data.plans??data.data;
    if(!Array.isArray(rows))return {status:'unexpected-response',plans:{}};
    const plans=matchCatalog(rows);
    return {status:Object.values(plans).every(Boolean)?'matched':'incomplete',plans};
  } catch {return {status:'provider-unavailable',plans:{}};}
}

export async function checkMultiPay() {
  const merchant=process.env.CLOVER_MERCHANT_ID;
  const token=process.env.CLOVER_RECURRING_API_TOKEN;
  if(process.env.VERCEL_ENV!=='production'||!merchant||!token) return 'unknown';
  try {
    const r=await fetch('https://api.clover.com/v3/merchants/'+encodeURIComponent(merchant)+'/gateway',{
      headers:{Authorization:'Bearer '+token, 'User-Agent':'BAMWebsiteBuilder/1.0', Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(8000)
    });
    if(!r.ok)return 'unknown';
    const data=await r.json();
    return data.supportsMultiPayToken===true?'enabled':data.supportsMultiPayToken===false?'disabled':'unknown';
  }catch{return 'unknown';}
}
