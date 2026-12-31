import PDFDocument from 'pdfkit';
import {createQuoteLayout,quoteTermsAndFooters} from './quote-pdf-layout.js';
import {quoteState, validateQuote} from '../js/agreement-model.js';

export async function makeIssuedQuotePdf(quote, acceptance = null){
  validateQuote(quote);
  const es=quote.language==='es', t=(en,sp)=>es?sp:en;
  const issued=new Date(quote.issuedAt), expiry=new Date(quote.expiresAt);
  if(!['issued','withdrawn'].includes(quote.state)||!Number.isFinite(issued.getTime())||!Number.isFinite(expiry.getTime())||quote.termsText.length>60000)
    throw Error('The issued quote is not available.');
  const usd=new Intl.NumberFormat(es?'es-US':'en-US',{style:'currency',currency:'USD'}).format(quote.amount);
  const date=new Intl.DateTimeFormat(es?'es-US':'en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'America/New_York'});
  const doc=new PDFDocument({size:'LETTER',margins:{top:62,bottom:64,left:58,right:58},bufferPages:true,
    info:{Title:t('Website Quote and Project Terms','Cotización y términos del proyecto'),Author:quote.providerName}});
  const parts=[];
  const result=new Promise((resolve,reject)=>{doc.on('data',chunk=>parts.push(chunk));doc.on('end',()=>resolve(Buffer.concat(parts)));doc.on('error',reject);});
  const text=(value,options)=>doc.text(String(value),options);
  const row=createQuoteLayout(doc,quote,t,date,issued,expiry,usd);
  const status = quoteState(quote, acceptance);
  const statusText = {
    accepted:t('Accepted','Aceptada'),
    withdrawn:t('Withdrawn; no longer available to accept.','Retirada; ya no se puede aceptar.'),
    expired:t('Expired; no longer available to accept.','Vencida; ya no se puede aceptar.'),
    awaiting:t('Awaiting client acceptance','Pendiente de la aceptación del cliente')
  }[status];
  row('Quote status','Estado de la cotización',statusText);
  if (acceptance) {
    row('Accepted by','Aceptada por',acceptance.name+' ('+acceptance.email+') · '+date.format(new Date(acceptance.acceptedAt))+' ET');
    row('Acceptance statement','Declaración de aceptación',acceptance.statement);
  }
  quoteTermsAndFooters(doc,quote,t);
  doc.end();
  const data=await result;
  if(data.length>2000000)throw Error('Quote PDF exceeds the file size limit.');
  return data;
}
