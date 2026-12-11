import {readFileSync,existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');

for (const [path, locale, expectedCount] of [['templates.html','',35],['es/templates.html','/es',33]]) {
  test(path+' preserves the catalog and localized quote links', () => {
    const page=read(path);
    const cards=[...page.matchAll(/<article class="bg-card"[^>]+data-name="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)];
    assert.equal(cards.length,expectedCount);
    assert.deepEqual(cards.slice(0,3).map(([,name])=>name),['Ember Sage','Blush Bloom','Gulf Coast Pro Wash']);
    for(const [,name,card] of cards) {
      assert.equal([...card.matchAll(/class="bg-action"/g)].length,1,name);
      assert.ok(card.includes('class="bg-quote" href="'+locale+'/contact?template='),name);
    }
    for (const control of ['search','industry','feature','tier','sort','reset']) assert.ok(page.includes('id="bg-'+control+'"'));
    assert.match(page, /id="bg-status" role="status"/);
    assert.match(page, /<noscript>/);
    assert.match(page, /data-preview-placement/);
  });
}
test('Blush Bloom uses a real demo screenshot, not a concept render', () => {
  assert.ok(existsSync(new URL('../images/blush-bloom-gallery.webp',import.meta.url)));
  assert.match(read('blush-bloom/index.html'), /Nail Studio/);
});
