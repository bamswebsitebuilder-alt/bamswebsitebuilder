import {createHash} from 'node:crypto';
import {quoteEmail, quoteEmailAddress} from '../js/quote-email.js';

const ORIGINS = new Set(['https://www.bamswebsitebuilder.com','https://bamswebsitebuilder.com']);
const LINK_BASE = 'https://api.brevo.com/v3';
const escapeHtml = text => text.replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const code = (res, status, result) => res.status(status).json({result});
const validUid = value => typeof value === 'string' && /^[a-z\d_-]{1,128}$/i.test(value);
const keyFor = (uid, id, recipient) => {
  const hex = createHash('sha256').update(JSON.stringify([uid,id,recipient.toLowerCase()])).digest('hex');
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-4${hex.slice(13,16)}-a${hex.slice(17,20)}-${hex.slice(20,32)}`;
};

export function createQuoteEmailHandler({verify, read, fetchFn = fetch, env = process.env, now = Date.now}) {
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
    let email;
    try {
      if ((await read(token,['users',admin.uid]))?.role !== 'admin') return code(res,403,'forbidden');
      if (env.VERCEL_ENV !== 'production') return code(res,503,'preview');
      const path = ['users',clientId,'agreements',quoteId];
      const [profile, quote, acceptance] = await Promise.all([
        read(token,['users',clientId]),read(token,path),read(token,[...path,'acceptances','client'])
      ]);
      email = quoteEmail(quote);
      if (!profile || profile.role !== 'client' || profile.adminListArchived === true ||
          !quote || quote.state !== 'issued' || !(Date.parse(quote.expiresAt) > now()) || acceptance ||
          !email || quoteEmailAddress(profile.email).toLowerCase() !== email.to.toLowerCase() ||
          recipient !== email.to) return code(res,409,'quote_changed');
    } catch {return code(res,503,'quote_unavailable');}

    const apiKey = (env.BREVO_QUOTE_API_KEY || env.BREVO_API_KEY || '').trim();
    if (!apiKey) return code(res,503,'email_unavailable');
    const headers = {'api-key':apiKey,accept:'application/json'};
    const configuredSender = quoteEmailAddress(env.BREVO_QUOTE_FROM_EMAIL);
    let sender;
    try {
      const response = await fetchFn(LINK_BASE+'/senders',{headers,signal:AbortSignal.timeout(5000)});
      if (!response.ok) return code(res,503,'email_unavailable');
      const data = await response.json();
      sender = data.senders?.find(candidate => candidate.active === true && Number.isInteger(candidate.id) &&
        (configuredSender ? candidate.email?.toLowerCase() === configuredSender.toLowerCase()
          : candidate.email?.toLowerCase().endsWith('@bamswebsitebuilder.com'))) ??
        (!configuredSender ? data.senders?.find(candidate => candidate.active === true && Number.isInteger(candidate.id) &&
          candidate.email?.toLowerCase() === 'bamswebsitebuilder@gmail.com') : null);
      if (!sender) return code(res,503,'email_unavailable');
    } catch {return code(res,503,'email_unavailable');}

    try {
      const response = await fetchFn(LINK_BASE+'/smtp/email',{
        method:'POST',headers:{...headers,'Content-Type':'application/json'},signal:AbortSignal.timeout(8000),
        body:JSON.stringify({sender:{id:sender.id,name:'BAM’s Website Builder'},replyTo:{email:'bamswebsitebuilder@gmail.com'},
          to:[{email:email.to}],subject:email.subject,textContent:email.text,
          htmlContent:'<html><body><p>'+escapeHtml(email.text).replace(escapeHtml(email.link), '<a href="'+escapeHtml(email.link)+'">'+escapeHtml(email.link)+'</a>').replaceAll('\n','<br>')+'</p></body></html>',
          headers:{IdempotencyKey:keyFor(clientId,quoteId,email.to)},tags:['client-quote']})
      });
      if (response.status === 201 && typeof (await response.json()).messageId === 'string') return code(res,200,'accepted');
      if (response.status === 400 && (await response.json()).code === 'duplicate_parameter') return code(res,409,'duplicate');
      if ([401,403,429].includes(response.status)) return code(res,503,'email_unavailable');
      return code(res,502,'uncertain');
    } catch {return code(res,502,'uncertain');}
  };
}
