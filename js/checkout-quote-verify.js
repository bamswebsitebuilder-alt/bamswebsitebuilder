import {auth,db} from './firebase-config.js';
import {acceptAgreement} from './agreement-store.js?v=1';
import {acceptsQuote, quotedCardPayment} from './approved-quote-payment.js';
import {onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js';
import {collection,doc,getDoc,getDocs,setDoc,serverTimestamp} from 'https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js';

// A payment option never becomes authorized merely because a radio button is selected.
// Original quotes and acceptance receipts remain immutable. Alternate schedules use an
// explicitly accepted, Firestore-validated one-time payment selection addendum.
const $=id=>document.getElementById(id);
const plans={
 starter:{price:250,deposit:125,monthly:20.83},
 business:{price:500,deposit:250,monthly:41.67},
 premium:{price:850,deposit:425,monthly:70.83}
};
const amount=n=>'$'+Number(n).toFixed(2);
const statement='I accept this payment schedule as an amendment to my approved website project quote.';
let loggedIn=null,verified=null,storedChoice=null,saving=false,loadingVersion=0,pendingQuote=null;
const spanish=new URLSearchParams(location.search).get('lang')==='es';
const tr=(en,es)=>spanish?es:en;
function message(value){const node=$('ck-quote-status');if(node)node.textContent=value;}
function announce(){window.dispatchEvent(new Event('bam-quote-verified'));}
function methodForSchedule(schedule){
 const text=String(schedule||'').toLowerCase();
 if(/12\s+(?:monthly\s+)?payments|12\s+pagos\s+mensuales/.test(text))return 'monthly';
 if(/50%|50\/50|half\s+(?:now|upfront)|mitad/.test(text))return 'deposit';
 if(/paid\s+in\s+full|pay\s+in\s+full|one.time\s+payment|single\s+payment|pago\s+[uú]nico/.test(text))return 'full';
 return null;
}
function identify(quote){
 const method=methodForSchedule(quote.paymentSchedule);
 const variations=String(quote.variations||'').trim().toLowerCase();
 if(!method || (variations&&!/^(none\.?|ninguno\.?|n\/a)$/.test(variations)))return null;
 for(const [name,plan] of Object.entries(plans)){
  const expected=method==='monthly'?Number((plan.monthly*12).toFixed(2)):plan.price;
  if(Math.abs(Number(quote.amount)-expected)<0.011)return {package:name,method};
 }
 return null;
}
function amountsFor(name,method){
 const p=plans[name];
 return {
  dueNowCents:Math.round((method==='monthly'?p.monthly:method==='deposit'?p.deposit:p.price)*100),
  totalCents:Math.round((method==='monthly'?p.monthly*12:p.price)*100),
  billingCycles:method==='monthly'?12:method==='deposit'?2:1
 };
}
function reset(){
 window.bamAcceptedQuote=null;window.bamQuoteBase=null;window.bamApprovedCard=null;verified=null;storedChoice=null;pendingQuote=null;
 $('ck-accept-quote').hidden=true;
 $('ck-accept-checked').checked=false;
 $('ck-attached-terms').textContent='';
 $('ck-quote-details').hidden=true;
 const choice=$('ck-payment-addendum');if(choice)choice.hidden=true;
 announce();
}
function showQuote(quote){
 $('ck-quote-number').textContent=quote.quoteNumber;
 $('ck-quote-project').textContent=quote.projectName||'Website project';
 $('ck-quote-total').textContent=amount(quote.amount);
 $('ck-quote-schedule').textContent=quote.paymentSchedule;
 for(const field of ['scope','variations','costs']){
  const value=String(quote[field]||'').trim();
  $('ck-quote-'+field).textContent=value;
  $('ck-quote-'+field+'-row').hidden=!value||/^(none\.?|ninguno\.?|n\/a)$/i.test(value);
 }
 $('ck-quote-details').hidden=false;
}
function selected(){return {package:document.querySelector('input[name="ck-package"]:checked')?.value,method:document.querySelector('input[name="ck-method"]:checked')?.value};}
function selectedSummary(name,method){
 const pricing=plans[name];
 if(method==='full')return amount(pricing.price)+' paid in full once.';
 if(method==='deposit')return amount(pricing.deposit)+' before work begins, followed by '+amount(pricing.deposit)+' after preview approval and before launch; total '+amount(pricing.price)+'.';
 return '12 payments of '+amount(pricing.monthly)+' each month; total '+amount(pricing.monthly*12)+', with no separate deposit.';
}
function refreshChoice(){
 if(!verified)return;
 const selectedNow=selected();
 const original=verified.original,selectedPack=selectedNow.package,method=selectedNow.method;
 const selectedChoice=storedChoice||original;
 const matches=selectedPack===selectedChoice.package&&method===selectedChoice.method;
 window.bamAcceptedQuote=matches?{...selectedChoice,quoteNumber:verified.quote.quoteNumber,agreementId:verified.id}:null;
 const card=matches?quotedCardPayment(verified.quote,storedChoice,loggedIn.uid,verified.id):null;
 window.bamApprovedCard=card?{...card,quoteId:verified.id}:null;
 $('ck-payment-addendum').hidden=matches||!!storedChoice||selectedPack!==original.package;
 $('ck-selected-schedule').textContent=selectedPack===original.package?selectedSummary(selectedPack,method):'The selected package does not match your approved quote. Ask BAM for a new quote.';
 $('ck-addendum-checkbox').checked=false;
 $('ck-addendum-save').disabled=true;
 if(storedChoice&&!matches)message('Your payment schedule addendum is already accepted. To change it again, contact BAM for a revised quote.');
 else if(matches)message('Quote '+verified.quote.quoteNumber+' is accepted, and this payment arrangement is authorized. Review the terms checkbox to continue.');
 else if(selectedPack===original.package)message('This schedule differs from your original quote. Read and accept the payment schedule addendum to proceed.');
 else message('Select the website package in your accepted quote, or request a new quote.');
 announce();
}
async function load(user){
 const version=++loadingVersion;reset();loggedIn=user;
 $('ck-account-actions').hidden=!!user?.emailVerified;
 if(!user){message(tr('Sign in or create an account to review and pay your quote. You can request a free quote without an account.','Inicia sesión o crea una cuenta para revisar y pagar tu cotización. Puedes pedir una cotización gratis sin cuenta.'));return;}
 if(!user.emailVerified){message(tr('Verify your email and sign in again to access your quote.','Verifica tu correo y vuelve a iniciar sesión para acceder a tu cotización.'));return;}
 message(tr('Checking your project quote…','Verificando tu cotización…'));
 try{
  const root=['users',user.uid,'agreements'];
  const preferences=new URLSearchParams(location.search);
  const requested=preferences.get('quote');
  const packagePreference=preferences.get('package');
  const monthlyPackage=preferences.get('payment')==='monthly'&&Object.hasOwn(plans,packagePreference)?packagePreference:null;
  const choices=[];
  if(requested&&/^[a-f0-9]{64}$/.test(requested)){
   const item=await getDoc(doc(db,...root,requested));
   if(item.exists())choices.push({id:item.id,quote:item.data()});
  }else if(!requested){
   const snapshot=await getDocs(collection(db,...root));
   snapshot.docs.forEach(item=>choices.push({id:item.id,quote:item.data()}));
   choices.sort((a,b)=>(b.quote.issuedAt?.seconds||0)-(a.quote.issuedAt?.seconds||0));
  }
  for(const item of choices){
   if(item.quote.state!=='issued')continue;
   const receipt=await getDoc(doc(db,...root,item.id,'acceptances','client'));
   if(version!==loadingVersion)return;
   if(!receipt.exists()){
    if(!requested)continue;
    window.bamQuoteBase={quoteNumber:item.quote.quoteNumber,agreementId:item.id,custom:true};
    showQuote(item.quote);
    const expires=item.quote.expiresAt?.toMillis?.()||0;
    if(expires > Date.now()){
      pendingQuote=item.id;
      $('ck-attached-terms').textContent=String(item.quote.termsText||'');
      $('ck-accept-name').value=user.displayName||'';
      $('ck-accept-quote').hidden=false;
      message(tr('Review and accept your quote before paying. Accepting does not charge you.','Revisa y acepta tu cotización antes de pagar. Aceptarla no genera un cobro.'));
    }else message(tr('This quote has expired. Ask BAM for an updated quote.','La cotización venció. Pide a BAM una cotización actualizada.'));
    announce();return;
   }
   if(!acceptsQuote(item.quote,receipt.data(),user,item.id))continue;
   const original=identify(item.quote);
   if(!requested&&monthlyPackage&&monthlyPackage!==original?.package)continue;
   const choiceDoc=await getDoc(doc(db,...root,item.id,'paymentSelections','current'));
   if(version!==loadingVersion)return;
   if(!original){
    window.bamQuoteBase={quoteNumber:item.quote.quoteNumber,agreementId:item.id,custom:true};
    const card=quotedCardPayment(item.quote,choiceDoc.exists()?choiceDoc.data():null,user.uid,item.id);
    window.bamApprovedCard=card?{...card,quoteId:item.id}:null;
    showQuote(item.quote);
    message(card?tr('Your quote is accepted. Review the amount due before paying.','Tu cotización está aceptada. Revisa el importe antes de pagar.'):tr('Your quote is accepted. Contact BAM to confirm the amount and payment schedule for this quote.','Tu cotización está aceptada. Contacta a BAM para confirmar el importe y el calendario de pagos.'));
    announce();return;
   }
   verified={...item,original};storedChoice=null;
   if(choiceDoc?.exists()){
    const itemChoice=choiceDoc.data();
    if(!Object.hasOwn(plans,itemChoice.package)||!['full','deposit','monthly'].includes(itemChoice.method)){message('Payment addendum needs an administrator review. Contact BAM.');return;}
    const expected=amountsFor(itemChoice.package,itemChoice.method);
    if(itemChoice.package!==original.package||!['full','deposit','monthly'].includes(itemChoice.method)||
      itemChoice.dueNowCents!==expected.dueNowCents||itemChoice.totalCents!==expected.totalCents||
      itemChoice.billingCycles!==expected.billingCycles){message('Payment addendum needs an administrator review. Contact BAM.');return;}
    storedChoice=itemChoice;
   }
   window.bamQuoteBase={quoteNumber:item.quote.quoteNumber,agreementId:item.id,package:original.package,originalMethod:original.method};
   showQuote(item.quote);
   const wantsMonthly=monthlyPackage===original.package;
   const initial=storedChoice||(wantsMonthly?{...original,method:'monthly'}:original);
   const packageInput=document.querySelector('input[name="ck-package"][value="'+initial.package+'"]');
   const methodInput=document.querySelector('input[name="ck-method"][value="'+initial.method+'"]');
   if(packageInput)packageInput.checked=true;
   if(methodInput)methodInput.checked=true;
   refreshChoice();return;
  }
  if(version!==loadingVersion)return;
  if(!requested&&monthlyPackage) {
   message('No accepted quote is available for this package. Request a quote or review your existing quotes in the Client Portal.');
   return;
  }
  message(requested?tr('This quote was not found for this account. Use the email address BAM issued the quote to, or contact BAM.','No encontramos esta cotización en esta cuenta. Usa el correo al que BAM emitió la cotización o contacta a BAM.'):tr('No accepted quote is available. Request a free quote or open the quote link BAM sent you.','No hay una cotización aceptada. Solicita una gratis o abre el enlace que te envió BAM.'));
 }catch(e){if(version===loadingVersion)message('Unable to verify your quote securely. Sign in again or open your Client Portal.');}
}
const save=$('ck-addendum-save');
if(save){
 $('ck-addendum-checkbox').addEventListener('change',()=>{save.disabled=!$('ck-addendum-checkbox').checked||saving;});
 save.addEventListener('click',async()=>{
  if(saving||!loggedIn?.emailVerified||!verified||storedChoice||!$('ck-addendum-checkbox').checked)return;
  const chosen=selected();if(chosen.package!==verified.original.package||chosen.method===verified.original.method)return;
  saving=true;save.disabled=true;
  const expected=amountsFor(chosen.package,chosen.method);
  try{
   const path=['users',loggedIn.uid,'agreements',verified.id,'paymentSelections','current'];
   await setDoc(doc(db,...path),{
    clientUid:loggedIn.uid,quoteId:verified.id,package:chosen.package,method:chosen.method,
    ...expected,termsVersion:verified.quote.termsVersion,statement,acceptedAt:serverTimestamp()
   });
   storedChoice={...chosen,...expected,clientUid:loggedIn.uid,quoteId:verified.id,termsVersion:verified.quote.termsVersion,statement};
   refreshChoice();
   message('Your new payment schedule has been saved and accepted. Review the terms checkbox to proceed to PayPal.');
  }catch(e){
   message('Could not save your payment schedule. The Firebase payment-selection security rules may need deployment. Contact BAM before paying.');
  }finally{saving=false;save.disabled=!!storedChoice||!$('ck-addendum-checkbox').checked;}
 });
}
document.querySelectorAll('input[name="ck-package"],input[name="ck-method"]').forEach(input=>input.addEventListener('change',refreshChoice));
$('ck-accept-submit').addEventListener('click',async()=>{
 const user=loggedIn, id=pendingQuote;
 if(!user?.emailVerified||!id)return;
 const button=$('ck-accept-submit');
 button.disabled=true;
 try{
  await acceptAgreement(db,user,id,$('ck-accept-name').value,$('ck-accept-checked').checked);
  if(loggedIn?.uid===user.uid)await load(user);
 }catch(error){if(loggedIn?.uid===user.uid)message(error?.message||tr('The quote could not be accepted.','No se pudo aceptar la cotización.'));}
 finally{button.disabled=false;}
});
onAuthStateChanged(auth,user=>{load(user);});
