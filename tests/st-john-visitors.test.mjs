import test from 'node:test';
import assert from 'node:assert/strict';
import {createVisitorHandler, visitorDetails} from '../lib/st-john-visitors.js';

const timestamp = Date.parse('2026-12-06T03:00:00Z');
const env = {BREVO_API_KEY: 'test-key', RECAPTCHA_SECRET_KEY: 'test-secret'};
const signup = () => ({name: 'Example Visitor', email: 'visitor@example.com', phone: '', visitDate: '', visitType: 'planning', guests: '2', consent: true, token: 'test-token', companyWebsite: ''});
const captcha = () => ({success: true, action: 'st_john_visitor', hostname: 'bamswebsitebuilder.com', score: 0.9, challenge_ts: new Date(timestamp).toISOString()});
const json = (data, status = 200) => new Response(JSON.stringify(data), {status, headers: {'Content-Type': 'application/json'}});

function setup({verification = captcha(), senders = [{id: 7, active: true, email: 'bamswebsitebuilder@gmail.com'}], deliveryStatus = 201} = {}) {
  const calls = [];
  const fetchFn = async (url, options = {}) => {
    calls.push({url, options});
    if (url.includes('/siteverify')) return json(verification);
    if (url.endsWith('/senders')) return json({senders});
    if (url.endsWith('/smtp/email')) return json(deliveryStatus === 201 ? {messageId: 'test-message'} : {error: 'provider-unavailable'}, deliveryStatus);
    throw new Error('Unexpected request');
  };
  return {calls, handler: createVisitorHandler({fetchFn, env, now: () => timestamp})};
}

async function request(handler, body = signup(), extra = {}) {
  const response = {headers: {}, code: 200, setHeader(name, value) { this.headers[name] = value; }, status(code) {this.code = code; return this;}, json(body) {this.body = body; return this;}};
  await handler({method: 'POST', headers: {origin: 'https://bamswebsitebuilder.com', 'content-type': 'application/json'}, body, ...extra}, response);
  return response;
}

test('valid signup emails only the church, uses visitor reply-to, and does not subscribe to marketing', async () => {
  const {handler, calls} = setup();
  const result = await request(handler, {...signup(), to: 'attacker@example.com'});
  assert.equal(result.code, 201);
  assert.deepEqual(result.body, {ok: true});
  assert.equal(calls.length, 3);
  const mail = JSON.parse(calls[2].options.body);
  assert.deepEqual(mail.to, [{email: 'sjPBc@tampabay.rr.com', name: 'Saint John Primitive Baptist Church'}]);
  assert.deepEqual(mail.replyTo, {email: 'visitor@example.com', name: 'Example Visitor'});
  assert.deepEqual(mail.sender, {id: 7});
  assert.match(mail.textContent, /agreed that Saint John may contact/);
  assert.equal(result.headers['Cache-Control'], 'private, no-store');
  assert(!calls.some(call => call.url.includes('/contacts')));
});

test('readiness verifies a permitted active sender without sending a message or exposing details', async () => {
  const {handler, calls} = setup();
  const result = await request(handler, null, {method: 'GET'});
  assert.equal(result.code, 200);
  assert.deepEqual(result.body, {ready: true});
  assert.equal(calls.length, 1);
});

test('an active sender identified by the verified business name can be used', async () => {
  const {handler} = setup({senders: [{id: 8, active: true, email: 'business-alias@example.com', name: "BAM’s Website Builder"}]});
  assert.equal((await request(handler, null, {method: 'GET'})).code, 200);
});

test('visitor consent and valid contact fields are required', async () => {
  for (const changed of [{consent: false}, {email: 'invalid'}, {name: 'Bad\r\nHeader'}, {guests: '999'}, {visitType: 'unknown'}, {visitDate: '2026-02-31'}, {token: ''}]) {
    const {handler, calls} = setup();
    const result = await request(handler, {...signup(), ...changed});
    assert.equal(result.code, 400);
    assert.equal(calls.length, 0);
  }
  assert.equal(visitorDetails({...signup(), name: '  José Example  '}).name, 'José Example');
});

test('cross-site requests, wrong content type and oversized bodies cannot send mail', async () => {
  for (const [extra, body, expected] of [
    [{headers: {origin: 'https://unrelated.example', 'content-type': 'application/json'}}, signup(), 403],
    [{headers: {origin: 'https://bamswebsitebuilder.com', 'content-type': 'text/plain'}}, signup(), 415],
    [{}, 'x'.repeat(12001), 400]
  ]) {
    const {handler, calls} = setup();
    assert.equal((await request(handler, body, extra)).code, expected);
    assert.equal(calls.length, 0);
  }
});

test('wrong CAPTCHA action, hostname, score and expired verification cannot send mail', async () => {
  for (const changed of [{success: false}, {action: 'newsletter_status'}, {hostname: 'unrelated.example'}, {score: 0.1}, {challenge_ts: new Date(timestamp - 121000).toISOString()}]) {
    const {handler, calls} = setup({verification: {...captcha(), ...changed}});
    assert.equal((await request(handler)).code, 403);
    assert.equal(calls.length, 1);
  }
});

test('honeypot submissions never contact email services', async () => {
  const {handler, calls} = setup();
  assert.equal((await request(handler, {...signup(), companyWebsite: 'bot.example'})).code, 202);
  assert.equal(calls.length, 0);
});

test('unrelated or inactive senders cannot be used', async () => {
  const {handler, calls} = setup({senders: [{id: 2, active: true, email: 'unrelated@example.com'}, {id: 3, active: false, email: 'bamswebsitebuilder@gmail.com'}]});
  assert.equal((await request(handler)).code, 503);
  assert.equal(calls.length, 2);
});

test('provider failure is reported as failure, never as a successful signup', async () => {
  const {handler} = setup({deliveryStatus: 503});
  const result = await request(handler);
  assert.equal(result.code, 503);
  assert.deepEqual(result.body, {error: 'temporarily_unavailable'});
});

test('an unconfigured service stays unavailable', async () => {
  const handler = createVisitorHandler({env: {}, fetchFn: async () => {throw new Error('Should not request');}});
  assert.equal((await request(handler)).code, 503);
});

test('optional visit notes preserve line breaks, are escaped in HTML and go only to the existing church inbox', async () => {
  const {handler, calls} = setup();
  const result = await request(handler, {...signup(), visitNotes: '  The welcome was warm.\r\nA question about <parking> & seating.  '});
  assert.equal(result.code, 201);
  const mail = JSON.parse(calls[2].options.body);
  assert.equal(mail.to[0].email, 'sjPBc@tampabay.rr.com');
  assert.match(mail.textContent, /Tell us about your visit:\nThe welcome was warm.\nA question about <parking> & seating\./);
  assert.match(mail.htmlContent, /&lt;parking&gt; &amp; seating/);
  assert.doesNotMatch(mail.subject, /parking/);
});

test('missing or whitespace-only visit notes are fine; invalid or overlong input is rejected', async () => {
  for (const visitNotes of [undefined, ' \n\t ']) {
    const {handler, calls} = setup();
    assert.equal((await request(handler, {...signup(), visitNotes})).code, 201);
    assert.doesNotMatch(JSON.parse(calls[2].options.body).textContent, /Tell us about your visit/);
  }
  for (const visitNotes of [null, {}, 'x'.repeat(501), 'bad\u0000note']) {
    const {handler, calls} = setup();
    assert.equal((await request(handler, {...signup(), visitNotes})).code, 400);
    assert.equal(calls.length, 0);
  }
});
