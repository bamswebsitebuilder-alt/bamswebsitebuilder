import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const root = new URL('../', import.meta.url);
const read = name => readFileSync(new URL(name, root), 'utf8');

test('BAM public footers retain policy access and compact bilingual resource links', () => {
  let shared = 0;
  for (const folder of ['', 'es/']) {
    for (const file of readdirSync(new URL(folder, root)).filter(n => n.endsWith('.html'))) {
      const html = read(folder + file);
      const footer = html.match(/<footer class="home-footer">[\s\S]+?<\/footer>/)?.[0];
      if (!footer) continue;
      shared++;
      assert.match(footer, /href="\/privacy-policy"/, folder+file);
      if (/<h2>(Resources|Recursos)<\/h2>/.test(footer)) {
        assert.match(footer, /<details class="footer-extra"><summary>(More resources|Más recursos)<\/summary>/, folder+file);
        assert.match(footer, /href="\/(?:es\/)?website-review"/, folder+file);
        assert.match(footer, /href="\/(?:es\/)?booking"/, folder+file);
      }
    }
  }
  assert.ok(shared >= 74);
});

test('utility layouts keep privacy access and dynamic year without loading trackers', () => {
  for (const page of ['studio.html','client-portal.html','es/client-portal.html','package-quiz.html','502.html']) {
    const footer = read(page).match(/<footer class="bam-compact-footer">[\s\S]+?<\/footer>/)?.[0];
    assert.match(footer, /data-copyright-year/, page);
    assert.match(footer, /href="\/(?:es\/)?\?privacy=1"/, page);
    assert.match(footer, /href="\/privacy-policy"/, page);
  }
});
