import {quoteEmail, quoteEmailAddress} from '../js/quote-email.js';

const ORIGINS = new Set(['https://www.bamswebsitebuilder.com','https://bamswebsitebuilder.com']);
const code = (res, status, result) => res.status(status).json({result});
const validUid = value => typeof value === 'string' && /^[a-z\d_-]{1,128}$/i.test(value);
export function createQuoteEmailHandler({verify, read, deliver, env = process.env, now = Date.now}) {
  return async (req,res) => {
    res.setHeader('Cache-Control','private, no-store');
    res.setHeader('X-Robots-Tag','noindex');
    if (req.method !== 'POST') {res.setHeader('Allow','POST');return code(res,405,'method');}
    if (!ORIGINS.has(req.headers.origin) || !/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) return code(res,403,'forbidden');
    const header = req.headers.authorization;
    if (typeof header !== 'string' || !/^Bearer [a-z\d._-]{100,8192}$/i.test(header)) return code(res,401,'sign_in');
    let body = req.body;
    try {if(typeof body === 'string') body=JSON.parse(body);} catch {return code(res,400,'invalid');}
    const {clientId, quoteId, recipient} = body || {};
    if (!validUid(clientId) || typeof quoteId !== 'string' || !/^[a-f0-9]{64}$/.test(quoteId) ||
        !quoteEmailAddress(recipient)) return code(res,400,'invalid');
    const token = header.slice(7);
    let admin;
    try {admin = await verify(token);} catch {return code(res,401,'sign_in');}
    if (admin?.email_verified !== true || !validUid(admin?.uid)) return code(res,403,'forbidden');
    let email,quote;
    try {
      if ((await read(token,['users',admin.uid]))?.role !== 'admin') return code(res,403,'forbidden');
      if (env.VERCEL_ENV !== 'production') return code(res,503,'preview');
      const path = ['users',clientId,'agreements',quoteId];
      const [profile, issued, acceptance] = await Promise.all([
        read(token,['users',clientId]),read(token,path),read(token,[...path,'acceptances','client'])
      ]);
      quote=issued;
      email = quoteEmail(quote,{attachment:true});
      if (!profile || profile.role !== 'client' || profile.adminListArchived === true ||
          !quote || quote.state !== 'issued' || !(Date.parse(quote.expiresAt) > now()) || acceptance ||
          !email || quoteEmailAddress(profile.email).toLowerCase() !== email.to.toLowerCase() ||
          recipient !== email.to) return code(res,409,'quote_changed');
    } catch {return code(res,503,'quote_unavailable');}

    const result=await deliver({clientId,quoteId,email,quote});
    return code(res,['accepted','already_sent'].includes(result)?200:result==='email_unavailable'||result==='attachment_unavailable'?503:502,result);
  };
}
