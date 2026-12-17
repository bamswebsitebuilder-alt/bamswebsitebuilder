import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createQuoteDraftStore} from '../js/quote-draft-storage.mjs';
const fields=['number','scope','amount'];
const example={number:'7241',scope:'Homepage refresh',amount:''};
function createStorage(){
  const data=new Map();
  return { getItem:k=>data.get(k)??null, setItem:(k,v)=>data.set(k,v), removeItem:k=>data.delete(k) };
}

test('an incomplete quote can be saved, reopened later, and updated',()=>{
  const storage=createStorage();
  const first=createQuoteDraftStore(()=>storage,fields);
  first.save('admin','client',{...example,issued:true,email:'unused'});
  const reopened=createQuoteDraftStore(()=>storage,fields);
  assert.deepEqual(reopened.load('admin','client').fields,example);
  reopened.save('admin','client',{...example,amount:'750'});
  assert.equal(first.load('admin','client').fields.amount,'750');
});

test('drafts are scoped by admin and client, including separator characters',()=>{
  const store=createQuoteDraftStore(createStorageOnce(),fields);
  store.save('admin:a','client',example);
  assert.equal(store.load('admin','a:client'),null);
  assert.equal(store.load('other','client'),null);
  assert.equal(store.load('admin:a','other'),null);
  assert.throws(()=>store.save('','client',example));
});

test('issuing one number leaves a different saved draft intact',()=>{
  const store=createQuoteDraftStore(createStorageOnce(),fields);
  store.save('admin','client',{...example,number:' 7241 '});
  assert.equal(store.clearIssued('admin','client','9999'),false);
  assert.equal(store.load('admin','client').fields.scope,example.scope);
  assert.equal(store.clearIssued('admin','client','7241'),true);
  assert.equal(store.load('admin','client'),null);
});

test('storage failures are not reported as saved',()=>{
  const store=createQuoteDraftStore(()=>{throw new Error('Storage blocked');},fields);
  assert.throws(()=>store.save('admin','client',example),/Storage blocked/);
});

test('a corrupt or invalid stored value is ignored',()=>{
  let raw='{broken';
  const store=createQuoteDraftStore(()=>({getItem:()=>raw}),fields);
  assert.equal(store.load('admin','client'),null);
  raw=JSON.stringify({version:1,fields:{number:7241}});
  assert.equal(store.load('admin','client'),null);
});

function createStorageOnce(){const storage=createStorage();return ()=>storage;}
