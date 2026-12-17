import {cert, getApps, initializeApp} from 'firebase-admin/app';
import {initializeFirestore} from 'firebase-admin/firestore';
import {Firestore} from '@google-cloud/firestore';
import {getVercelOidcToken} from '@vercel/oidc';
import {ExternalAccountClient, GoogleAuth} from 'google-auth-library';

const firebaseProject = 'bam-client-portal';
let federatedStore;

export function bamServerFirestore() {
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

  const existing = getApps().find(app => app.name === 'quote-gmail-firestore');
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
  const app = initializeApp({credential, projectId}, 'quote-gmail-firestore');
  return initializeFirestore(app, {preferRest: true});
}

