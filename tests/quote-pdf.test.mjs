import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createQuotePdfHandler} from '../lib/quote-pdf-handler.js';
import {makeIssuedQuotePdf} from '../lib/issued-quote-pdf.js';
import {makeQuoteAttachment} from '../lib/quote-attachment-pdf.js';
import {TERMS_VERSION, ACCEPTANCE_STATEMENT} from '../js/agreement-model.js';

const clientId='synthetic-client', quoteId='d'.repeat(64), token='T'.repeat(150);
const facts={quoteNumber:'90001',providerName:'BAM’s Website Builder',clientName:'Sample Review Client',clientEmail:'sample@example.com',
  projectName:'Website project for sample review',scope:'Home, About, and Contact. Mobile and desktop review.',
  paymentSchedule:'$375 to begin; $375 after the final review.',delivery:'Four weeks after project start.',revisions:1,amount:750,
  ongoingCosts:'$49/month for hosting and maintenance. Domain renewal billed separately.',variations:'None.',termsVersion:TERMS_VERSION,
  termsText:'Sample terms. No purchase or acceptance is requested.\n\nThese are synthetic project terms.',
  issuedAt:'2026-12-17T14:53:08.000Z',expiresAt:'2030-12-31T14:53:08.000Z',state:'issued',language:'en'};
const acceptance={clientUid:clientId,quoteId,termsVersion:TERMS_VERSION,name:'Sample Client',
  email:'sample@example.com',statement:ACCEPTANCE_STATEMENT,acceptedAt:'2026-12-17T15:05:00.000Z'};
const good={method:'POST', headers:{origin:'https://www.bamswebsitebuilder.com',authorization:'Bearer '+token,'content-type':'application/json'},body:{clientId,quoteId}};
function setup(override={}){
  const calls=[];
  const deps={
    verify:async t=>{calls.push(['verify',t]);return {uid:'admin',email_verified:true};},
    read:async(t,path)=>{calls.push(['read',t,path]);return path.length===2?{role:'admin'}:path.length===4?facts:acceptance;},
    generate:async(q,a)=>{calls.push(['generate',q,a]);return Buffer.from('%PDF-test');},
    env:{VERCEL_ENV:'production'},...override
  };
  const handler=createQuotePdfHandler(deps);
  return {calls,async run(request=good){const headers={};const res={
    setHeader(k,v){headers[k]=v;},status(status){this.statusCode=status;return this;},
    json(body){this.body=body;return this;},send(body){this.body=body;return this;}
  };await handler(request,res);return {...res,headers};}};
}
test('exact issued quote and acceptance produce a private PDF attachment',async()=>{
  const t=setup(),r=await t.run();
  assert.equal(r.statusCode,200);
  assert.equal(r.headers['Content-Type'],'application/pdf');
  assert.equal(r.headers['Content-Disposition'],'attachment; filename="BAM-Quote-90001.pdf"');
  assert.equal(r.headers['Cache-Control'],'private, no-store');
  assert.deepEqual(t.calls.slice(1,4),[
    ['read',token,['users','admin']],
    ['read',token,['users',clientId,'agreements',quoteId]],
    ['read',token,['users',clientId,'agreements',quoteId,'acceptances','client']]
  ]);
  assert.deepEqual(t.calls.at(-1),['generate',facts,acceptance]);
});
test('anonymous, invalid tokens and unverified identities never read quote records',async()=>{
  for(const [override,request,code] of [
    [{},{...good,headers:{...good.headers,authorization:undefined}},401],
    [{verify:async()=>{throw Error('invalid token');}},good,401],
    [{verify:async()=>({uid:'admin',email_verified:false})},good,403]
  ]){
    const t=setup(override);assert.equal((await t.run(request)).statusCode,code);
    assert.ok(!t.calls.some(x=>x[0]==='read'||x[0]==='generate'));
  }
});
test('clients cannot invoke this administrator-only download route',async()=>{
  const t=setup({read:async(_token,path)=>{assert.deepEqual(path,['users','admin']);return {role:'client'};}});
  assert.equal((await t.run()).statusCode,403);
  assert.ok(!t.calls.some(x=>x[0]==='generate'));
});
test('preview, foreign origin, GET and arbitrary payloads fail closed',async()=>{
  const preview=setup({env:{VERCEL_ENV:'preview'}});
  assert.equal((await preview.run()).statusCode,503);
  assert.deepEqual(preview.calls,[]);
  for(const [request,code] of [
    [{...good,method:'GET'},405],
    [{...good,headers:{...good.headers,origin:'https://different.example.com'}},403],
    [{...good,body:{...good.body,amount:1}},400],
    [{...good,body:{...good.body,quoteId:'wrong/path'}},400]
  ]){
    const t=setup();assert.equal((await t.run(request)).statusCode,code);assert.deepEqual(t.calls,[]);
  }
});
test('missing quote, inconsistent acceptance, and PDF errors fail without PDF response',async()=>{
  for(const [override,code] of [
    [{read:async(_t,p)=>p.length===2?{role:'admin'}:null},404],
    [{read:async(_t,p)=>p.length===2?{role:'admin'}:p.length===4?facts:{...acceptance,clientUid:'someone-else'}},409],
    [{generate:async()=>Buffer.from('<html>error</html>')},503]
  ]){
    const r=await setup(override).run();assert.equal(r.statusCode,code);assert.ok(!r.headers['Content-Disposition']);
  }
});
test('renderer generates genuine English and Spanish PDFs, including past quotes',async()=>{
  for(const [q,a,label] of [
    [facts,acceptance,'en-accepted'],
    [{...facts,state:'withdrawn',language:'es',scope:'Inicio, información y contacto.'},null,'es-withdrawn'],
    [{...facts,expiresAt:'2026-12-17T14:53:09.000Z'},null,'en-expired'],
  ]){
    const pdf=await makeIssuedQuotePdf(q,a);
    assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
    assert.ok(pdf.length>2000);
    if(process.env.QUOTE_PDF_QA_DIR) await writeFile(process.env.QUOTE_PDF_QA_DIR+'/'+label+'.pdf',pdf);
  }
});

test('email attachments use the branded PDF layout and preserve the exact quote',async()=>{
  for(const quote of [facts,{...facts,language:'es',scope:'Detalles del alcance. '.repeat(400),paymentSchedule:'Calendario de pagos. '.repeat(100)}]){
    const original=JSON.stringify(quote);
    const attachment=await makeQuoteAttachment(quote,'https://www.bamswebsitebuilder.com/client-portal#billing');
    assert.equal(attachment.filename,'BAM-Quote-90001.pdf');
    assert.equal(attachment.data.subarray(0,5).toString(),'%PDF-');
    assert.ok(attachment.data.includes(Buffer.from('/Subtype /Image')));
    assert.ok(attachment.data.length<2000000);
    assert.equal(JSON.stringify(quote),original);
  }
});
