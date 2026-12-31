import {readFileSync} from 'node:fs';

const ink='#171717', muted='#515151', pale='#f1f1f1', line='#d9d9d9';
const logo=()=>readFileSync(new URL('../images/logo-dark.jpg',import.meta.url));

export function createQuoteLayout(doc,quote,t,date,issued,expiry,usd){
  const left=doc.page.margins.left, width=doc.page.width-left-doc.page.margins.right;
  const bottom=()=>doc.page.height-doc.page.margins.bottom;
  const ensure=h=>{if(doc.y+h>bottom())doc.addPage();};
  const set=(size,bold=false,color=ink)=>doc.font(bold?'Helvetica-Bold':'Helvetica').fontSize(size).fillColor(color);
  const text=(value,opts={})=>doc.text(String(value),opts);
  // The live brand asset is intentionally clipped to the existing white wordmark.
  doc.rect(0,0,doc.page.width,94).fill('#000000');
  try{
    doc.save().rect(left,9,196,76).clip();
    doc.image(logo(),left-63,-95,{width:290});
    doc.restore();
  }catch{
    doc.restore();
    set(18,true,'#ffffff');doc.text('BAM’S WEBSITE BUILDER™',left,26,{width:220});
  }
  set(12,true,'#ffffff');doc.text(t('CLIENT QUOTE','COTIZACIÓN PARA EL CLIENTE'),left,22,{width,align:'right'});
  set(10,false,'#dedede');doc.text(t('Quote #','Cotización #')+quote.quoteNumber,left,45,{width,align:'right'});
  doc.x=left;doc.y=113;
  set(9,true,muted);text(t('WEBSITE PROJECT','PROYECTO WEB'));
  set(24,true);text(quote.projectName,{lineGap:2});doc.moveDown(.35);
  const row=(en,sp,value)=>{
    ensure(48);
    set(10,true,muted);text(t(en,sp));
    set(11);text(value,{lineGap:2.4});
    doc.moveDown(.65);
    if(doc.y+12<bottom())doc.moveTo(left,doc.y).lineTo(left+width,doc.y).strokeColor(line).lineWidth(.55).stroke();
    doc.moveDown(.45);
  };
  const metadata=(label,value,x,y,w)=>{
    set(8.5,true,muted);doc.text(label,x,y,{width:w});
    set(10.5);doc.text(String(value),x,doc.y+2,{width:w,lineGap:1.5});return doc.y;
  };
  const col=(width-24)/2;
  // Long provider/client names remain fully visible rather than being truncated.
  set(10.5);const metaHeight=Math.max(doc.heightOfString(quote.providerName,{width:col}),doc.heightOfString(quote.clientName+'\n'+quote.clientEmail,{width:col}));
  if(metaHeight<110){
    ensure(metaHeight+60);const y=doc.y;
    const y1=metadata(t('PREPARED BY','PREPARADA POR'),quote.providerName,left,y,col);
    const y2=metadata(t('PREPARED FOR','PREPARADA PARA'),quote.clientName+'\n'+quote.clientEmail,left+col+24,y,col);
    const y3=metadata(t('ISSUED','EMITIDA'),date.format(issued)+' ET',left,Math.max(y1,y2)+12,col);
    const y4=metadata(t('EXPIRES','VENCE'),date.format(expiry)+' ET',left+col+24,Math.max(y1,y2)+12,col);
    doc.x=left;doc.y=Math.max(y3,y4)+17;
  }else{
    row('Prepared by','Preparada por',quote.providerName);
    row('Prepared for','Preparada para',quote.clientName+'\n'+quote.clientEmail);
    row('Issued','Emitida',date.format(issued)+' ET');
    row('Expires','Vence',date.format(expiry)+' ET');
  }
  const paymentWidth=width-205;
  set(11);
  const scheduleHeight=doc.heightOfString(quote.paymentSchedule,{width:paymentWidth,lineGap:2.4});
  if(scheduleHeight<135){
    const h=Math.max(91,scheduleHeight+47);ensure(h+20);
    const top=doc.y;doc.roundedRect(left,top,width,h,8).fill(pale);
    set(8.5,true,muted);doc.text(t('TOTAL PROJECT PRICE (USD)','PRECIO TOTAL (USD)'),left+14,top+14,{width:175});
    set(28,true);doc.text(usd,left+14,top+35,{width:175});
    set(9,true,muted);doc.text(t('PAYMENT SCHEDULE','CALENDARIO DE PAGOS'),left+190,top+14,{width:paymentWidth});
    set(11);doc.text(quote.paymentSchedule,left+190,top+29,{width:paymentWidth,lineGap:2.4});
    doc.x=left;doc.y=top+h+17;
  }else{
    row('Total project price (USD)','Precio total del proyecto (USD)',usd);
    row('Payment schedule','Calendario de pagos',quote.paymentSchedule);
  }
  row('Scope and deliverables','Alcance y entregables',quote.scope);
  row('Delivery estimate','Plazo estimado',quote.delivery);
  row('Included revision rounds','Rondas de revisión incluidas',quote.revisions);
  row('Hosting, domain and ongoing costs','Alojamiento, dominio y costos continuos',quote.ongoingCosts);
  row('Variations to standard terms','Variaciones a los términos estándar',quote.variations||t('None.','Ninguna.'));
  return row;
}

export function quoteTermsAndFooters(doc,quote,t){
  doc.addPage().font('Helvetica-Bold').fontSize(22).fillColor(ink)
    .text(t('Project terms','Términos del proyecto'));
  doc.moveDown(.4).font('Helvetica').fontSize(10).fillColor(muted).text(t('Version: ','Versión: ')+quote.termsVersion);
  doc.moveDown(.8).fontSize(10.5).fillColor(ink).text(quote.termsText,{lineGap:3.4});
  const pages=doc.bufferedPageRange();
  for(let page=pages.start;page<pages.start+pages.count;page++){
    doc.switchToPage(page);
    const bottom=doc.page.margins.bottom, left=doc.page.margins.left, width=doc.page.width-2*left;
    doc.page.margins.bottom=0;
    doc.moveTo(left,doc.page.height-53).lineTo(left+width,doc.page.height-53).strokeColor(line).lineWidth(.6).stroke();
    doc.font('Helvetica-Bold').fontSize(8).fillColor(ink).text('BAM’S WEBSITE BUILDER™',left,doc.page.height-40,{width:210,lineBreak:false});
    doc.font('Helvetica').fontSize(9).fillColor(muted).text(t('Quote #','Cotización #')+quote.quoteNumber+'  |  '+(page+1)+' / '+pages.count,left,doc.page.height-40,{width,align:'right',lineBreak:false});
    doc.page.margins.bottom=bottom;
  }
}
