import { CATALOG,loadCloverCatalog,checkMultiPay } from '../lib/clover-recurring-catalog.js';
export default async function handler(req,res) {
  res.setHeader('X-Robots-Tag','noindex, nofollow');
  res.setHeader('Cache-Control','public, max-age=0, s-maxage=60');
  if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'Method not allowed'});}
  const [result,multiPay]=await Promise.all([loadCloverCatalog(),checkMultiPay()]);
  // Return only known public offer metadata plus readiness, never merchant data or plan IDs.
  return res.status(200).json({status:result.status,providerStatus:result.providerStatus,checkoutEnabled:false,multiPay,
    plans:Object.fromEntries(Object.entries(CATALOG).map(([key,offer])=>[key,{...offer,matched:!!result.plans[key]}]))});
}
