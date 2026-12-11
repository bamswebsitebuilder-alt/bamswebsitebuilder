import {createHash, timingSafeEqual} from 'node:crypto';
import {cert, getApps, initializeApp} from 'firebase-admin/app';
import {initializeFirestore} from 'firebase-admin/firestore';
import {Firestore} from '@google-cloud/firestore';
import {getVercelOidcToken} from '@vercel/oidc';
import {ExternalAccountClient, GoogleAuth} from 'google-auth-library';
import {send} from '../lib/paypal-sandbox.js';

const firebaseProject = 'bam-client-portal';
let federatedStore;
let federatedAuth;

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
      federatedAuth = new GoogleAuth({authClient, projectId: firebaseProject});
      federatedStore = new Firestore({projectId: firebaseProject, auth: federatedAuth, preferRest: true});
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

const packages = Object.freeze({starter: 25000, business: 50000, premium: 85000});
const extras = Object.freeze({
  'Content updates': 2500,
  'Business email': 4000,
  'Domain setup': 5000,
  'Extra pages': 7500,
  'Google Business Profile': 7500,
  'Booking system': 10000,
  SEO: 15000,
  'Sports team features': 15000,
  'Online store': 30000
});

export function orderPrice(packageName, method, addons) {
  if (!Object.hasOwn(packages, packageName) || !['full', 'deposit'].includes(method) ||
      !Array.isArray(addons) || addons.length > Object.keys(extras).length ||
      new Set(addons).size !== addons.length ||
      addons.some(addon => typeof addon !== 'string' || !Object.hasOwn(extras, addon))) return null;

  const total = addons.reduce((sum, addon) => sum + extras[addon], packages[packageName]);
  return {total, due: method === 'deposit' ? Math.ceil(total / 2) : total};
}

async function verifyProductionConnection(req, res) {
  const expected = Buffer.from(process.env.CLOVER_RELEASE_CHECK_TOKEN || '');
  const supplied = Buffer.from(req.headers.authorization || '');
  res.setHeader('Cache-Control', 'no-store');
  if (process.env.VERCEL_ENV !== 'production' || !expected.length ||
      supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    return send(res, 404, {error: 'Not found.'});
  }

  let stage = 'federation';
  try {
    const db = paymentStore();
    if (federatedAuth) await federatedAuth.getAccessToken();
    stage = 'firestore';
    const record = db.collection('cloverReleaseChecks').doc();
    await record.create({checkedAt: new Date()});
    await record.delete();
    stage = 'clover';
    const result = await fetch('https://scl.clover.com/v1/charges?limit=1', {
      headers: {Authorization: 'Bearer ' + process.env.CLOVER_PRIVATE_TOKEN, 'User-Agent': 'BAMCheckout/1.0 (BAM Website Builder)'},
      signal: AbortSignal.timeout(10000)
    });
    await result.body?.cancel();
    return send(res, result.ok ? 200 : 503, {firestore: true, cloverStatus: result.status});
  } catch (error) {
    const description = [
      error?.message, error?.details, error?.response?.data?.error_description,
      error?.response?.data?.error?.message
    ].filter(value => typeof value === 'string').join(' ');
    const reason = [
      ['service-account-impersonation', /iam\.serviceAccounts\.getAccessToken/i],
      ['provider-condition', /attribute condition/i],
      ['provider-audience', /audience/i],
      ['provider-issuer', /issuer/i],
      ['firestore-write-permission', /datastore\.entities\.(create|update|delete)/i]
    ].find(([, pattern]) => pattern.test(description))?.[0];
    return send(res, 503, {stage, code: error?.code ?? 'unavailable', reason});
  }
}

export default async function handler(req, res) {
  if (req.method === 'GET' && req.query?.releaseCheck === '1') {
    return verifyProductionConnection(req, res);
  }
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
  const {packageName, method, addons, expectedAmount, source, email, termsAccepted} = req.body || {};
  const price = orderPrice(packageName, method, addons);
  if (!price || price.due !== expectedAmount || termsAccepted !== true ||
      typeof source !== 'string' || !/^clv_[A-Za-z0-9_-]{8,200}$/.test(source) ||
      typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return send(res, 400, {error: 'Check your selections and payment details.'});
  }

  const id = createHash('sha256').update(source).digest('hex');
  let stage = 'initialize payment storage';
  try {
    const db = paymentStore();
    stage = 'reserve payment';
    const record = db.collection('cloverWebsitePayments').doc(id);
    const prior = await db.runTransaction(async transaction => {
      const existing = await transaction.get(record);
      if (existing.exists) return existing.data();
      transaction.create(record, {
        packageName, method, addons, email, mode, amount: price.due, total: price.total,
        status: 'processing', startedAt: new Date()
      });
      return null;
    });

    if (prior) {
      if (prior.status === 'paid' && prior.mode === mode && prior.amount === price.due &&
          prior.packageName === packageName && prior.method === method && prior.email === email &&
          JSON.stringify(prior.addons) === JSON.stringify(addons)) {
        return send(res, 200, {id: prior.chargeId, amount: prior.amount});
      }
      return send(res, 409, {error: 'Check the status of this payment with BAM before trying again.'});
    }

    const base = sandbox ? 'https://scl-sandbox.dev.clover.com' : 'https://scl.clover.com';
    stage = 'send charge to Clover';
    const response = await fetch(base + '/v1/charges', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + privateToken,
        'Content-Type': 'application/json',
        'Idempotency-Key': id.slice(0, 32)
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
