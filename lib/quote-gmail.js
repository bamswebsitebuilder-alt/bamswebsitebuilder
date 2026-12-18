import {createHash,randomUUID} from 'node:crypto';

export const GMAIL_SENDER = 'bamswebsitebuilder@gmail.com';
const SEND_SCOPE = 'https://www.googleapis.com/auth/gmail.send';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SEND_URL = 'https://gmail.googleapis.com/gmail/v1/users/'+encodeURIComponent(GMAIL_SENDER)+'/messages/send';

const encodeWords = text => (text.match(/.{1,30}/gu) || []).map(part =>
  '=?UTF-8?B?'+Buffer.from(part).toString('base64')+'?=').join('\r\n ');
const b64Lines = data=>data.toString('base64').match(/.{1,76}/g)?.join('\r\n')||'';
export function signInEmailRaw(email,key,attachment){
  const boundary='bam-quote-'+randomUUID();
  const text=b64Lines(Buffer.from(email.text.replace(/\r?\n/g,'\r\n')));
  return Buffer.from([
    'From: BAM Website Builder <'+GMAIL_SENDER+'>',
    'To: '+email.to,
    'Subject: '+encodeWords(email.subject),
    'Date: '+new Date().toUTCString(),
    'Message-ID: <quote-'+key+'@bamswebsitebuilder.com>',
    'MIME-Version: 1.0',
    'Content-Type: multipart/mixed; boundary="'+boundary+'"','',
    '--'+boundary,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64','',text,'',
    '--'+boundary,
    'Content-Type: application/pdf; name="'+attachment.filename+'"',
    'Content-Disposition: attachment; filename="'+attachment.filename+'"',
    'Content-Transfer-Encoding: base64','',b64Lines(attachment.data),'',
    '--'+boundary+'--',''
  ].join('\r\n')).toString('base64url');
}

export function createGmailQuoteSender({env=process.env,fetchFn=fetch,reservations,attach}){
  return async ({clientId,quoteId,email,quote})=>{
    const {GMAIL_QUOTE_CLIENT_ID:client_id,GMAIL_QUOTE_CLIENT_SECRET:client_secret,GMAIL_QUOTE_REFRESH_TOKEN:refresh_token}=env;
    if(!client_id||!client_secret||!refresh_token)return 'email_unavailable';
    let accessToken;
    try{
      const response=await fetchFn(TOKEN_URL,{method:'POST',body:new URLSearchParams({client_id,client_secret,refresh_token,grant_type:'refresh_token'}),
        signal:AbortSignal.timeout(5000)});
      if(!response.ok)return 'email_unavailable';
      const token=await response.json();
      if(!token.access_token || (token.scope && token.scope.trim()!==SEND_SCOPE)) return 'email_unavailable';
      accessToken=token.access_token;
    }catch{return 'email_unavailable';}
    let attachment;
    try{
      attachment=await attach(quote,email.link);
      if(!/^BAM-Quote-[0-9]{1,20}\.pdf$/.test(attachment?.filename||'')||
        !Buffer.isBuffer(attachment.data)||!attachment.data.length||attachment.data.length>2000000)throw Error();
    }catch{return 'attachment_unavailable';}
    const key=createHash('sha256').update(JSON.stringify([clientId,quoteId])).digest('hex');
    try{
      const previous=await reservations.reserve(key);
      if(previous==='accepted')return 'already_sent';
      if(previous)return 'uncertain';
    }catch{return 'email_unavailable';}
    try{
      const response=await fetchFn(SEND_URL,{method:'POST',
        headers:{Authorization:'Bearer '+accessToken,'Content-Type':'application/json'},
        body:JSON.stringify({raw:signInEmailRaw(email,key,attachment)}),signal:AbortSignal.timeout(9000)});
      if(response.ok && typeof (await response.json()).id==='string'){
        // Keep the reservation even if the final status write fails. A later click must not send again.
        await reservations.accept(key).catch(()=>{});
        return 'accepted';
      }
      if([400,401,403,404,429].includes(response.status)){
        await reservations.release(key).catch(()=>{});
        return 'email_unavailable';
      }
    }catch{}
    return 'uncertain';
  };
}

export function createGmailQuoteReservations(store){
  const ref=key=>store().collection('quoteGmailSends').doc(key);
  return {
    async reserve(key){
      const db=store(), doc=ref(key);
      return db.runTransaction(async transaction=>{
        const prior=await transaction.get(doc);
        if(prior.exists)return prior.data()?.status||'pending';
        transaction.create(doc,{status:'pending',createdAt:new Date()});
        return null;
      });
    },
    async accept(key){await ref(key).update({status:'accepted',acceptedAt:new Date()});},
    async release(key){await ref(key).delete();}
  };
}
