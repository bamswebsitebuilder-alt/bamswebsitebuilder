import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const caseStudy = '/project-stories#scottie-bonding-agency';

test('BAM redirects the entire retired Scottie prefix, including download URLs', () => {
  const config = JSON.parse(read('vercel.json'));
  assert.deepEqual(config.redirects.slice(0, 2), [
    { source: '/scottie-bail-bonds.html', destination: caseStudy, statusCode: 303 },
    { source: '/scottie-bail-bonds/:path*', destination: caseStudy, statusCode: 303 },
  ]);
});

test('public marketing links retain the case study instead of advertising the old site', () => {
  for (const page of ['templates.html', 'es/templates.html', 'portfolio.html',
    'portfolio/index.html', 'es/portfolio.html', 'es/portfolio/index.html',
    'project-stories.html', 'es/project-stories.html', 'contact.html', 'js/studio.js']) {
    assert.doesNotMatch(read(page), /https:\/\/(?:www\.)?scottiebondingagency\.org|\/scottie-bail-bonds\//, page);
  }
  for (const prefix of ['', 'es/']) {
    assert.match(read(prefix + 'templates.html'), /project-stories#scottie-bonding-agency/);
    assert.match(read(prefix + 'project-stories.html'), /id="scottie-bonding-agency"/);
    assert.match(read(prefix + 'project-stories.html'), /\/images\/scottie-bonding-home\.webp/);
  }
  assert.match(read('contact.html'), /A custom site like Scottie Bonding Agency/i);
});
