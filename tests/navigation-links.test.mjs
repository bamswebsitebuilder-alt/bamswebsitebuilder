import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const root=new URL('../',import.meta.url);
const read=name=>readFileSync(new URL(name,root),'utf8');
test('homepage delivery CTA points to a present package comparison',()=>{
  assert.match(read('index.html'),/href="\/prices#compare">Compare delivery estimates/);
  assert.match(read('prices.html'),/id="compare"/);
});
test('website payment plans has a dedicated page in both languages', () => {
  const config = JSON.parse(read('vercel.json'));
  assert.ok(!config.redirects.some(rule => ['/subscriptions', '/subscriptions.html'].includes(rule.source)));
  const sitemap = read('sitemap.xml');
  assert.match(sitemap, /<loc>https:\/\/www\.bamswebsitebuilder\.com\/subscriptions<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/www\.bamswebsitebuilder\.com\/es\/subscriptions<\/loc>/);
  const prices = read('prices.html');
  assert.equal((prices.match(/data-page="subscriptions" href="\/subscriptions"/g) || []).length, 2);
  assert.match(prices, /href="\/subscriptions">Website payment plans/);
  assert.doesNotMatch(read('js/navigation.js'), /setAttribute\('href', '\/prices#compare'\)/);
  for (const [page, language] of [['subscriptions.html', ''], ['es/subscriptions.html', '&amp;lang=es']]) {
    const plans = read(page);
    for (const name of ['starter', 'business', 'premium']) {
      assert.ok(plans.includes('/checkout?package=' + name + '&amp;payment=monthly' + language + '#ck-summary-title'), page + ': ' + name);
    }
  }
});
test('demo contact links and the ConnectSphere preview controls have valid destinations',()=>{
  for(const folder of ['', 'es/']) {
    assert.match(read(folder+'evergreen-lawn-care/index.html'),/id="contact"/);
    for(const page of ['prices','portfolio','templates']) {
      const content=read(folder+'lawn-care-portfolio/'+page+'.html');
      assert.ok(content.includes('href="/'+folder+'evergreen-lawn-care#contact"'));
    }
    for(const sub of ['', 'es/']) {
      const html=read(folder+'connectsphere/'+sub+'index.html');
      for(const id of ['home','explore','friends']) {
        assert.ok(html.includes('id="'+id+'"')&&html.includes('href="#'+id+'"'));
      }
      assert.doesNotMatch(html,/href="#(?:messages|notifications|communities|saved|settings)"/);
    }
  }
});
