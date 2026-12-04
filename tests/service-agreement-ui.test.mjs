import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

for (const prefix of ['', 'es/']) {
  const locale = prefix ? 'Spanish' : 'English';
  test(locale + ': the client portal no longer offers service agreement signing', () => {
    const portal = read(prefix + 'client-portal.html');
    assert.doesNotMatch(portal, /(?:id|data-panel)="agreements"|service-agreement-(?:client|notices)|\/js\/service-agreements\.js|href="#agreements"/);
    assert.match(portal, /<a class="workspace-shortcut" href="#billing">/);
    assert.match(portal, /id="billing"[\s\S]*?id="client-agreements"/);
    assert.match(portal, /\/js\/agreements-client\.js/);
    assert.match(portal, /\/js\/hosting-client\.js/);
    assert.doesNotMatch(portal, /CON STRIPE/);
  });

  test(locale + ': admin no longer assigns service agreements but can issue quotes', () => {
    const portal = read(prefix + 'admin-dashboard.html');
    assert.doesNotMatch(portal, /(?:id|data-panel)="client-service-agreements"|id="service-agreement-(?:admin|form|preview)"|\/js\/service-agreements\.js/);
    assert.match(portal, /id="project-agreements"[\s\S]*?id="agreement-form"/);
    assert.match(portal, /\/js\/admin-dashboard\.js/);
  });
}
