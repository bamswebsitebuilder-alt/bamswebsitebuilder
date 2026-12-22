import {createHash} from 'node:crypto';
import {isIP} from 'node:net';
import {getAuth} from 'firebase-admin/auth';
import {validQuoteId, acceptsQuote, quotedCardPayment} from '../js/approved-quote-payment.js';
import {cert, getApps, initializeApp} from 'firebase-admin/app';
import {initializeFirestore} from 'firebase-admin/firestore';
import {Firestore} from '@google-cloud/firestore';
import {getVercelOidcToken} from '@vercel/oidc';
import {ExternalAccountClient, GoogleAuth} from 'google-auth-library';
import {send} from '../lib/paypal-sandbox.js';

const firebaseProject = 'bam-client-portal';
let federatedStore;

function paymentStore() {
  const provider = process.env.CLOVER_FIRESTORE_WIF_PROVIDER;
  const serviceAccount = process.env.CLOVER_FIRESTORE_SERVICE_ACCOUNT;
  if (provider || serviceAccount) {
    if (!/^projects\/\d+\/locations\/global\/workloadIdentityPools\/[a-z0-9-]+\/providers\/[a-z0-9-]+$/.test(provider || '') ||
        !/^[a-z0-9-]+@bam-client-portal\.iam\.gserviceaccount\.com$/.test(serviceAccount || '')) {
      throw Object.assign(new Error('Invalid Firestore federation configuration'), {code: 'federation-config'});
    }
    if (!federatedStore) {
      const authClient = ExternalAccountClient.fromJSON({
        type: 'external_account',
        audience: '//iam.googleapis.com/' + provider,
        subject_token_type: 'urn:ietf:params:oauth:token-type:jwt',
        token_url: 'https://sts.googleapis.com/v1/token',
        service_account_impersonation_url: 'https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/' + serviceAccount + ':generateAccessToken',
        subject_token_supplier: {getSubjectToken: () => getVercelOidcToken()}
      }, {scopes: ['https://www.googleapis.com/auth/datastore']});
      const auth = new GoogleAuth({authClient, projectId: firebaseProject});
      federatedStore = new Firestore({projectId: firebaseProject, auth, preferRest: true});
    }
    return federatedStore;
  }

  const existing = getApps().find(app => app.name === 'clover-checkout');
  if (existing) return initializeFirestore(existing, {preferRest: true});

  let raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON.trim();
  if (!raw.startsWith('{') && /^[A-Za-z0-9+/=]+$/.test(raw)) {
    raw = Buffer.from(raw, 'base64').toString('utf8');
  }
  let account;
  try {
    account = JSON.parse(raw);
    if (typeof account === 'string') account = JSON.parse(account);
  } catch {
    throw Object.assign(new Error('Invalid Firebase credential JSON'), {code: 'credential-format'});
  }
  const projectId = account?.project_id ?? account?.projectId;
  const clientEmail = account?.client_email ?? account?.clientEmail;
  const privateKey = account?.private_key ?? account?.privateKey;
  if (projectId !== 'bam-client-portal' || typeof clientEmail !== 'string' || typeof privateKey !== 'string') {
    throw Object.assign(new Error('Invalid Firebase service account fields'), {code: 'credential-fields'});
  }

  const credential = cert({projectId, clientEmail, privateKey: privateKey.replaceAll('\\n', '\n')});
  const app = initializeApp({credential, projectId}, 'clover-checkout');
  return initializeFirestore(app, {preferRest: true});
}

const verificationApp = () => getApps().find(app => app.name === 'clover-bam-identity') ||
  initializeApp({projectId: firebaseProject}, 'clover-bam-identity');

async function readQuoteDocument(token, path) {
  const url = 'https://firestore.googleapis.com/v1/projects/' + firebaseProject + '/databases/(default)/documents/' +
    path.map(encodeURIComponent).join('/');
  const response = await fetch(url, {headers:{Authorization:'Bearer '+token}, signal:AbortSignal.timeout(6500)});
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('Quote could not be verified');
  const {fields = {}} = await response.json();
  return Object.fromEntries(Object.entries(fields).map(([key,value]) => [key,
    value.stringValue ?? value.doubleValue ?? (value.integerValue !== undefined ? Number(value.integerValue) : value.timestampValue)]));
}
export default async function handler(req, res) {
  const mode = process.env.CLOVER_CHECKOUT_MODE;
  const sandbox = mode === 'sandbox';
  const publicToken = process.env.CLOVER_PUBLIC_TOKEN;
  const privateToken = process.env.CLOVER_PRIVATE_TOKEN;
  const merchantId = process.env.CLOVER_MERCHANT_ID;
  if (!['sandbox', 'production'].includes(mode) || !publicToken || !privateToken ||
      !merchantId || !(process.env.FIREBASE_SERVICE_ACCOUNT_JSON ||
        (process.env.CLOVER_FIRESTORE_WIF_PROVIDER && process.env.CLOVER_FIRESTORE_SERVICE_ACCOUNT))) {
    return send(res, 503, {error: 'Card checkout is unavailable.'});
  }

  if (req.method === 'GET') return send(res, 200, {publicToken, merchantId, sandbox});
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return send(res, 405, {error: 'Method not allowed.'});
  }

  const host = req.headers.host;
  if (req.headers.origin !== 'https://' + host || !req.headers['content-type']?.startsWith('application/json')) {
    return send(res, 403, {error: 'Invalid checkout origin.'});
  }
  const authorization = req.headers.authorization;
  if (typeof authorization !== 'string' || !/^Bearer [A-Za-z0-9._-]{100,8192}$/.test(authorization)) {
    return send(res, 401, {error: 'Sign in to your verified BAM account to pay your quote.'});
  }
  const {quoteId, method, expectedAmount, source, termsAccepted, businessName: submittedBusinessName} = req.body || {};
  if (!validQuoteId(quoteId) || !['full','deposit'].includes(method) || !Number.isSafeInteger(expectedAmount) || termsAccepted !== true ||
      typeof source !== 'string' || !/^clv_[A-Za-z0-9_-]{8,200}$/.test(source)) {
    return send(res, 400, {error: 'Review your approved quote and payment details.'});
  }
  if (submittedBusinessName !== undefined &&
      (typeof submittedBusinessName !== 'string' || submittedBusinessName.length > 120 || /[\p{Cc}\p{Bidi_Control}]/u.test(submittedBusinessName))) {
    return send(res, 400, {error: 'Enter a valid business name or leave it blank.'});
  }
  const businessName = submittedBusinessName?.trim();
  const clientIp = req.headers['x-vercel-forwarded-for'];
  if (typeof clientIp !== 'string' || !isIP(clientIp)) {
    return send(res, 503, {error: 'Card checkout is unavailable. Try again from the BAM website.'});
  }
  // A hosted sandbox must never write payment attempts to the live portal database.
  if (sandbox || process.env.VERCEL_ENV !== 'production') {
    return send(res, 503, {error: 'This preview is not connected to isolated test payment storage.'});
  }

  const token = authorization.slice(7);
  let user;
  try { user = await getAuth(verificationApp()).verifyIdToken(token); }
  catch { return send(res, 401, {error:'Sign in again to pay your quote.'}); }
  if (user.email_verified !== true || !/^[A-Za-z0-9_-]{1,128}$/.test(user.uid || '') ||
      typeof user.email !== 'string' || user.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(user.email)) {
    return send(res, 403, {error:'Verify the email on your BAM account to continue.'});
  }
  const email = user.email;
  let stage = 'verify approved quote';
  try {
    const root = ['users', user.uid, 'agreements', quoteId];
    const [quote, receipt, selection] = await Promise.all([
      readQuoteDocument(token, root),
      readQuoteDocument(token, [...root,'acceptances','client']),
      readQuoteDocument(token, [...root,'paymentSelections','current'])
    ]);
    const price = acceptsQuote(quote, receipt, user, quoteId) ? quotedCardPayment(quote, selection, user.uid, quoteId) : null;
    if (!price || price.method !== method || price.due !== expectedAmount) {
      return send(res, 403, {error: 'This payment must match an accepted quote and its approved amount.'});
    }

    stage = 'reserve payment';
    const db = paymentStore();
    const id = createHash('sha256').update(mode + ':' + user.uid + ':' + quoteId + ':initial').digest('hex');
    const attempt = createHash('sha256').update(id + ':' + source).digest('hex');
    const record = db.collection('cloverQuotePayments').doc(id);
    const prior = await db.runTransaction(async transaction => {
      const existing = await transaction.get(record);
      if (existing.exists) {
        const saved = existing.data();
        // Only a provider-confirmed decline may start a new attempt, using a fresh Clover token.
        if (saved.status !== 'declined' || saved.attempt === attempt) return saved;
      }
      transaction.set(record, {
        clientUid:user.uid, quoteId, method, termsVersion:quote.termsVersion, mode,
        amount:price.due, total:price.total, attempt, status:'processing', startedAt:new Date(),
        ...(businessName ? {businessName} : {})
      });
      return null;
    });

    if (prior) {
      if (prior.status === 'paid' && prior.mode === mode && prior.amount === price.due && prior.method === method &&
          prior.termsVersion === quote.termsVersion && typeof prior.chargeId === 'string') {
        return send(res, 200, {id: prior.chargeId, amount: prior.amount});
      }
      if (prior.status === 'declined') return send(res, 402, {error:'Use a new card entry to retry a declined payment.'});
      return send(res, 409, {error: 'Check the status of this payment with BAM before trying again.'});
    }

    const base = sandbox ? 'https://scl-sandbox.dev.clover.com' : 'https://scl.clover.com';
    stage = 'send charge to Clover';
    const response = await fetch(base + '/v1/charges', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + privateToken,
        'Content-Type': 'application/json',
        'Idempotency-Key': attempt.slice(0, 32),
        'X-Forwarded-For': clientIp,
        'User-Agent': 'BAMCheckout/1.0 (BAM Website Builder)'
      },
      body: JSON.stringify({amount: price.due, currency: 'usd', source, capture: true, receipt_email: email}),
      signal: AbortSignal.timeout(12000)
    });

    stage = 'read Clover response';
    const charge = await response.json();
    if (!response.ok) console.warn('Clover charge HTTP status:', response.status);
    if (response.status === 402) {
      await record.update({status: 'declined', updatedAt: new Date()});
      return send(res, 402, {error: 'Your card was declined. Check your details or use another card.'});
    }
    if (!response.ok || charge.status !== 'succeeded' || charge.paid !== true || charge.captured !== true ||
        charge.amount !== price.due || charge.currency !== 'usd' || typeof charge.id !== 'string') {
      await record.update({status: 'needs-review', updatedAt: new Date()});
      return send(res, 502, {error: 'Payment could not be confirmed. Contact BAM before paying again.'});
    }

    stage = 'record captured charge';
    await record.update({status: 'paid', chargeId: charge.id, updatedAt: new Date()});
    return send(res, 200, {id: charge.id, amount: price.due});
  } catch (error) {
    const code = Number.isInteger(error?.code) || ['credential-format', 'credential-fields', 'federation-config', 'app/invalid-credential', 'app/invalid-app-options'].includes(error?.code) ? error.code : undefined;
    console.error('Clover checkout failed at:', stage, 'code:', code);
    if (sandbox) res.setHeader('X-BAM-Sandbox-Failure-Stage', stage + (code === undefined ? '' : ' (' + code + ')'));
    return send(res, 503, {error: 'Payment could not be confirmed. Contact BAM before paying again.'});
  }
}
