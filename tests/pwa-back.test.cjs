const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');

const source = readFileSync(new URL('../js/theme-init.js', require('node:url').pathToFileURL(__filename)), 'utf8');

function openPage({ installed = true, ios = true, pathname = '/prices', lang = 'en',
  referrer = 'https://www.example.com/', previous, modern = false, homeHistory = 2,
  framed = false, loading = false, theme = null, skipClass = '' } = {}) {
  const listeners = {};
  const events = {};
  const rows = [];
  const head = [];
  const location = new URL(pathname, 'https://www.example.com/');
  const make = () => ({
    children: [], handlers: {},
    append(...children) { this.children.push(...children); },
    addEventListener(name, callback) { this.handlers[name] = callback; },
    setAttribute() {}, matches() { return false; }
  });
  const body = make();
  body.children = rows;
  if (skipClass) rows.push({
    id: 'skip',
    matches: (selector) => selector.split(',').map((part) => part.trim()).includes('a.' + skipClass),
    after: (row) => rows.splice(1, 0, row)
  });
  body.prepend = (row) => { rows.unshift(row); };
  const document = {
    referrer, body, readyState: loading ? 'loading' : 'complete',
    documentElement: { lang, dataset: {}, style: {} },
    createElement: make,
    querySelector: (selector) => selector === 'meta[name="theme-color"]' ? (document.themeColor ??= {}) : null,
    getElementById: (id) => rows.find((row) => row.id === id),
    head: { append: (node) => head.push(node), appendChild: (node) => head.push(node) },
    addEventListener(name, callback) { listeners[name] = callback; }
  };
  let backs = 0;
  const history = { length: homeHistory, back: () => { backs++; } };
  const navigator = { standalone: installed && ios };
  const window = {
    matchMedia: () => ({ matches: installed && !ios }),
    navigation: modern ? {
      entries: () => previous ? [{ url: previous }, { url: location.href }] : [{ url: location.href }],
      currentEntry: { index: previous ? 1 : 0 }, canGoBack: Boolean(previous),
      addEventListener(name, callback) { events[name] = callback; }
    } : undefined,
    addEventListener(name, callback) { events[name] = callback; }
  };
  window.top = framed ? {} : window;
  runInNewContext(source, { window, document, location, history, navigator, URL,
    localStorage: { getItem: () => theme } });
  return { rows, document, events, listeners, head,
    get label() { return rows[0]?.children[0].children[1].textContent; },
    get href() { return rows[0]?.children[0].href; },
    click(options = {}) {
      let prevented = false;
      rows[0].children[0].handlers.click({ button: 0, ...options, preventDefault: () => { prevented = true; } });
      return { prevented, backs };
    }
  };
}

test('normal tabs and embedded previews do not render an app control', () => {
  assert.equal(openPage({ installed: false }).rows.length, 0);
  assert.equal(openPage({ framed: true }).rows.length, 0);
});

test('an installed iPhone page waits for its body and goes back within the site', () => {
  const app = openPage({ loading: true, theme: 'light' });
  assert.equal(app.rows.length, 0);
  app.listeners.DOMContentLoaded();
  assert.equal(app.document.documentElement.dataset.theme, 'light');
  assert.equal(app.label, 'Back');
  assert.deepEqual(app.click(), { prevented: true, backs: 1 });
});

test('Spanish standalone pages go back or offer localized Home without safe history', () => {
  const app = openPage({ ios: false, pathname: '/es/booking', lang: 'es', referrer: 'https://pay.example.net/' });
  assert.equal(app.label, 'Inicio');
  assert.equal(app.href, '/es/');
  assert.deepEqual(app.click(), { prevented: false, backs: 0 });
  app.document.referrer = 'https://www.example.com/es/';
  app.events.pageshow();
  assert.equal(app.label, 'Atrás');
  assert.deepEqual(app.click({ metaKey: true }), { prevented: false, backs: 0 });
  assert.deepEqual(app.click(), { prevented: true, backs: 1 });
});

test('the current Navigation API is preferred over the referrer', () => {
  assert.equal(openPage({ modern: true }).label, 'Home');
  const app = openPage({ modern: true, referrer: '', previous: 'https://www.example.com/booking' });
  assert.equal(app.label, 'Back');
  assert.deepEqual(app.click(), { prevented: true, backs: 1 });
  assert.equal(openPage({ modern: true, previous: 'https://other.example.net/' }).label, 'Home');
});

test('a fresh home launch has no redundant Home control', () => {
  for (const pathname of ['/', '/es/', '/index.html', '/es/index.html']) {
    assert.equal(openPage({ pathname, homeHistory: 1 }).rows[0].hidden, true);
  }
});

test('the shared skip link stays before the standalone Back control', () => {
  for (const skipClass of ['site-skip-link', 'skip-link', 'skip-to-content']) {
    const app = openPage({ skipClass });
    assert.deepEqual(app.rows.map(({ id }) => id), ['skip', 'bam-app-back-bar']);
  }
});

test('current dark default, saved light, and copyright bootstrap all survive', () => {
  for (const [saved, expected, color] of [[null, 'dark', '#090909'], ['light', 'light', '#ffffff']]) {
    const app = openPage({ installed: false, theme: saved });
    assert.equal(app.document.documentElement.dataset.theme, expected);
    assert.equal(app.document.documentElement.style.colorScheme, expected);
    assert.equal(app.document.themeColor.content, color);
    assert.ok(app.head.some(node => node.src === '/js/copyright-year.js'));
  }
});

test('site worker refreshes the current theme, navigation and copyright scripts', () => {
  const worker = readFileSync(new URL('../service-worker.js', require('node:url').pathToFileURL(__filename)), 'utf8');
  const assets = worker.match(/const FRESH_THEME_ASSETS = new Set\(\[([\s\S]*?)\]\)/)?.[1] || '';
  for (const path of ['/js/theme-init.js', '/js/copyright-year.js', '/js/navigation.js', '/css/site-upgrades.css', '/js/cookie-consent.js']) {
    assert.ok(assets.includes("'" + path + "'"), path);
  }
});
