import test from 'node:test';
import assert from 'node:assert/strict';
import {createQuoteEmailHandler} from '../lib/quote-email-delivery.js';
import {createGmailQuoteSender,GMAIL_SENDER} from '../lib/quote-gmail.js';
import {quoteEmail,quoteEmailDraftUrl} from '../js/quote-email.js';
import {makeQuoteAttachment} from '../lib/quote-attachment-pdf.js';
import {TERMS_VERSION} from '../js/agreement-model.js';
const quote={quoteNumber:'1234567890',clientEmail:'test@example.com',state:'issued',issuedAt:'2026-12-17T15:00:00Z',expiresAt:'2040-01-01',language:'en',providerName:'BAM Website Builder',clientName:'Sample Client',projectName:'Website redesign',amount:750,paymentSchedule:'$375 to begin. $375 before launch.',scope:'Responsive website redesign. Church review before launch.',revisions:1,delivery:'After design approval.',ongoingCosts:'Hosting $49/month.',termsVersion:TERMS_VERSION,termsText:'Synthetic project terms. No real client information.'};
const req={method:'POST',headers:{origin:'https://www.bamswebsitebuilder.com',authorization:'Bearer '+'a'.repeat(120),'content-type':'application/json'},
  body:{clientId:'client',quoteId:'a'.repeat(64),recipient:quote.clientEmail}};
function fixture({identity={uid:'admin',email_verified:true},role='admin',saved=quote,accepted=null,profile={role:'client',email:quote.clientEmail},
  production=true,credentials=true,tokenStatus=200,deliveryStatus=200,scope='https://www.googleapis.com/auth/gmail.send',failSend=false,attach=makeQuoteAttachment}={}){
  const calls=[],records=new Map();
  const deliver=createGmailQuoteSender({attach,env:credentials?{GMAIL_QUOTE_CLIENT_ID:'fixture',GMAIL_QUOTE_CLIENT_SECRET:'fixture',GMAIL_QUOTE_REFRESH_TOKEN:'fixture'}:{},
    reservations:{reserve:async key=>{const old=records.get(key);if(!old)records.set(key,'pending');return old;},
      accept:async key=>records.set(key,'accepted'),release:async key=>records.delete(key)},
    fetchFn:async(url,options)=>{
      calls.push({url,options});
      if(url.endsWith('/token'))return Response.json({access_token:'fixture-token',scope},{status:tokenStatus});
      if(failSend)throw Error('timeout');
      return Response.json(deliveryStatus===200?{id:'accepted-id'}:{error:{}},{status:deliveryStatus});
    }});
  const handler=createQuoteEmailHandler({env:{VERCEL_ENV:production?'production':'preview'},verify:async()=>identity,
    read:async(token,path)=>{assert.equal(token,'a'.repeat(120));return path.at(-1)==='admin'?{role}:path.at(-1)==='client'?(path.length===2?profile:accepted):saved;},deliver});
  return {calls,records,run:async(request=req)=>{
    const res={setHeader(){},status(n){this.statusCode=n;return this;},json(body){this.body=body;return this;}};
    await handler(request,res);return [res.statusCode,res.body.result];
  }};
}
test('sends only from BAM Gmail, to the stored recipient, with a sign-in link and a separate issued PDF',async()=>{
  const f=fixture();assert.deepEqual(await f.run(),[200,'accepted']);
  const request=f.calls[1];assert.match(request.url,/users\/bamswebsitebuilder%40gmail.com\/messages\/send$/);
  const headers=Buffer.from(JSON.parse(request.options.body).raw,'base64url').toString();
  assert.ok(headers.includes('<'+GMAIL_SENDER+'>\r\nTo: test@example.com\r\n'));
  const bodyParts=headers.split('\r\n\r\n');
  const text=Buffer.from(bodyParts[2].split('\r\n\r\n')[0].split('\r\n--')[0],'base64').toString();
  assert.match(text,/Sign in/);assert.match(text,/https:\/\/www\.bamswebsitebuilder\.com\/client-portal#billing/);
  assert.doesNotMatch(text,/checkout|payment/);
  assert.match(text,/attached as a PDF/);
  assert.match(headers,/Content-Disposition: attachment; filename="BAM-Quote-1234567890.pdf"/);
  const pdf=Buffer.from(headers.split('Content-Disposition: attachment; filename="BAM-Quote-1234567890.pdf"\r\nContent-Transfer-Encoding: base64\r\n\r\n')[1].split('\r\n--')[0],'base64');
  assert.ok(pdf.subarray(0,5).equals(Buffer.from('%PDF-')));
  assert.deepEqual(await f.run(),[200,'already_sent']);
  assert.equal(f.calls.filter(m=>m.url.endsWith('/send')).length,1);
});
test('blocks non-admins, unverified users and preview sends',async()=>{
  for(const [options,expected] of [[{role:'client'},[403,'forbidden']],[{identity:{uid:'admin'}},[403,'forbidden']],[{production:false},[503,'preview']]]){
    const f=fixture(options);assert.deepEqual(await f.run(),expected);assert.equal(f.calls.length,0);
  }
});
test('blocks recipient changes, archived profiles and accepted, expired or withdrawn quotes',async()=>{
  const f=fixture();assert.deepEqual(await f.run({...req,body:{...req.body,recipient:'other@example.com'}}),[409,'quote_changed']);assert.equal(f.calls.length,0);
  for(const options of [{saved:{...quote,state:'withdrawn'}},{saved:{...quote,expiresAt:'2000-01-01'}},{accepted:{ok:true}},{profile:{role:'client',email:quote.clientEmail,adminListArchived:true}},{profile:{role:'client',email:'changed@example.com'}}]){
    const unit=fixture(options);assert.deepEqual(await unit.run(),[409,'quote_changed']);assert.equal(unit.calls.length,0);
  }
});
test('missing authorization or a rejected request allows fallback; an ambiguous send cannot be retried',async()=>{
  for(const opts of [{credentials:false},{tokenStatus:400},{scope:'https://mail.google.com/'},{deliveryStatus:403}]){
    const f=fixture(opts);assert.deepEqual(await f.run(),[503,'email_unavailable']);assert.equal(f.records.size,0);
  }
  const f=fixture({failSend:true});
  assert.deepEqual(await f.run(),[502,'uncertain']);assert.deepEqual(await f.run(),[502,'uncertain']);
  assert.equal(f.calls.filter(m=>m.url.endsWith('/send')).length,1);
});
test('Spanish email uses the Spanish portal and no recipient header injection',()=>{
  const email=quoteEmail({...quote,language:'es',clientEmail:'test+hello@example.com'});
  assert.match(email.text,/\/es\/client-portal#billing/);
  assert.match(quoteEmailDraftUrl(email),/^mailto:test%2Bhello@example.com\?subject=/);
  assert.equal(quoteEmail({...quote,clientEmail:'x@example.com\nBcc:y@example.com'}),null);
});

test('failed PDF generation never sends a message',async()=>{
  const f=fixture({attach:async()=>{throw Error('attachment failed');}});
  assert.deepEqual(await f.run(),[503,'attachment_unavailable']);
  assert.equal(f.records.size,0);
  assert.equal(f.calls.filter(m=>m.url.endsWith('/send')).length,0);
});
