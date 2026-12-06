import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source = fs.readFileSync(new URL('../js/navigation.js', import.meta.url), 'utf8');
function page(path, language='en', hash='') {
  const events = {}, windowEvents = {}, bands = [];
  const classes = () => { const values=new Set(); return {toggle(k,on){on?values.add(k):values.delete(k)}, contains(k){return values.has(k)}}; };
  const element = () => ({classList:classes(),attributes:{},listeners:{},hidden:false,
    setAttribute(k,v){this.attributes[k]=v},addEventListener(k,v){this.listeners[k]=v},getClientRects(){return [{}]},
    focus(){document.activeElement=this},querySelector(){return null},querySelectorAll(){return []}});
  const first=element(),last=element(),toggle=element(),overlay=element(),close=element(),header=element(),menu=element();
  menu.querySelector=s=>s==='.mobile-theme-section'?element():s==='a, button'?first:null;
  menu.querySelectorAll=()=>[close,first,last];
  menu.contains=e=>e===close||e===first||e===last;
  const document={readyState:'complete',activeElement:toggle,
    documentElement:{lang:language,dataset:{},style:{}},body:{classList:classes()},head:{append(){}},
    getElementById(id){return {'menu-toggle':toggle,'mobile-menu':menu,'menu-overlay':overlay,'mobile-menu-close':close,'site-header':header}[id]},
    querySelector(s){return s==='.mobile-menu'?menu:s==='footer'?{insertAdjacentElement(_,band){bands.push(band)}}:null},
    querySelectorAll(){return []},createElement(){return element()},addEventListener(k,v){events[k]=v}};
  const window={addEventListener(k,v){windowEvents[k]=v},matchMedia(){return {matches:false,addEventListener(){}}},requestAnimationFrame(cb){cb()},scrollY:0};
  vm.runInNewContext(source,{document,window,location:{pathname:path,hash},navigator:{},localStorage:{getItem(){return 'dark'}}});
  const clickToggle = () => toggle.listeners.click({ preventDefault(){}, stopPropagation(){} });
  return {document,menu,toggle,overlay,close,first,last,events,windowEvents,bands,clickToggle};
}
test('quote prompt uses the correct language for English, Spanish, and HTML aliases',()=>{
  for (const [path,lang,target] of [['/portfolio','en','/contact'],['/es/portfolio','es','/es/contact'],['/es/portfolio.html','es','/es/contact'],['/subscriptions.html','en','/contact']]) {
    const p=page(path,lang);assert.equal(p.bands.length,1);assert.ok(p.bands[0].innerHTML.includes(`href="${target}"`));
  }
  for (const path of ['/','/es/','/contact','/es/contact','/login','/es/client-portal']) assert.equal(page(path).bands.length,0);
});
test('closed drawer is inert; open drawer traps keyboard focus and Escape restores the trigger',()=>{
  const p=page('/');assert.equal(p.menu.inert,true);p.clickToggle();
  assert.equal(p.menu.inert,false);assert.equal(p.toggle.attributes['aria-expanded'],'true');assert.equal(p.document.activeElement,p.close);
  let prevented=false;p.events.keydown({key:'Tab',shiftKey:true,preventDefault(){prevented=true}});
  assert.equal(prevented,true);assert.equal(p.document.activeElement,p.last);
  p.events.keydown({key:'Tab',shiftKey:false,preventDefault(){}});assert.equal(p.document.activeElement,p.close);
  p.events.keydown({key:'Escape'});assert.equal(p.menu.inert,true);assert.equal(p.toggle.attributes['aria-expanded'],'false');assert.equal(p.document.activeElement,p.toggle);
});
test('overlay and close button both close the mobile drawer',()=>{
  const p=page('/');for (const button of [p.overlay,p.close]) {p.clickToggle();button.listeners.click();assert.equal(p.menu.inert,true);assert.equal(p.document.activeElement,p.toggle)}
});

test('a malformed fragment on a missing page does not interrupt menu initialization', () => {
  const p = page('/missing-page', 'en', '#%');
  p.clickToggle();
  assert.equal(p.toggle.attributes['aria-expanded'], 'true');
  p.windowEvents.hashchange();
  p.events.keydown({key: 'Escape'});
  assert.equal(p.toggle.attributes['aria-expanded'], 'false');
});

test('following a link injected into the drawer closes it',()=>{
  const p=page('/');
  p.clickToggle();
  p.menu.listeners.click({target:{closest:(selector)=>selector==='a[href]'?p.first:null}});
  assert.equal(p.menu.inert,true);
  assert.equal(p.toggle.attributes['aria-expanded'],'false');
});


test('the initial page load keeps an open drawer while a restored history entry closes it', () => {
  const p = page('/');
  p.clickToggle();
  p.windowEvents.pageshow({ persisted: false });
  assert.equal(p.toggle.attributes['aria-expanded'], 'true');
  p.windowEvents.pageshow({ persisted: true });
  assert.equal(p.toggle.attributes['aria-expanded'], 'false');
});
