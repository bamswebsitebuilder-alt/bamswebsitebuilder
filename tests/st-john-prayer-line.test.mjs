import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

const script = readFileSync(new URL('../st-john-primitive-baptist/js/events-contact.js', import.meta.url), 'utf8');
const page = readFileSync(new URL('../st-john-primitive-baptist/contact.html', import.meta.url), 'utf8');

function load({name = 'Sample Visitor & Family', valid = true} = {}) {
  const status = {textContent: ''};
  let submit;
  const form = {hidden: true, reportValidity: () => valid, addEventListener(type, cb) { if (type === 'submit') submit = cb; }};
  const document = {querySelectorAll: () => [], addEventListener() {}, querySelector(sel) {
    return sel === '#prayer-signup-form' ? form : sel === '#prayer-signup-status' ? status : null;
  }};
  const window = {location: {href: ''}, addEventListener() {}};
  runInNewContext(script, {document, window, setTimeout: () => 1, clearTimeout() {},
    FormData: class {get(key) { assert.equal(key, 'name'); return name; }}});
  return {form, window, status, submit() {
    let prevented = false; submit({preventDefault() { prevented = true; }}); assert(prevented);
  }};
}

test('Prayer Line has a separate Contact section with a direct email fallback', () => {
  assert.match(page, /href="#prayer-line"[^>]*>Prayer Line Signup/);
  const section = page.split('<section id="prayer-line"')[1].split('</section>')[0];
  assert.match(section, /id="prayer-signup-form"[^>]* hidden/);
  assert.match(section, /href="mailto:sjPBc@tampabay.rr.com\?subject=Prayer%20Line%20Signup"/);
  assert.doesNotMatch(section, /\/api\/|<textarea/);
});

test('signup prepares a correctly encoded draft for the public church inbox', () => {
  const t = load();
  assert.equal(t.form.hidden, false);
  t.submit();
  const url = new URL(t.window.location.href);
  assert.equal(url.protocol, 'mailto:');
  assert.equal(url.pathname, 'sjPBc@tampabay.rr.com');
  assert.equal(url.searchParams.get('subject'), 'Prayer Line Signup');
  assert.match(url.searchParams.get('body'), /Name: Sample Visitor & Family$/);
  assert.match(t.status.textContent, /Nothing has been sent yet/);
});

test('empty names and invalid inputs never open a draft', () => {
  for (const fixture of [{name: '  '}, {valid: false}]) {
    const t = load(fixture);
    t.submit();
    assert.equal(t.window.location.href, '');
  }
});
