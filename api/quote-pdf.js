import {getAuth} from 'firebase-admin/auth';
import {getApps, initializeApp} from 'firebase-admin/app';
import {createQuotePdfHandler} from '../lib/quote-pdf-handler.js';
import {makeIssuedQuotePdf} from '../lib/issued-quote-pdf.js';

const projectId = 'bam-client-portal';
const app = () => getApps().find(value => value.name === 'bam-quote-pdf-identity') ||
  initializeApp({projectId}, 'bam-quote-pdf-identity');

async function read(token, path) {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/` +
    path.map(encodeURIComponent).join('/');
  const response = await fetch(url, {headers:{Authorization:'Bearer '+token}, signal:AbortSignal.timeout(7000)});
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('Quote lookup unavailable');
  const {fields = {}} = await response.json();
  return Object.fromEntries(Object.entries(fields).map(([key, value]) => [
    key, value.stringValue ?? value.timestampValue ?? value.doubleValue ??
      (value.integerValue === undefined ? undefined : Number(value.integerValue))
  ]));
}

export default createQuotePdfHandler({
  verify: token => getAuth(app()).verifyIdToken(token),
  read,
  generate: makeIssuedQuotePdf
});
