import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

function execute(lines, year, rollAcrossMidnight = false) {
  let now = new Date(year, 11, 31, 23, 59, 59, 900).getTime();
  let pending;
  class FakeDate extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
  }
  const nodes = lines.map(data => ({
    data, length: data.length, parentElement: { closest: () => null },
    replaceData(start, size, value) { this.data = this.data.slice(0, start) + value + this.data.slice(start + size); },
  }));
  const footer = { parentElement: { closest: () => null } };
  const field = { textContent: '2026' };
  const events = {};
  const document = {
    readyState: 'loading',
    addEventListener(name, callback) { events[name] = callback; },
    querySelectorAll(selector) { return selector.startsWith('[data-current-year]') ? [field] : [footer]; },
    createTreeWalker() { let i = 0; return { nextNode: () => nodes[i++] }; },
  };
  const context = { document, window: { addEventListener() {} }, NodeFilter: { SHOW_TEXT: 4 },
    Date: FakeDate,
    clearTimeout() {}, setTimeout(callback, delay) { pending = { callback, delay }; } };
  vm.runInNewContext(readFileSync(new URL('../js/copyright-year.js', import.meta.url), 'utf8'), context);
  events.DOMContentLoaded();
  if (rollAcrossMidnight) {
    assert.ok(pending.delay <= 250);
    now += pending.delay;
    pending.callback();
  }
  return { text: nodes.map(node => node.data).join(''), field: field.textContent };
}

test('New Year advances plain and split notices, not business names and other dates', () => {
  assert.deepEqual(
    execute(['© ', '2026', ' BAM’s Website Builder. Established 2025.\n', 'Copyright 2026 Example 2024 Club.'], 2027),
    { text: '© 2027 Bam’s Website Builder™. Established 2025.\nCopyright 2027 Example 2024 Club.', field: '2027' }
  );
});

test('year ranges retain their original first year and future notices do not regress', () => {
  assert.equal(execute(['© 2023–2026 Business. © 2030 Future site.'], 2027).text,
    '© 2023–2027 Business. © 2030 Future site.');
});

test('downloaded Studio websites have a self-contained footer; sandbox previews run no script', () => {
  const studio = readFileSync(new URL('../js/studio.js', import.meta.url), 'utf8');
  assert.match(studio, /data-copyright-year>\$\{new Date\(\).getFullYear\(\)\}/);
  assert.match(studio, /preview \? '' : '<script>document\.querySelector/);
});

 test('footer branding is normalized without duplicating the trademark', () => {
  assert.equal(execute(['Website created by BAM\'s Website Builder™. © 2026 Example Club.'], 2026).text, 'Website created by Bam’s Website Builder™. © 2026 Example Club.');
});

 test('an open page advances both a footer range and a marked year after midnight', () => {
  assert.deepEqual(execute(['© 2023–2026 Business.'], 2026, true),
    { text: '© 2023–2027 Business.', field: '2027' });
});
