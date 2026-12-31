import PDFDocument from 'pdfkit';
import {createQuoteLayout,quoteTermsAndFooters} from './quote-pdf-layout.js';
import {validateQuote} from '../js/agreement-model.js';

export async function makeQuoteAttachment(quote,portal){
  validateQuote(quote);
  const es=quote.language==='es', t=(en,sp)=>es?sp:en;
  const issued=new Date(quote.issuedAt), expiry=new Date(quote.expiresAt);
  if(quote.state!=='issued'||!Number.isFinite(issued.getTime())||!Number.isFinite(expiry.getTime())||quote.termsText.length>60000)
    throw Error('The issued attachment is not available.');
  const usd=new Intl.NumberFormat(es?'es-US':'en-US',{style:'currency',currency:'USD'}).format(quote.amount);
  const date=new Intl.DateTimeFormat(es?'es-US':'en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'America/New_York'});
  const doc=new PDFDocument({size:'LETTER',margins:{top:62,bottom:64,left:58,right:58},bufferPages:true,
    info:{Title:t('Website Quote and Project Terms','Cotización y términos del proyecto'),Author:quote.providerName}});
  const parts=[];
  const result=new Promise((resolve,reject)=>{doc.on('data',chunk=>parts.push(chunk));doc.on('end',()=>resolve(Buffer.concat(parts)));doc.on('error',reject);});
  const text=(value,options)=>doc.text(String(value),options);
  const row=createQuoteLayout(doc,quote,t,date,issued,expiry,usd);
  row('Client approval','Aprobación del cliente',t('Not yet accepted. Sign in to your client portal to review and accept.','Aún no aceptada. Inicia sesión en tu portal para revisar y aceptar.'));
  doc.fillColor('#21476f').font('Helvetica').fontSize(10);text(portal,{link:portal,underline:true});
  quoteTermsAndFooters(doc,quote,t);
  doc.end();
  const data=await result;
  if(data.length>2000000)throw Error('Attachment exceeds the quote email limit.');
  return {filename:`BAM-Quote-${quote.quoteNumber}.pdf`,data};
}
