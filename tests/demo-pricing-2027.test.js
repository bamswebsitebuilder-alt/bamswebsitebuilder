import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = p => fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const core = [
 'afterhours','afterhours-premium','auto-repair-premium','auto-repair-starter','bams-original','bb-movers',
 'blush-bloom','coaching-ladder','coffee-shop-premium','coffee-shop-starter','connectsphere','construction-premium',
 'construction-starter','dentist-office-premium','dentist-office-starter','ember-sage-kitchen','evergreen-lawn-care',
 'fitness-premium','fitness-starter','fleetflow','gather-co','gulf-coast-pro-wash','harbor-family-law','hometown-realty',
 'hvac-premium','hvac-starter','hype7v7','luxury-coastal-realty','medical-office-premium','medical-office-starter',
 'nightshift-car-meet','rainforest-glow','roofing-premium','roofing-starter','sterling-counsel','taletally',
 'titan-athletics','together-forward','velocity-drive-rentals','velvet-strand','vice-district'
].map(x=>x+'/index.html').concat(['galaxyarcade.html','game-breaker-sports.html','zeuswolfplayz.html']);
const price = s => Number(s.replace(/[^\d]/g,''));
test('44 distinct non-client designs have one clearly separated website investment panel',()=>{
 assert.equal(core.length,44);
 for(const file of core){
  const page=read(file);
  assert.equal((page.match(/class="dpc-wrap dpc-investment"/g)||[]).length,1,file);
  assert.match(page,/WEBSITE DESIGN BY BAM · SEPARATE FROM BUSINESS PRICES/,file);
  assert.match(page,/\/css\/demo-pricing-2027.css/,file);
  assert.match(page,/Hosting \$39\/mo or hosting & maintenance \$49\/mo/,file);
  const amount=page.match(/class="dpc-amount">(\$[\d,]+)</);
  if(amount){
   const base=price(amount[1]), options=page.match(/<ul class="dpc-addons">([\s\S]*?)<\/ul>/)[1];
   const sum=[...options.matchAll(/<strong>(\$[\d,]+)<\/strong>/g)].reduce((a,m)=>a+price(m[1]),base);
   assert.equal(price(page.match(/class="dpc-total">[\s\S]*?<strong>(\$[\d,]+)<\/strong>/)[1]),sum,file);
   if(base===850) assert.doesNotMatch(options,/Online store setup|Search engine optimization/,file);
  }
 }
});
test('industry price labels cover every service in the 16 service-business templates',()=>{
 const industry = core.filter(f=>/data-template-layout="industry"/.test(read(f)));
 assert.equal(industry.length,16);
 for(const f of industry){
  const s=read(f);
  assert.equal((s.match(/class="dpc-price"/g)||[]).length,6,f);
  assert.match(s,/Sample business estimates only|Illustrative self-pay examples only/,f);
  assert.match(s,/method="dialog"/,f);
 }
});
test('existing client and both church pages do not load the new demo styling',()=>{
 for(const f of ['st-john-primitive-baptist/index.html','st-john-coming-soon.html','cedar-grove-church/index.html',
  'blend-lab/index.html','blend-lab/es/index.html','kade-mercer/index.html','kade-mercer/es/index.html','scottie-bail-bonds/index.html']){
  assert.doesNotMatch(read(f),/demo-pricing-2027|dpc-investment/,f);
 }
});
test('both galleries keep client/church examples and original modal/quote links distinct',()=>{
 for(const file of ['templates.html','es/templates.html']){
  const s=read(file);
  for(const name of ['Scottie Bonding Agency','Kade Mercer','The Blend Lab','Cedar Grove Baptist Church']){
   const card=s.match(new RegExp('<article[^>]*data-name="'+name+'"[\\s\\S]*?<\\/article>'))?.[0];
   assert.ok(card,name);
   assert.doesNotMatch(card,/dpc-gallery/,name);
  }
  const cards=[...s.matchAll(/<article[^>]*data-name="([^"]+)"[\s\S]*?<\/article>/g)];
  assert.equal(cards.length,file.startsWith('es/')?34:36);
  for(const [card,name] of cards){
   assert.match(card,/class="bg-action"/,name);
   assert.match(card,/class="bg-quote" href="\/(?:es\/)?contact\?template=/,name);
   if(!['Scottie Bonding Agency','Kade Mercer','The Blend Lab','Cedar Grove Baptist Church'].includes(name)) assert.match(card,/class="dpc-gallery"/,name);
  }
 }
});
test('Spanish app and car-rental routes display localized pricing, not a different website plan',()=>{
 for(const file of ['connectsphere/es/index.html','velocity-drive-rentals/es/index.html','es/together-forward/index.html']){
  const s=read(file); assert.match(s,/DISEÑO WEB DE BAM · NO ES UN PRECIO DEL NEGOCIO/,file);
  assert.match(s,/Hosting \$39\/mes o hosting y mantenimiento \$49\/mes/,file);
 }
});
