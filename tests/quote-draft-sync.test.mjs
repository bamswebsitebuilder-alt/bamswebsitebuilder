import test from 'node:test';
import assert from 'node:assert/strict';
import {createSyncedQuoteDrafts,draftFields,DraftConflict} from '../js/quote-draft-sync.mjs';
const fields=Object.fromEntries(draftFields.map(key=>[key,'']));
const draft={...fields,number:'123',scope:'Unissued work'};
const data=new Map();
const snapshot=key=>({exists:()=>data.has(key),data:()=>data.get(key)});
let revision=0;
const adapter=()=>createSyncedQuoteDrafts({ref:(admin,client)=>JSON.stringify([admin,client]),
  get:async key=>snapshot(key),timestamp:()=>42,newRevision:()=>String(++revision),
  transact:async fn=>fn({get:async key=>snapshot(key),set:(key,value)=>data.set(key,value),delete:key=>data.delete(key)})});
test('one admin can explicitly save on a desktop and read from a separate phone instance',async()=>{
  const desktop=adapter(),phone=adapter();
  await desktop.save('a','client',draft,null);
  const saved=await phone.load('a','client');
  assert.deepEqual(saved.fields,draft);
  assert.equal(await phone.load('b','client'),null);
  assert.equal(await phone.load('a','other'),null);
});
test('a stale revision cannot overwrite a concurrent save',async()=>{
  const desktop=adapter(),phone=adapter();
  const saved=await desktop.save('a','race',draft,null);
  const newer=await phone.save('a','race',{...draft,scope:'Phone changes'},saved.revision);
  await assert.rejects(desktop.save('a','race',{...draft,scope:'Desktop changes'},saved.revision),DraftConflict);
  assert.equal((await desktop.load('a','race')).revision,newer.revision);
});
test('issuing a matching draft clears only that copy, not different saved work',async()=>{
  const desktop=adapter();
  await desktop.save('a','clear',draft,null);
  await desktop.clearIssued('a','clear',{...draft,scope:'A different version'});
  assert.ok(await desktop.load('a','clear'));
  await desktop.clearIssued('a','clear',draft);
  assert.equal(await desktop.load('a','clear'),null);
});
