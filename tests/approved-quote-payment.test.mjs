import {test} from 'node:test';
import assert from 'node:assert/strict';
import {oneTimeSchedule, quotedCardPayment, acceptsQuote} from '../js/approved-quote-payment.js';
import {checkoutReturn, loginDestination} from '../js/portal-routing.js';

const id='a'.repeat(64), origin='https://www.bamswebsitebuilder.com';
const user={uid:'fixture-client',email:'fixture@example.test'};
const q={state:'issued',amount:950,termsVersion:'v1',expiresAt:'2030-02-10T00:00:00Z',
 paymentSchedule:oneTimeSchedule(95000,'deposit'),variations:'Booking system included'};
const receipt={clientUid:user.uid,email:user.email,quoteId:id,termsVersion:'v1',
 statement:'I accept this quote and its attached project terms.',acceptedAt:'2030-02-01T00:00:00Z'};

test('returns to the same quote without trusting arbitrary destinations or parameters',()=>{
 assert.equal(checkoutReturn('/checkout?quote='+id+'&lang=es&unknown=1',origin),'/checkout?quote='+id+'&lang=es');
 assert.equal(checkoutReturn('//example.com/checkout?quote='+id,origin),null);
 assert.equal(checkoutReturn('/admin-dashboard',origin),null);
 assert.equal(loginDestination({origin,requestedPage:'/checkout?quote='+id,role:'client'}),'/checkout?quote='+id);
});
test('requires the client’s timely acceptance of the current issued terms',()=>{
 assert.equal(acceptsQuote(q,receipt,user,id),true);
 assert.equal(acceptsQuote(q,null,user,id),false);
 assert.equal(acceptsQuote(q,receipt,{...user,uid:'someone-else'},id),false);
 assert.equal(acceptsQuote(q,{...receipt,email:'other@example.test'},user,id),false);
 assert.equal(acceptsQuote({...q,state:'withdrawn'},receipt,user,id),false);
 assert.equal(acceptsQuote({...q,termsVersion:'v2'},receipt,user,id),false);
 assert.equal(acceptsQuote(q,{...receipt,acceptedAt:'2030-02-11T00:00:00Z'},user,id),false);
});
test('takes exact quoted amounts instead of repricing a package and add-ons',()=>{
 assert.deepEqual(quotedCardPayment(q,null,user.uid,id),{method:'deposit',due:47500,total:95000});
 const custom={...q,amount:925,paymentSchedule:oneTimeSchedule(92500,'full',true)};
 assert.deepEqual(quotedCardPayment(custom,null,user.uid,id),{method:'full',due:92500,total:92500});
 assert.equal(quotedCardPayment({...q,amount:850},null,user.uid,id),null);
 assert.equal(quotedCardPayment({...q,paymentSchedule:'50% if approved by a third party'},null,user.uid,id),null);
 assert.equal(quotedCardPayment({...q,paymentSchedule:'12 monthly payments of $79.17'},null,user.uid,id),null);
});
test('honors a valid standard addendum and rejects custom or unauthenticated substitutions',()=>{
 const statement='I accept this payment schedule as an amendment to my approved website project quote.';
 const selection={package:'premium',method:'full',clientUid:user.uid,quoteId:id,termsVersion:'v1',statement,
  dueNowCents:85000,totalCents:85000,billingCycles:1};
 const standard={...q,amount:850,variations:'None.',paymentSchedule:oneTimeSchedule(85000,'deposit')};
 assert.deepEqual(quotedCardPayment(standard,selection,user.uid,id),{method:'full',due:85000,total:85000});
 assert.equal(quotedCardPayment(q,selection,user.uid,id),null);
 assert.equal(quotedCardPayment(standard,{...selection,dueNowCents:42500},user.uid,id),null);
 assert.equal(quotedCardPayment(standard,{...selection,method:'monthly'},user.uid,id),null);
});
