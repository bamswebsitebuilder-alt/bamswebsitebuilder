import {bamServerFirestore} from '../lib/bam-server-firestore.js';
import {createGmailQuoteSender, createGmailQuoteReservations} from '../lib/quote-gmail.js';
import {getAuth} from 'firebase-admin/auth';
import {getApps, initializeApp} from 'firebase-admin/app';
import {createQuoteEmailHandler} from '../lib/quote-email-delivery.js';

const projectId = 'bam-client-portal';
const app = () => getApps().find(value => value.name === 'bam-quote-identity') ||
  initializeApp({projectId},'bam-quote-identity');

async function read(token, path) {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/` +
    path.map(encodeURIComponent).join('/');
  const result = await fetch(url,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(5000)});
  if (result.status === 404) return null;
  if (!result.ok) throw new Error('Quote lookup unavailable');
  const {fields = {}} = await result.json();
  return Object.fromEntries(Object.entries(fields).map(([key,value]) => [
    key, value.stringValue ?? value.booleanValue ?? value.timestampValue
  ]));
}

const deliver=createGmailQuoteSender({reservations:createGmailQuoteReservations(bamServerFirestore)});
export default createQuoteEmailHandler({verify:token => getAuth(app()).verifyIdToken(token),read,deliver});
