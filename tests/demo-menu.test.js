import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';

const source = readFileSync(new URL('../js/demo-menu.js', import.meta.url), 'utf8');

test('demo menu keeps visible and announced state in sync through link, Escape and resize', () => {
  const { window } = new JSDOM(`
    <button data-demo-menu aria-expanded="false" aria-controls="links">Menu</button>
    <nav id="links"><a href="#target"><span>Go to section</span></a></nav>
    <main id="target"></main>
  `, { runScripts: 'outside-only' });
  const { document } = window;
  const toggle = document.querySelector('button');
  const panel = document.querySelector('nav');
  window.eval(source);

  function assertState(open) {
    assert.equal(toggle.getAttribute('aria-expanded'), String(open));
    assert.equal(toggle.getAttribute('aria-label'), open ? 'Close menu' : 'Open menu');
    assert.equal(panel.classList.contains('open'), open);
  }

  for (const close of [
    () => panel.querySelector('span').click(),
    () => document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' })),
  ]) {
    toggle.click();
    assertState(true);
    panel.querySelector('a').focus();
    close();
    assertState(false);
    assert.equal(document.activeElement, toggle);
  }

  toggle.click();
  window.dispatchEvent(new window.Event('resize'));
  assertState(false);
  window.close();
});
