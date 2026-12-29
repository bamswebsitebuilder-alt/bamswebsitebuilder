import { createHmac, timingSafeEqual, scrypt, randomBytes } from 'node:crypto';
import { promisify } from 'node:util';
const derive = promisify(scrypt);
const COOKIE='bb_movers_demo_admin';
const LOGIN='/bb-movers/admin-login';
const DASH='/bb-movers/dashboard';
const AGE=8*60*60;
const config=()=>{
 const [salt,hash,secret]=(process.env.BB_MOVERS_DEMO_ADMIN_AUTH||'').split(':');
 if(!/^[a-f0-9]{32}$/.test(salt||'')||!/^[a-f0-9]{64}$/.test(hash||'')||!/^[a-f0-9]{64}$/.test(secret||''))return null;
 return {salt,hash:Buffer.from(hash,'hex'),secret:Buffer.from(secret,'hex')};
};
const sign=(payload,cfg)=>createHmac('sha256',cfg.secret).update(payload).digest('base64url');
const safeEqual=(a,b)=>a.length===b.length&&timingSafeEqual(a,b);
function hasSession(req,cfg){
 if(!cfg)return false;
 const entry=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(COOKIE+'='));
 if(!entry)return false;
 const token=entry.slice(COOKIE.length+1);
 if(token.length>256)return false;
 const [expires,nonce,mac,extra]=token.split('.');
 if(extra||!/^\d{10}$/.test(expires||'')||!/^[a-f0-9]{32}$/.test(nonce||'')||!/^[A-Za-z0-9_-]{43}$/.test(mac||''))return false;
 const now=Math.floor(Date.now()/1000);
 if(Number(expires)<=now||Number(expires)>now+AGE+5)return false;
 return safeEqual(Buffer.from(mac),Buffer.from(sign(expires+'.'+nonce,cfg)));
}
const cookie=(value,maxAge)=>COOKIE+'='+value+'; Path=/bb-movers; Max-Age='+maxAge+'; Secure; HttpOnly; SameSite=Strict';
function redirect(res,location,status=303){res.setHeader('Location',location);return res.status(status).end();}
function sameOrigin(req){
 const origin=req.headers.origin;
 if(!origin||typeof origin!=='string')return false;
 try{const u=new URL(origin);const host=String(req.headers['x-forwarded-host']||req.headers.host||'').split(',')[0].trim();return u.protocol==='https:'&&u.host===host;}catch{return false;}
}
function fields(body){
 if(typeof body==='string')return Object.fromEntries(new URLSearchParams(body));
 if(body&&typeof body==='object'&&!Array.isArray(body))return body;
 return {};
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store, max-age=0');
 res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Vary','Cookie');
 const cfg=config();
 if(req.method==='GET'||req.method==='HEAD'){
  if(!hasSession(req,cfg))return redirect(res,LOGIN,302);
  res.setHeader('Content-Type','text/html; charset=utf-8');
  return res.status(200).send(req.method==='HEAD'?'':dashboardHtml);
 }
 if(req.method!=='POST'){res.setHeader('Allow','GET, HEAD, POST');return res.status(405).end();}
 if(!sameOrigin(req))return res.status(403).send('Access denied.');
 const data=fields(req.body);
 if(data.action==='logout'){
  res.setHeader('Set-Cookie',cookie('',0));return redirect(res,LOGIN);
 }
 if(data.action!=='login')return res.status(400).send('Invalid request.');
 if(!cfg)return redirect(res,LOGIN+'?error=unavailable');
 if(typeof data.username!=='string'||typeof data.password!=='string'||data.password.length>128||data.username.length>80)return redirect(res,LOGIN+'?error=invalid');
 const hash=await derive(data.password,cfg.salt,32);
 if(data.username.trim().toLowerCase()!=='demoadmin'||!safeEqual(hash,cfg.hash))return redirect(res,LOGIN+'?error=invalid');
 const payload=(Math.floor(Date.now()/1000)+AGE)+'.'+randomBytes(16).toString('hex');
 res.setHeader('Set-Cookie',cookie(payload+'.'+sign(payload,cfg),AGE));
 return redirect(res,DASH);
}
export const dashboardHtml = "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"robots\" content=\"noindex,nofollow\"><title>Booking Dashboard | B &amp; B Movers</title><link rel=\"icon\" href=\"/bb-movers/assets/logo.webp\"><link rel=\"stylesheet\" href=\"/bb-movers/styles.css\"><script src=\"/bb-movers/app.js\" defer></script><script src=\"/bb-movers/booking.js\" defer></script></head><body><div class=\"offer\"><a href=\"/bb-movers/pricing\">Website demo · Illustrative prices · No real moving bookings</a></div><header class=\"header\"><div class=\"wrap nav\"><a class=\"logo\" href=\"/bb-movers\" aria-label=\"B &amp; B Movers home\"><img src=\"/bb-movers/assets/logo.webp\" alt=\"B &amp; B Movers — Big Moves. Better Care.\"></a><nav class=\"nav-links\" id=\"navigation\" aria-label=\"Main navigation\"><a href=\"/bb-movers\">Home</a><a href=\"/bb-movers/services\">Services</a><a href=\"/bb-movers/pricing\">Pricing</a><a href=\"/bb-movers/about\">About</a><a href=\"/bb-movers/contact\">Contact</a><a href=\"/bb-movers/dashboard\" class=\"active\" aria-current=\"page\">Dashboard</a></nav><a class=\"btn\" href=\"/bb-movers/book\">Book a Move</a><button class=\"menu-toggle\" type=\"button\" aria-label=\"Open navigation\" aria-controls=\"navigation\" aria-expanded=\"false\"><span></span><span></span><span></span></button></div></header><main><div class=\"page-hero\"><div class=\"wrap\"><h1>Booking dashboard</h1><p>Demo admin workspace. Review and manage fictional moving requests.</p></div></div><section class=\"page-section\"><div class=\"wrap\"><div class=\"note\">This admin dashboard contains fictional sample bookings only. <a class=\"link\" href=\"/bb-movers/book\">Create a sample booking</a>. Status changes and new sample bookings are saved only in this browser. No actual reservations or notifications are sent.</div><div class=\"admin-counts\" id=\"admin-counts\"></div><div class=\"admin-toolbar dashboard-actions\"><form method=\"post\" action=\"/bb-movers/admin/session\"><input type=\"hidden\" name=\"action\" value=\"logout\"><button class=\"btn outline\" type=\"submit\">Sign Out</button></form></div><div class=\"admin-toolbar\"><h2 style=\"font-size:1.6rem\">Moving requests</h2><div class=\"buttons\" style=\"width:auto\"><label for=\"status-filter\" class=\"fineprint\" style=\"align-self:center\">Filter</label><select id=\"status-filter\"><option value=\"all\">All requests</option><option value=\"pending\">Pending</option><option value=\"confirmed\">Confirmed</option><option value=\"completed\">Completed</option><option value=\"declined\">Declined</option></select><button id=\"refresh-bookings\" class=\"btn outline\" type=\"button\">Refresh</button></div></div><div id=\"admin-message\" role=\"status\" class=\"note\">Loading sample requests…</div><div class=\"booking-list\" id=\"booking-list\"></div></div></section></main><footer class=\"footer\"><div class=\"wrap\"><div class=\"footer-main\"><div class=\"footer-brand\"><img src=\"/bb-movers/assets/logo.webp\" alt=\"B &amp; B Movers\"><p style=\"margin-top:12px\">Big Moves. Better Care.</p><p>Moving services in the Tampa Bay area.</p></div><div><h3>Explore</h3><div class=\"footer-links\"><a href=\"/bb-movers/services\">Moving services</a><a href=\"/bb-movers/pricing\">Pricing</a><a href=\"/bb-movers/quote\">Estimate calculator</a><a href=\"/bb-movers/book\">Book a move</a><a href=\"/bb-movers/about\">About us</a><a href=\"/bb-movers/admin-login\">Admin Login</a></div></div><div><h3>Service areas</h3><div class=\"footer-links\"><span>Tampa</span><span>Clearwater</span><span>Largo</span><span>St. Petersburg</span><a href=\"/bb-movers/contact\">Contact &amp; booking</a></div></div></div><div class=\"footer-bottom\"><span>© <span id=\"year\"></span> B &amp; B Movers</span><span>Website demo by BAM’s Website Builder™ · Not an operating moving service.</span></div></div></footer><script>document.getElementById(\"year\").textContent=new Date().getFullYear()</script></body></html>";
