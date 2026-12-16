import test from 'node:test';
import assert from 'node:assert/strict';
import {CATALOG,matchCatalog} from '../lib/clover-recurring-catalog.js';
const rows=Object.values(CATALOG).map((p,i)=>({name:p.name,amount:p.amount,active:true,interval:'MONTH',intervalCount:1,id:'TESTPLAN'+i}));
test('all five plans match exactly',()=>assert.equal(Object.values(matchCatalog(rows)).filter(Boolean).length,5));
test('wrong rate, interval, inactive and duplicates fail closed',()=>{
 assert.equal(matchCatalog([{...rows[0],amount:2083}]).starter,null);
 assert.equal(matchCatalog([{...rows[0],intervalCount:2}]).starter,null);
 assert.equal(matchCatalog([{...rows[0],active:false}]).starter,null);
 assert.equal(matchCatalog([rows[0],rows[0]]).starter,null);
});
