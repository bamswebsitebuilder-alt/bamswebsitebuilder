import {createSyncedQuoteDrafts, draftFields, DraftConflict, sameDraftFields} from './quote-draft-sync.mjs?v=1';
import {quoteEmail, quoteEmailAddress, quoteEmailDraftUrl} from './quote-email.js?v=gmail';
import {adminClientPickerLabel} from './admin-file-clients.js?v=3';
import {db} from './firebase-config.js';
import {oneTimeSchedule} from './approved-quote-payment.js';
import {collection,doc,getDocFromServer,onSnapshot,runTransaction,serverTimestamp,Timestamp} from 'https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js';
import {TERMS_VERSION,validateQuote,downloadAgreement} from './agreement-model.js?v=20261230-branded-quotes';
import {renderAgreement} from './agreement-view.js?v=20261230-branded-quotes';
import {prepareAgreementDraft,quoteMatches} from './agreement-draft.js?v=1';
import {createQuoteDraftStore} from './quote-draft-storage.mjs?v=1';

export function createAdminAgreements(getAdmin,getProject=()=>({})) {
  const form=document.getElementById('agreement-form');if(!form)return null;
  const select=document.getElementById('agreement-client');const host=document.getElementById('admin-agreements');
  const status=document.getElementById('agreement-form-status');const preview=document.getElementById('agreement-preview');
  const es=document.documentElement.lang.startsWith('es');const t=(en,spanish)=>es?spanish:en;
  let clients=[],stop=()=>{},terms,activeClient='',previewTimer,previewVersion=0;
  const drafts=new Map();
  const projectTitles=new Map();
  const acceptedEmails=new Set();
  let draftOwner='';
  const fields=draftFields;
  const knownRevisions=new Map();
  const liveSync=['www.bamswebsitebuilder.com','bamswebsitebuilder.com'].includes(location.hostname);
  let workingDraft=false;
  const synced=createSyncedQuoteDrafts({ref:(owner,client)=>doc(db,'users',owner,'privateQuoteDrafts',client),
    get:getDocFromServer,transact:callback=>runTransaction(db,callback),timestamp:serverTimestamp});
  const field=id=>document.getElementById('agreement-'+id);
  const issueButton=form.querySelector('button[type=submit]');
  const saveDraftButton=document.getElementById('agreement-save-draft');
  const loadDraftButton=document.getElementById('agreement-load-draft');
  const draftStatus=document.getElementById('agreement-draft-status');
  const savedStore=createQuoteDraftStore(()=>window.localStorage,fields);
  function canUseDraft(){return Boolean(draftOwner && getAdmin()?.uid===draftOwner && activeClient && select.value===activeClient);}
  function readSaved(){try{return canUseDraft()?savedStore.load(draftOwner,activeClient):null;}catch{return null;}}
  function syncDraftButtons(){
    saveDraftButton.disabled=workingDraft||!canUseDraft()||issueButton.dataset.issued==='true';
    loadDraftButton.disabled=workingDraft||!canUseDraft()||(!liveSync&&!readSaved());
  }
  const fullOption=document.createElement('option');
  fullOption.value='full';
  fullOption.textContent=t('One-time: pay in full','Pago único: pagar el total');
  field('payment').append(fullOption);
  const applyPaymentButton=document.createElement('button');
  applyPaymentButton.type='button';
  applyPaymentButton.textContent=t('Use this payment schedule','Usar este calendario de pagos');
  field('payments').after(applyPaymentButton);
  applyPaymentButton.addEventListener('click',()=>{
    const method=field('payment').value==='full'?'full':field('payment').value==='one-time'?'deposit':null;
    const value=Number(field('amount').value);
    const cents=Math.round(value*100);
    if(!method||!Number.isFinite(value)||cents<=0||cents>100000000||Math.abs(value*100-cents)>.000001){
      status.textContent=t('Enter the exact quote total and choose pay in full or 50/50. Monthly plans use the existing package schedule.','Escribe el total exacto y elige pago único o 50/50. Los pagos mensuales usan el calendario del paquete.');
      return;
    }
    field('payments').value=oneTimeSchedule(cents,method,field('language').value==='es');
    automaticPreview();
  });
  const capture=()=>Object.fromEntries(fields.map(id=>[id,field(id).value]));
  function persist(){try{if(draftOwner)sessionStorage.setItem('bam-agreement-drafts-'+draftOwner,JSON.stringify([...drafts]));}catch{}}
  function remember(){if(activeClient){drafts.set(activeClient,{...capture(),issued:issueButton.dataset.issued==='true'});persist();}}
  function restore(){
    const owner=getAdmin()?.uid||'';if(owner===draftOwner)return;draftOwner=owner;drafts.clear();acceptedEmails.clear();knownRevisions.clear();
    if(activeClient){
      activeClient='';select.value='';projectTitles.clear();preview.hidden=true;previewVersion++;clearTimeout(previewTimer);stop();
      issueButton.dataset.issued='false';issueButton.disabled=true;draftStatus.textContent='';fill({});
    }
    try{const saved=JSON.parse(sessionStorage.getItem('bam-agreement-drafts-'+owner)||'[]');for(const [id,draft] of saved){if(typeof id==='string'&&draft&&fields.every(key=>typeof draft[key]==='string'))drafts.set(id,draft);}}catch{}
  }
  function fill(draft){fields.forEach(id=>{field(id).value=draft[id] ?? '';});}
  function number(){return String(1000000000n + BigInt('0x'+crypto.randomUUID().replaceAll('-','').slice(0,12)) % 9000000000n);}
  function prepare(fresh=false){
    previewVersion++;clearTimeout(previewTimer);preview.hidden=true;
    if(activeClient && !fresh)remember();
    activeClient=select.value;
    const saved=readSaved();
    const sessionDraft=!fresh&&drafts.get(activeClient);
    const draft=!fresh&&(sessionDraft?.issued===true && saved && sessionDraft.number!==saved.fields.number ? saved.fields : sessionDraft||saved?.fields);
    fill(draft||prepareAgreementDraft({project:getProject(activeClient),language:es?'es':'en',quoteNumber:activeClient?number():''}));
    if(!draft)projectTitles.set(activeClient,field('project').value);
    else if(saved?.fields.number===draft.number)projectTitles.delete(activeClient);
    issueButton.dataset.issued=String(draft?.issued===true);issueButton.disabled=!activeClient||draft?.issued===true;
    remember();
    syncDraftButtons();
    draftStatus.textContent=saved?t('Saved draft available in this browser.','Hay un borrador guardado en este navegador.'):'';
    status.textContent=draft?.issued?t('This draft has been issued. Start a new draft to change the quote.','Este borrador ya se emitió. Crea otro para cambiar la cotización.'):activeClient?t('Draft prepared. Choose a package or enter a custom quote, then confirm the exact scope and outside costs. Approve to place it in the client portal.','Borrador preparado. Elige un paquete o una cotización personalizada y confirma el alcance y los costos externos. Aprueba para publicarlo en el portal.') : t('Choose a client to prepare an agreement.','Elige un cliente para preparar un acuerdo.');
  }
  function applyPlan(){
    const current=capture();
    if(!activeClient)return;
    const draft=prepareAgreementDraft({project:{title:current.project},plan:current.plan,payment:current.payment,language:current.language,quoteNumber:current.number});
    if(current.payment==='full'&&draft.amount)draft.payments=oneTimeSchedule(Math.round(Number(draft.amount)*100),'full',current.language==='es');
    fill({...draft,provider:current.provider,scope:current.scope,costs:current.costs,variations:current.variations});
    automaticPreview();
  }
  function automaticPreview(){
    remember();
    const version=++previewVersion;clearTimeout(previewTimer);
    if(issueButton.dataset.issued==='true')return;
    preview.hidden=true;
    status.textContent=t('Updating the draft preview…','Actualizando la vista previa…');
    previewTimer=setTimeout(async()=>{
      try{const quote=await readQuote();if(version!==previewVersion)return;renderAgreement(preview,quote,null,{es,adminQuote:true,download:()=>downloadAgreement(quote,null)});preview.hidden=false;status.textContent=t('Draft ready for review. Approve and issue to make it available to this client.','Borrador listo. Revisa y aprueba para emitirlo al cliente.');}
      catch{if(version===previewVersion){preview.hidden=true;status.textContent=t('Complete the quote details to generate the preview automatically. Nothing has been issued.','Completa la cotización para generar la vista previa. No se ha emitido nada.');}}
    },300);
  }
  field('plan').addEventListener('change',applyPlan);
  [field('payment'),field('language')].forEach(control=>control.addEventListener('change',()=>field('plan').value?applyPlan():automaticPreview()));
  form.addEventListener('input',automaticPreview);
  document.getElementById('agreement-new-draft').addEventListener('click',()=>prepare(true));
  saveDraftButton.addEventListener('click',async()=>{
    if(workingDraft||!canUseDraft()||issueButton.dataset.issued==='true')return;
    const owner=draftOwner,client=activeClient,draft=capture(),previous=readSaved();
    const stillHere=()=>canUseDraft()&&draftOwner===owner&&activeClient===client;
    if(previous && previous.fields.number.trim()!==draft.number.trim() &&
      !window.confirm(t('Replace the saved draft on this device with this one?','¿Reemplazar el borrador guardado en este dispositivo?')))return;
    workingDraft=true;syncDraftButtons();
    draftStatus.textContent=t('Saving draft…','Guardando borrador…');
    let savedHere=false;
    const keepLocal=()=>{try{savedStore.save(owner,client,draft);savedHere=true;}catch{}};
    try{
      if(!liveSync){keepLocal();throw new Error('Preview is local only');}
      const remote=await synced.load(owner,client);
      if(!stillHere())return;
      if(remote && remote.revision!==knownRevisions.get(client) && !sameDraftFields(remote.fields,draft) &&
        !window.confirm(t('A different synced draft exists. Replace it with this version?','Hay otro borrador sincronizado. ¿Reemplazarlo por esta versión?'))){
        draftStatus.textContent=t('The synced draft was not changed.','No se cambió el borrador sincronizado.');return;
      }
      const saved=await synced.save(owner,client,draft,remote?.revision??null);
      keepLocal();
      if(stillHere()){
        knownRevisions.set(client,saved.revision);
        draftStatus.textContent=t('Draft synced. Open it on any device with this admin account. Nothing was sent.','Borrador sincronizado. Ábrelo en otro dispositivo con esta cuenta de administrador. No se envió nada.');
      }
    }catch(error){
      keepLocal();
      if(stillHere())draftStatus.textContent=error instanceof DraftConflict
        ? (savedHere?t('Another device saved first. Your edits were kept on this device.','Otro dispositivo guardó primero. Tus cambios quedaron en este dispositivo.'):t('Another device saved first. Your edits are still on screen.','Otro dispositivo guardó primero. Tus cambios siguen en pantalla.'))
        : (savedHere?t('Saved on this device only. Sync is unavailable right now.','Guardado solo en este dispositivo. La sincronización no está disponible.'):t('Could not save. Keep this page open to preserve your edits.','No se pudo guardar. Mantén esta página abierta para conservar los cambios.'));
    }finally{workingDraft=false;syncDraftButtons();}
  });
  loadDraftButton.addEventListener('click',async()=>{
    if(workingDraft||!canUseDraft())return;
    const owner=draftOwner,client=activeClient,local=readSaved();
    const stillHere=()=>canUseDraft()&&draftOwner===owner&&activeClient===client;
    workingDraft=true;syncDraftButtons();
    draftStatus.textContent=t('Looking for a saved draft…','Buscando un borrador guardado…');
    try{
      let remote=null,unavailable=false;
      if(liveSync)try{remote=await synced.load(owner,client);}catch{unavailable=true;}
      if(!stillHere())return;
      let useRemote=Boolean(remote);
      if(remote&&local&&!sameDraftFields(remote.fields,local.fields)){
        useRemote=window.confirm(t('There are two versions. Open the synced draft? Cancel opens the copy saved on this device.','Hay dos versiones. ¿Abrir el borrador sincronizado? Cancelar abre la copia de este dispositivo.'));
      }
      const saved=useRemote?remote:local;
      if(!saved){
        draftStatus.textContent=unavailable?t('Sync is unavailable and there is no draft saved on this device.','La sincronización no está disponible y no hay borrador en este dispositivo.'):t('No saved draft for this client yet.','Todavía no hay un borrador guardado para este cliente.');return;
      }
      if(issueButton.dataset.issued!=='true' && !sameDraftFields(capture(),saved.fields) &&
         !window.confirm(t('Open the saved draft and replace the edits on screen?','¿Abrir el borrador guardado y reemplazar los cambios en pantalla?'))){
        draftStatus.textContent=t('The edits on screen were kept.','Se conservaron los cambios en pantalla.');return;
      }
      if(useRemote){
        knownRevisions.set(client,remote.revision);
        try{savedStore.save(owner,client,remote.fields);}catch{}
      }else{knownRevisions.delete(client);}
      fill(saved.fields);projectTitles.delete(client);issueButton.dataset.issued='false';issueButton.disabled=false;
      automaticPreview();
      draftStatus.textContent=useRemote?t('Synced draft opened.','Borrador sincronizado abierto.'):t('Device copy opened. Save quote draft to sync it.','Copia del dispositivo abierta. Guarda el borrador para sincronizarlo.');
    }finally{workingDraft=false;syncDraftButtons();}
  });
  window.addEventListener('storage',event=>{if(!event.key||event.key.startsWith('bam-quote-saved-v1:'))syncDraftButtons();});
  function updateProject(project){
    if(project?.userId!==activeClient||issueButton.dataset.issued==='true')return;
    if(!field('project').value||field('project').value===projectTitles.get(activeClient)){
      const title=prepareAgreementDraft({project}).project;field('project').value=title;projectTitles.set(activeClient,title);automaticPreview();
    }
  }
  async function readQuote(){
    if(!terms){const response=await fetch('/js/project-terms-v1.json');if(!response.ok)throw new Error('Terms could not be loaded.');terms=await response.json();}
    const client=clients.find(value=>value.id===select.value);if(!client)throw new Error(t('Choose a client first.','Elige un cliente.'));
    const value=id=>document.getElementById('agreement-'+id).value.trim();
    if(!/^[0-9]{1,20}$/.test(value('number')))throw new Error(t('Use digits only for the quote number, or choose New draft to generate one.','Usa solo dígitos para el número de cotización, o elige Nuevo borrador para generar uno.'));
    if(value('revisions')==='')throw new Error(t('Enter the included revision rounds.','Indica las rondas de revisión.'));
    return validateQuote({quoteNumber:value('number'),clientName:client.fullName||[client.firstName,client.lastName].filter(Boolean).join(' ')||client.businessName,clientEmail:client.email,providerName:value('provider'),projectName:value('project'),scope:value('scope'),amount:Number(value('amount')),paymentSchedule:value('payments'),delivery:value('delivery'),revisions:Number(value('revisions')),ongoingCosts:value('costs'),variations:value('variations'),termsVersion:TERMS_VERSION,termsText:terms[value('language')],language:value('language')});
  }
  document.getElementById('agreement-preview-button').addEventListener('click',async()=>{
    const version=++previewVersion;clearTimeout(previewTimer);preview.hidden=true;
    try{const quote=await readQuote();if(version!==previewVersion)return;renderAgreement(preview,quote,null,{es,adminQuote:true,download:()=>downloadAgreement(quote,null)});preview.hidden=false;status.textContent=t('Preview only. Approve and issue when all details are correct.','Solo vista previa. Aprueba y emite cuando los datos sean correctos.');}catch(error){if(version===previewVersion)status.textContent=error.message;}
  });
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(issueButton.disabled||workingDraft)return;remember();previewVersion++;clearTimeout(previewTimer);
    const controls=[...form.querySelectorAll('input,select,textarea,button')];const previous=controls.map(control=>control.disabled);controls.forEach(control=>control.disabled=true);
    let issued=false;
    try{
      const quote=await readQuote();const admin=getAdmin();if(!admin)throw new Error('Please sign in again.');
      const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(quote.quoteNumber));
      const id=[...new Uint8Array(digest)].map(byte=>byte.toString(16).padStart(2,'0')).join('');
      const reference=doc(db,'users',select.value,'agreements',id);
      const expiresAt=Timestamp.fromDate(new Date(Date.now()+14*86400000));
      await runTransaction(db,async transaction=>{const existing=await transaction.get(reference);if(existing.exists()){if(existing.data().state==='issued'&&quoteMatches(existing.data(),quote))return;throw new Error(t('This quote number is already used. Start a new draft for changed terms.','El número ya está usado. Crea otro borrador para cambiar términos.'));}transaction.set(reference,{...quote,state:'issued',issuedAt:serverTimestamp(),issuedBy:admin.uid,expiresAt});});
      issued=true;drafts.set(activeClient,{...capture(),issued:true});persist();
      try{savedStore.clearIssued(admin.uid,activeClient,quote.quoteNumber);}catch{}
      if(liveSync)void synced.clearIssued(admin.uid,select.value,capture()).catch(()=>{});
      draftStatus.textContent='';
      status.textContent=t('Approved and issued automatically to the client portal. The client must accept before payment. Use Email quote below if you want to notify the client.','Aprobado y emitido automáticamente en el portal. El cliente debe aceptar antes de pagar. Crea otro borrador para otra cotización.');preview.hidden=true;
    }catch(error){status.textContent=error.message||t('Quote could not be issued.','No se pudo emitir.');}finally{controls.forEach((control,index)=>control.disabled=previous[index]);if(issued){issueButton.dataset.issued='true';issueButton.disabled=true;}syncDraftButtons();}
  });
  function addEmailControls(card,quote,clientId){
    const email=quoteEmail(quote,{attachment:true});
    const profile=clients.find(client=>client.id===clientId);
    if(!email || quoteEmailAddress(profile?.email).toLowerCase()!==email.to.toLowerCase() ||
      !(quote.expiresAt?.toMillis?.()>Date.now()))return;
    const group=document.createElement('div');
    const button=document.createElement('button');
    button.type='button';
    button.className='admin-small-button';
    button.textContent=t('Email quote','Enviar cotización por correo');
    const feedback=document.createElement('p');
    feedback.setAttribute('role','status');
    const fallback=document.createElement('a');
    fallback.className='admin-small-button';
    fallback.textContent=t('Open email draft','Abrir borrador de correo');
    fallback.href=quoteEmailDraftUrl(quoteEmail(quote));
    fallback.hidden=true;
    const key=clientId+':'+quote.id;
    if(acceptedEmails.has(key)){
      button.disabled=true;
      feedback.textContent=t('Email accepted for delivery.','Correo aceptado para su entrega.');
    }
    button.addEventListener('click',async()=>{
      const admin=getAdmin();
      if(button.disabled||!admin||select.value!==clientId||!card.isConnected)return;
      const confirmed=window.confirm(t('Send this email with the issued quote and terms attached as a PDF?','¿Enviar este correo con la cotización y los términos adjuntos en PDF?')+'\n\n'+
        t('To: ','Para: ')+email.to+'\n'+t('Subject: ','Asunto: ')+email.subject+'\n\n'+email.text);
      if(!confirmed)return;
      button.disabled=true;
      fallback.hidden=true;
      feedback.textContent=t('Sending email…','Enviando correo…');
      try{
        const token=await admin.getIdToken();
        if(getAdmin()?.uid!==admin.uid||select.value!==clientId||!card.isConnected){
          feedback.textContent=t('The selected client changed. Nothing was sent.','Cambió el cliente seleccionado. No se envió nada.');
          button.disabled=false;
          return;
        }
        const response=await fetch('/api/quote-email',{method:'POST',
          headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
          body:JSON.stringify({clientId,quoteId:quote.id,recipient:email.to})});
        const {result}=await response.json();
        if(response.ok&&(result==='accepted'||result==='already_sent')){
          acceptedEmails.add(key);
          feedback.textContent=result==='already_sent'?t('A sign-in email was already sent for this quote.','Ya se envió un correo de inicio de sesión para esta cotización.'):t('Gmail accepted the email for delivery.','Gmail aceptó el correo para su entrega.');
        }else if(result==='attachment_unavailable'){
          feedback.textContent=t('The PDF could not be attached. Nothing was sent. Download the quote and terms if you need a copy now.','No se pudo adjuntar el PDF. No se envió nada. Descarga la cotización y los términos si necesitas una copia.');
          button.disabled=false;
        }else if(result==='email_unavailable'){
          feedback.textContent=t('The site could not send this email. Open the draft to review and send it from your email app.','El sitio no pudo enviar el correo. Abre el borrador para revisarlo y enviarlo desde tu aplicación de correo.');
          fallback.hidden=false;
          button.disabled=false;
        }else if(result==='quote_changed'){
          feedback.textContent=t('The quote or client email changed. Refresh and review before sending.','La cotización o el correo cambió. Actualiza y revisa antes de enviar.');
        }else if(result==='preview'||result==='sign_in'||result==='forbidden'||result==='quote_unavailable'){
          feedback.textContent=t('Email was not sent. Use the live site and sign in again if needed.','No se envió el correo. Usa el sitio en producción e inicia sesión de nuevo si es necesario.');
        }else{
          feedback.textContent=t('Delivery could not be confirmed. Check before sending another copy.','No se pudo confirmar la entrega. Verifica antes de enviar otra copia.');
        }
      }catch{
        feedback.textContent=t('Delivery could not be confirmed. Check before sending another copy.','No se pudo confirmar la entrega. Verifica antes de enviar otra copia.');
      }
    });
    group.append(button, fallback, feedback);
    card.append(group);
  }
  async function downloadIssuedPdf(event, quote, clientId, card, feedback, fallback){
    const button=event.currentTarget;
    const admin=getAdmin();
    const stillSelected=()=>Boolean(admin && getAdmin()?.uid===admin.uid && select.value===clientId && card.isConnected && button.isConnected);
    if(button.disabled || !stillSelected())return;
    button.disabled=true;
    fallback.hidden=true;
    feedback.textContent=t('Preparing your PDF…','Preparando el PDF…');
    try{
      const token=await admin.getIdToken();
      if(!stillSelected())return;
      const response=await fetch('/api/quote-pdf',{
        method:'POST', cache:'no-store',
        headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
        body:JSON.stringify({clientId,quoteId:quote.id})
      });
      if(!response.ok || !/^application\/pdf(?:;|$)/i.test(response.headers.get('Content-Type')||''))throw Error('PDF unavailable');
      const blob=await response.blob();
      if(!blob.size)throw Error('Empty PDF');
      if(!stillSelected())return;
      const url=URL.createObjectURL(blob);
      const link=document.createElement('a');
      link.href=url;
      link.download=`BAM-Quote-${String(quote.quoteNumber).replace(/[^a-z0-9_-]/gi,'-')}.pdf`;
      document.body.append(link);
      try{link.click();}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
      feedback.textContent=t('PDF ready. Check your downloads.','PDF listo. Revisa tus descargas.');
    }catch{
      if(!stillSelected())return;
      feedback.textContent=t('Could not download the PDF. Try again or use the printable copy.','No se pudo descargar el PDF. Inténtalo de nuevo o usa la copia imprimible.');
      fallback.hidden=false;
    }finally{button.disabled=false;}
  }
  function watch(){
    stop();host.replaceChildren();preview.hidden=true;
    if(!select.value)return;
    const clientId=select.value;
    const receipts=[];const unwatch=onSnapshot(collection(db,'users',clientId,'agreements'),snapshot=>{
      receipts.splice(0).forEach(fn=>fn());host.replaceChildren();
      if(snapshot.empty){host.textContent=t('No quotes issued to this client.','Este cliente no tiene cotizaciones.');return;}
      snapshot.docs.sort((a,b)=>(b.data().issuedAt?.seconds||0)-(a.data().issuedAt?.seconds||0)).forEach(item=>{
        const quote={id:item.id,...item.data()};const card=document.createElement('article');card.className='agreement-card';host.append(card);
        const reference=item.ref,receipt=doc(reference,'acceptances','client');
        receipts.push(onSnapshot(receipt,accepted=>{
          const acceptance=accepted.exists()?accepted.data():null;
          const pdfStatus=document.createElement('p');pdfStatus.setAttribute('role','status');
          const printable=document.createElement('button');printable.type='button';printable.className='admin-small-button';
          printable.textContent=t('Download printable copy (HTML)','Descargar copia imprimible (HTML)');printable.hidden=true;
          printable.addEventListener('click',()=>downloadAgreement(quote,acceptance));
          renderAgreement(card,quote,acceptance,{es,adminQuote:true,downloadLabel:t('Download quote and terms (PDF)','Descargar cotización y términos (PDF)'),
            download:event=>downloadIssuedPdf(event,quote,clientId,card,pdfStatus,printable)});
          card.append(pdfStatus,printable);
          if(!acceptance&&quote.state==='issued'){
            addEmailControls(card,quote,clientId);
            const withdraw=document.createElement('button');withdraw.type='button';withdraw.className='admin-small-button';withdraw.textContent=t('Withdraw this quote','Retirar esta cotización');card.append(withdraw);
            withdraw.addEventListener('click',async()=>{withdraw.disabled=true;try{await runTransaction(db,async transaction=>{const q=await transaction.get(reference),r=await transaction.get(receipt);if(r.exists())throw new Error(t('Accepted quotes cannot be withdrawn.','No se pueden retirar cotizaciones aceptadas.'));if(q.data()?.state!=='issued')throw new Error('Quote already withdrawn.');transaction.update(reference,{state:'withdrawn',withdrawnAt:serverTimestamp()});});}catch(error){status.textContent=error.message;withdraw.disabled=false;}});
          }
        },()=>{card.textContent=t('Acceptance could not be loaded.','No se pudo cargar la aceptación.');}));
      });
    },error=>{host.textContent=error.message;});
    stop=()=>{unwatch();receipts.splice(0).forEach(fn=>fn());};
  }
  select.addEventListener('change',()=>{prepare();watch();});
  issueButton.disabled=true;
  return {
    clients(records){restore();clients=records;const selected=select.value;select.replaceChildren(new Option(t('Choose a client','Elige un cliente'),''),...records.map(client=>new Option(adminClientPickerLabel(client),client.id)));select.value=selected;if(selected&&!select.value){prepare();watch();}syncDraftButtons();if(!select.value)host.textContent=t('Choose a client to prepare and review their agreements.','Elige un cliente para preparar y revisar sus acuerdos.');},
    project:updateProject,
    prepareFor(userId,project){if(!clients.some(client=>client.id===userId))return;if(activeClient!==userId){select.value=userId;prepare();watch();}updateProject({...project,userId});}
  };
}
