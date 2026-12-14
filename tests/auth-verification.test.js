import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { checkoutReturn, loginDestination } from '../js/portal-routing.js';

const source = readFileSync(new URL('../js/auth.js', import.meta.url), 'utf8')
  .replace(/^import [\s\S]*? from "[^"]+";\n/gm, '');
const fixture = ({ screen = 'login', lang = 'en', error, profileError, verified = false, query = '' } = {}) => {
  const calls = [];
  const fields = {};
  const user = { uid: 'fixture-user', email: 'fixture@example.invalid', emailVerified: verified };
  const auth = { currentUser: null };
  const form = {
    checkValidity: () => true,
    querySelector: () => null,
    addEventListener: (_, fn) => { form.submit = () => fn({ preventDefault() {} }); }
  };
  const el = id => fields[id] ??= {
    hidden: true, textContent: 'Submit', dataset: {},
    classList: { toggle(_, yes) { fields[id].success = yes; }, remove() {} },
    value: id.endsWith('password') ? 'fixture-password' : '  fixture@example.invalid  '
  };
  vm.runInNewContext(source, {
    auth, db: {}, URL, URLSearchParams, console: { error() {} },
    checkoutReturn, loginDestination,
    browserLocalPersistence: {}, browserSessionPersistence: {}, setPersistence() {},
    async signInWithEmailAndPassword() { auth.currentUser = user; return { user }; },
    async createUserWithEmailAndPassword() { calls.push('create'); auth.currentUser = user; return { user }; },
    async sendEmailVerification(target) {
      assert.equal(target, user);
      calls.push('mail');
      if (error) throw { code: error };
    },
    async signOut() { auth.currentUser = null; calls.push('signOut'); },
    doc() {}, serverTimestamp() {},
    async updateProfile() { calls.push('profile'); },
    async setDoc() { calls.push('write'); if (profileError) throw new Error('fixture permission error'); },
    async getDoc() { return { exists: () => true, data: () => ({ role: 'client' }) }; },
    document: {
      documentElement: { lang }, querySelectorAll: () => [],
      getElementById: id => id.endsWith('-form') ? (id === screen + '-form' ? form : null) : el(id)
    },
    window: { location: { search: query, origin: 'https://www.bamswebsitebuilder.com', replace: value => calls.push(value) } }
  });
  return { calls, form, auth, alert: el(screen + '-alert'), button: el(screen + '-submit') };
};

for (const lang of ['en', 'es']) {
  const prefix = lang === 'en' ? '' : '/es';
  for (const [error, key] of [[undefined, 'requested'], ['auth/network-request-failed', 'failed'], ['auth/too-many-requests', 'wait'], ['auth/quota-exceeded', 'wait']]) {
    test(`${lang}: signup preserves the existing account and routes the real email outcome (${key})`, async () => {
      const f = fixture({ screen: 'register', lang, error });
      await f.form.submit();
      assert.deepEqual(f.calls, ['create', 'profile', 'write', 'mail', 'signOut', `${prefix}/login?verify=${key}`]);
      assert.equal(f.auth.currentUser, null);
      const login = fixture({ lang, query: '?verify=' + key });
      assert.equal(login.alert.success, key === 'requested');
      assert.match(login.alert.textContent, lang === 'en' ? /Your account was created/ : /Tu cuenta está creada/);
    });
    test(`${lang}: sign-in never opens a portal for an unverified account (${key})`, async () => {
      const f = fixture({ lang, error, query: '?next=%2Fcheckout%3FquoteId%3Dfixture' });
      await f.form.submit();
      assert.deepEqual(f.calls, ['mail', 'signOut']);
      assert.equal(f.auth.currentUser, null);
      assert.equal(f.button.disabled, false);
      assert.equal(f.alert.success, key === 'requested');
      assert.match(f.alert.textContent, key === 'requested' ? /requested|Solicitamos/ : /couldn’t request|No pudimos/);
    });
  }
  test(`${lang}: partial signup signs out and points back to existing sign-in`, async () => {
    const f = fixture({ screen: 'register', lang, profileError: true });
    await f.form.submit();
    assert.deepEqual(f.calls, ['create', 'profile', 'write', 'signOut']);
    assert.equal(f.auth.currentUser, null);
    assert.match(f.alert.textContent, /same account|esa cuenta/);
  });
  test(`${lang}: verified users bypass resend and retain ordinary portal routing`, async () => {
    const f = fixture({ lang, verified: true });
    await f.form.submit();
    assert.deepEqual(f.calls, [`${prefix}/client-portal`]);
  });
}

test('legacy verification returns do not claim a fresh request or new account', () => {
  const f = fixture({ query: '?verify=1' });
  assert.equal(f.alert.success, false);
  assert.doesNotMatch(f.alert.textContent, /requested|created/);
});

test('signup send failure retains the intended checkout return', async () => {
  const quote = 'a'.repeat(64);
  const target = '/checkout?quote=' + quote + '&lang=es';
  const f = fixture({ screen: 'register', lang: 'es', error: 'auth/network-request-failed',
    query: '?next=' + encodeURIComponent(target) });
  await f.form.submit();
  assert.equal(f.calls.at(-1), '/es/login?verify=failed&next=' + encodeURIComponent(target));
});
