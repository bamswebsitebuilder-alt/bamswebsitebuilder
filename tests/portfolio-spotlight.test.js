import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('all Portfolio entry points keep case studies and a static bilingual spotlight', () => {
  for (const page of ['portfolio.html','portfolio/index.html','es/portfolio.html','es/portfolio/index.html']) {
    const html = read(page);
    const spotlight = html.match(/<section class="bam-spotlight"[\s\S]*?<\/section>/)?.[0];
    assert.ok(spotlight,page);
    assert.equal((spotlight.match(/data-spotlight-card/g)||[]).length,4,page);
    assert.equal((spotlight.match(/data-spotlight-best hidden/g)||[]).length,4,page);
    assert.match(spotlight, page.startsWith('es/') ? /Lo mejor de la semana/ : /Best of the Week/);
    assert.match(html, /id="scottie-bonding-agency-project"/,page);
    assert.match(html, /src="\/js\/portfolio-spotlight.js" defer/,page);
  }
});
