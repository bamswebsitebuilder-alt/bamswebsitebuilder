import test from 'node:test';
import assert from 'node:assert/strict';
import {selectBroadcast, createFacebookLiveHandler} from '../lib/saint-john-facebook.js';
const pageId = '329942473756926';
const json = (body,status=200) => new Response(JSON.stringify(body),{status});
const broadcast = (id,status,date) => ({id,status,creation_time:date,title:'Saint John worship',video:{id}});
async function run({env={},page={id:pageId},items=[],failure=false}={}) {
  const calls=[];
  const handler=createFacebookLiveHandler({env,fetchFn:async(url,options)=>{
    calls.push({url,options});
    if(failure)return json({error:{}},401);
    return json(url.includes('/me?')?page:{data:items});
  }});
  const response={code:200,headers:{},setHeader(k,v){this.headers[k]=v;},status(c){this.code=c;return this;},json(d){this.body=d;return this;}};
  await handler({method:'GET'},response);
  return {response,calls};
}
test('an actual live service takes priority over newer recorded items',()=>{
  const selected=selectBroadcast([broadcast('111111','VOD','2026-12-06T15:00:00Z'),broadcast('222222','LIVE','2026-12-06T14:00:00Z')]);
  assert.equal(selected.id,'222222');assert.equal(selected.state,'live');
  assert.equal(new URL(selected.embedUrl).hostname,'www.facebook.com');
});
test('scheduled and unpublished videos never appear as live services',()=>{
  assert.equal(selectBroadcast([broadcast('111111','SCHEDULED_LIVE','2026-12-06'),broadcast('222222','UNPUBLISHED','2026-12-06')]),null);
});
test('the newest recording is selected when the Page is not live',()=>{
  assert.equal(selectBroadcast([broadcast('111111','VOD','2026-11-29'),broadcast('222222','LIVE_STOPPED','2026-12-06')]).id,'222222');
});
test('missing authorization is reported honestly without a network request',async()=>{
  const {response,calls}=await run();assert.equal(response.body.connected,false);assert.equal(response.body.state,'not_connected');assert.equal(calls.length,0);
});
test('a token for another Page cannot replace the church broadcast',async()=>{
  const {response,calls}=await run({env:{SAINT_JOHN_FACEBOOK_PAGE_TOKEN:'a'.repeat(30)},page:{id:'101721875871291'}});
  assert.equal(response.code,503);assert.equal(calls.length,1);assert.equal(response.body.connected,false);
});
test('the connected Page returns a public embed without exposing its credential',async()=>{
  const token='test-secret-token-1234567890';
  const {response,calls}=await run({env:{SAINT_JOHN_FACEBOOK_PAGE_TOKEN:token},items:[broadcast('123456','LIVE','2026-12-06')]});
  assert.equal(response.code,200);assert.equal(response.body.connected,true);assert.equal(response.body.video.id,'123456');
  assert(!JSON.stringify(response.body).includes(token));assert(!calls.some(call=>call.url.includes(token)));assert.equal(calls[0].options.headers.Authorization,`Bearer ${token}`);
});
test('expired credentials fail without inventing a live broadcast',async()=>{
  const {response}=await run({env:{SAINT_JOHN_FACEBOOK_PAGE_TOKEN:'a'.repeat(30)},failure:true});assert.equal(response.code,503);assert.equal(response.body.connected,false);
});
