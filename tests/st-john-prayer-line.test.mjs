import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const page = readFileSync(new URL('../st-john-primitive-baptist/contact.html', import.meta.url), 'utf8');
const script = readFileSync(new URL('../st-john-primitive-baptist/js/events-contact.js', import.meta.url), 'utf8');
test('Prayer Line uses the main number and gives option 304 and callback instructions', () => {
  assert.match(page, /href="#prayer-line"[^>]*>Prayer Line/);
  const section = page.split('<section id="prayer-line"')[1].split('</section>')[0];
  assert.match(section, /href="tel:\+17274431861">Call the Prayer Line/);
  assert.match(section, /dial <strong>304<\/strong>/);
  assert.match(section, /any day of the week/);
  assert.match(section, /will call you back/);
  assert.doesNotMatch(section, /mailto:|<form|<input/);
});
test('Prayer Line no longer uses the email draft; visitor and general contact stay separate', () => {
  assert.doesNotMatch(script, /prayer-signup|Prayer%20Line%20Signup/);
  assert.match(page, /id="visitor-signup-form"/);
  assert.match(page, /id="contact-form"/);
  assert.match(script, /querySelector\('#contact-form'\)/);
  assert.doesNotMatch(page, /id="join-our-church-family"/);
});
