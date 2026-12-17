import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {initializeTestEnvironment,assertFails,assertSucceeds} from '@firebase/rules-unit-testing';
import {collection,deleteDoc,doc,getDoc,getDocs,serverTimestamp,setDoc} from 'firebase/firestore';
import {draftFields} from '../js/quote-draft-sync.mjs';

const env=await initializeTestEnvironment({projectId:'demo-bam-agreements',firestore:{host:'127.0.0.1',port:8088,rules:await fs.readFile('firestore.rules','utf8')}});
const ctx=(uid,verified=true)=>env.authenticatedContext(uid,{email_verified:verified}).firestore();
const ref=(db,owner='admin',client='client')=>doc(db,'users',owner,'privateQuoteDrafts',client);
const draft={version:1,revision:'fd5715cc-0d62-4100-a159-0ec56ec8573a',updatedAt:serverTimestamp(),
  fields:{...Object.fromEntries(draftFields.map(key=>[key,''])),number:'45',scope:'Private unfinished copy'}};
try{
  await env.withSecurityRulesDisabled(async bypass=>{
    for(const [uid,role] of [['admin','admin'],['other','admin'],['client','client']])
      await setDoc(doc(bypass.firestore(),'users',uid),{role});
  });
  await assertSucceeds(setDoc(ref(ctx('admin')),draft));
  const saved=await assertSucceeds(getDoc(ref(ctx('admin'))));
  assert.equal(saved.data().fields.scope,draft.fields.scope);
  await assertFails(getDoc(ref(ctx('admin',false))));
  await assertFails(getDoc(ref(ctx('other'))));
  await assertFails(getDoc(ref(ctx('client'))));
  await assertFails(getDoc(ref(env.unauthenticatedContext().firestore())));
  await assertFails(getDocs(collection(ctx('admin'),'users/admin/privateQuoteDrafts')));
  await assertFails(setDoc(ref(ctx('other')),draft));
  await assertFails(setDoc(ref(ctx('client'),'client'),draft));
  await assertFails(setDoc(ref(ctx('admin'),'admin','missing'),draft));
  await assertFails(setDoc(ref(ctx('admin')),{...draft,state:'issued'}));
  await assertFails(setDoc(ref(ctx('admin')),{...draft,fields:{...draft.fields,scope:5}}));
  await assertFails(setDoc(ref(ctx('admin')),{...draft,fields:{...draft.fields,scope:'a'.repeat(12001)}}));
  await assertFails(deleteDoc(ref(ctx('client'))));
  await assertSucceeds(deleteDoc(ref(ctx('admin'))));
  console.log('Private quote draft rules verified using synthetic accounts only.');
}finally{await env.cleanup();}
