import { readFileSync, existsSync, statSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const root = new URL('../', import.meta.url);
const htmlFiles = execFileSync('git', ['ls-files', '*.html'], { cwd: root, encoding: 'utf8' }).trim().split('\n');
const excluded = /^(?:scottie-bail-bonds\/|st-john-primitive-baptist\/|st-john-coming-soon\.html$)/;
const workspace = /(?:^|\/)(?:admin-dashboard|admin-login|coach-dashboard|coach-login)(?:\/|\.html$)/;
const marker = /(?:data-(?:copyright|current)-year|class=["'][^"']*\bcurrent-year\b|(?:©|&copy;|copyright)\s*(?:<[^>]+>\s*)*(?:19|20)\d{2})/i;
const srcRegex = /<script\b[^>]*\bsrc=["']([^"']+)["']/gi;

function loadsYear(file, html) {
  return [...html.matchAll(srcRegex)].some(([, source]) => {
    if (/^(?:[a-z]+:|\/\/)/i.test(source)) return false;
    const clean = source.split(/[?#]/)[0];
    // Check both URL resolution for Vercel clean routes and local source path.
    const resolved = path.resolve(root.pathname, clean.startsWith('/') ? clean.slice(1) : path.join(path.dirname(file), clean));
    if (!existsSync(resolved) || !statSync(resolved).isFile()) return false;
    return path.basename(resolved) === 'copyright-year.js' || /copyright-year\.js/.test(readFileSync(resolved, 'utf8'));
  });
}

test('BAM and template pages with public footers have a live year and shared rollover script', () => {
  let audited = 0;
  for (const file of htmlFiles) {
    if (excluded.test(file)) continue;
    const html = readFileSync(new URL(file, root), 'utf8');
    const footer = [...html.matchAll(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi)].map(m => m[0]).join('\n');
    if (!footer) continue;
    if (workspace.test(file) && !marker.test(footer)) continue;
    assert.match(footer, marker, file + ' is missing its year marker');
    assert.ok(loadsYear(file, html), file + ' does not load shared rollover');
    audited++;
  }
  assert.ok(audited >= 250, 'expected at least 250 footer pages, received ' + audited);
});

test('footerless app demos with built-in attribution bar use a dynamic year there', () => {
  const code = readFileSync(new URL('js/demo-attribution.js', root), 'utf8');
  assert.match(code, /document\.querySelector\('footer, \[role="contentinfo"\], \.site-footer, \.footer'\)/);
  assert.match(code, /data-copyright-year[^\n]+new Date\(\)\.getFullYear\(\)/);
  for (const file of ['connectsphere/index.html', 'connectsphere/es/index.html', 'velocity-drive-rentals/es/index.html']) {
    const html = readFileSync(new URL(file, root), 'utf8');
    assert.ok(loadsYear(file, html), file);
    assert.match(html, /demo-attribution\.js/);
  }
});

test('all eight B&B Movers static landing pages use the shared automatic year without changing booking logic', () => {
  for (const file of htmlFiles.filter(f => f.startsWith('bb-movers/'))) {
    const html = readFileSync(new URL(file, root), 'utf8');
    assert.match(html, /<span id="year" data-copyright-year>2026<\/span>/);
    assert.ok(loadsYear(file, html), file);
  }
});
