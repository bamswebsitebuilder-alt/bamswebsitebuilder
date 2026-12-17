import PDFDocument from 'pdfkit';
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
  doc.font('Helvetica-Bold').fontSize(11).fillColor('#3b4654');
  text(t('CLIENT QUOTE','COTIZACIÓN PARA EL CLIENTE'));
  doc.moveDown(.5).fontSize(25).fillColor('#151a21');text(quote.projectName);
  doc.moveDown(.5).font('Helvetica').fontSize(10).fillColor('#3b4654');
  text(t('Quote #','Cotización #')+quote.quoteNumber);
  text(t('Issued: ','Emitida: ')+date.format(issued)+' ET');
  text(t('Expires: ','Vence: ')+date.format(expiry)+' ET');
  doc.moveDown(1.15);
  const row=(en,sp,value)=>{
    if(doc.y>doc.page.height-doc.page.margins.bottom-64)doc.addPage();
    doc.font('Helvetica-Bold').fontSize(10).fillColor('#3b4654');text(t(en,sp));
    doc.font('Helvetica').fontSize(12).fillColor('#171d26');text(value,{lineGap:3});
    doc.moveDown(.6);
  };
  row('Prepared by','Preparada por',quote.providerName);
  row('Prepared for','Preparada para',quote.clientName+'\n'+quote.clientEmail);
  row('Total project price (USD)','Precio total del proyecto (USD)',usd);
  row('Payment schedule','Calendario de pagos',quote.paymentSchedule);
  row('Scope and deliverables','Alcance y entregables',quote.scope);
  row('Delivery estimate','Plazo estimado',quote.delivery);
  row('Included revision rounds','Rondas de revisión incluidas',quote.revisions);
  row('Hosting, domain and ongoing costs','Alojamiento, dominio y costos continuos',quote.ongoingCosts);
  row('Variations to standard terms','Variaciones a los términos estándar',quote.variations||t('None.','Ninguna.'));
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
  doc.addPage().font('Helvetica-Bold').fontSize(22).fillColor('#151a21');
  text(t('Project terms','Términos del proyecto'));
  doc.moveDown(.4).font('Helvetica').fontSize(10).fillColor('#3b4654');text(t('Version: ','Versión: ')+quote.termsVersion);
  doc.moveDown(.8).fontSize(10.5).fillColor('#171d26');text(quote.termsText,{lineGap:3.4});
  const pages=doc.bufferedPageRange();
  for(let page=pages.start;page<pages.start+pages.count;page++){
    doc.switchToPage(page);
    const bottom=doc.page.margins.bottom;
    doc.page.margins.bottom=0;
    doc.font('Helvetica').fontSize(9).fillColor('#3b4654')
      .text(t('Quote #','Cotización #')+quote.quoteNumber+'  |  '+(page+1)+' / '+pages.count,58,doc.page.height-39,{width:doc.page.width-116,align:'right',lineBreak:false});
    doc.page.margins.bottom=bottom;
  }
  doc.end();
  const data=await result;
  if(data.length>2000000)throw Error('Quote PDF exceeds the file size limit.');
  return data;
}
