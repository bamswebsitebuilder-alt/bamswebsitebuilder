import test from 'node:test';
import assert from 'node:assert/strict';
import {createQuoteEmailHandler} from '../lib/quote-email-delivery.js';
import {quoteEmail,quoteEmailDraftUrl} from '../js/quote-email.js';

const quote = {quoteNumber:'1234567890',clientEmail:'test@example.com',state:'issued',expiresAt:'2040-01-01',language:'en',amount:750};
const req = {method:'POST', headers:{origin:'https://www.bamswebsitebuilder.com',authorization:'Bearer '+'a'.repeat(120),'content-type':'application/json'},
  body:{clientId:'client',quoteId:'a'.repeat(64),recipient:quote.clientEmail}};
function fixture({identity={uid:'admin',email_verified:true},role='admin',saved=quote,accepted=null,profile={role:'client',email:quote.clientEmail},
  production=true,senderStatus=200,deliveryStatus=201,deliveryCode,failSend=false}={}){
  const calls=[];
  const handler=createQuoteEmailHandler({env:{BREVO_API_KEY:'synthetic',VERCEL_ENV:production?'production':'preview'},verify:async()=>identity,
    read:async(token,path)=>{assert.equal(token,'a'.repeat(120));return path.at(-1)==='admin'?{role}:path.at(-1)==='client'?(path.length===2?profile:accepted):saved;},
    fetchFn:async(url,options)=>{
      calls.push({url,options});
      if(url.endsWith('/senders'))return Response.json({senders:[{active:true,id:15,email:'team@bamswebsitebuilder.com'}]},{status:senderStatus});
      if(failSend)throw Error('timeout');
      return Response.json(deliveryStatus===201?{messageId:'fake'}:{code:deliveryCode},{status:deliveryStatus});
    }});
  return {calls,run:async(request=req)=>{
    const res={setHeader(){},status(n){this.statusCode=n;return this;},json(body){this.body=body;return this;}};
    await handler(request,res);return [res.statusCode,res.body.result];
  }};
}
test('uses the stored recipient and sends only a portal link, not contract or payment details',async()=>{
  const f=fixture();assert.deepEqual(await f.run(),[200,'accepted']);assert.deepEqual(await f.run(),[200,'accepted']);
  const sent=JSON.parse(f.calls[1].options.body);
  assert.equal(sent.to[0].email,quote.clientEmail);
  assert.equal(sent.sender.id,15);
  assert.match(sent.textContent,/https:\/\/www\.bamswebsitebuilder\.com\/client-portal#billing/);
  assert.ok(sent.htmlContent.includes('<a href="https://www.bamswebsitebuilder.com/client-portal#billing">'));
  assert.doesNotMatch(sent.textContent,/750|checkout/);
  assert.equal(sent.headers.IdempotencyKey,JSON.parse(f.calls[3].options.body).headers.IdempotencyKey);
});
test('blocks non-admins, unverified users and preview sends',async()=>{
  for(const [options,expected] of [[{role:'client'},[403,'forbidden']],[{identity:{uid:'admin'}},[403,'forbidden']],[{production:false},[503,'preview']]]){
    const f=fixture(options);assert.deepEqual(await f.run(),expected);assert.equal(f.calls.length,0);
  }
});
test('blocks changed recipients, archived profiles, accepted, expired or withdrawn quotes',async()=>{
  const f=fixture();assert.deepEqual(await f.run({...req,body:{...req.body,recipient:'other@example.com'}}),[409,'quote_changed']);assert.equal(f.calls.length,0);
  for(const options of [{saved:{...quote,state:'withdrawn'}},{saved:{...quote,expiresAt:'2000-01-01'}},{accepted:{ok:true}},{profile:{role:'client',email:quote.clientEmail,adminListArchived:true}},{profile:{role:'client',email:'changed@example.com'}}]){
    const unit=fixture(options);assert.deepEqual(await unit.run(),[409,'quote_changed']);assert.equal(unit.calls.length,0);
  }
});
test('distinguishes a rejected connection from unconfirmed or duplicate submissions',async()=>{
  for(const [options,expected] of [[{senderStatus:401},[503,'email_unavailable']],[{failSend:true},[502,'uncertain']],[{deliveryStatus:400,deliveryCode:'duplicate_parameter'},[409,'duplicate']]]){
    const f=fixture(options);assert.deepEqual(await f.run(),expected);
  }
});
test('Spanish draft uses the localized portal; mailto escapes address and body',()=>{
  const mail=quoteEmail({...quote,language:'es',clientEmail:'test+hello@example.com'});
  assert.match(mail.text,/\/es\/client-portal#billing/);
  assert.match(quoteEmailDraftUrl(mail),/^mailto:test%2Bhello@example.com\?subject=/);
  assert.equal(quoteEmail({...quote,clientEmail:'x@example.com\nBcc:y@example.com'}),null);
});
