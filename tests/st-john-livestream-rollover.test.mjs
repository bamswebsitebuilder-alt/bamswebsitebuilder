import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const root = new URL('../st-john-primitive-baptist/', import.meta.url);
const read = p => fs.readFileSync(new URL(p, root), 'utf8');
const at = s => Date.parse(s);
const NYE = '2026-12-31T18:30:00-05:00';
const JAN3 = '2027-01-03T09:30:00-05:00';
const JAN10 = '2027-01-10T09:30:00-05:00';
const video = 'https://www.facebook.com/StJohnPrimitiveBaptistChurch/videos/999999999999999/';
function element() {
  return {hidden:false, dataset:{}, textContent:'', children:[], setAttribute(){}, append(...nodes){this.children.push(...nodes);}, addEventListener(){}, dispatchEvent(){}, querySelector(){return null;}};
}
function simulate(page, mobile) {
  let now = at('2026-12-29T10:30:00-05:00');
  let state = 'live', videoId = '999999999999999', hasVideo = false;
  const listeners = {}, intervals = [];
  const html = read(page);
  const cards = [...html.matchAll(/<article class="upcoming-stream-card" data-event-countdown-name="([^"]+)"(?: hidden)? data-event-start="([^"]+)" data-event-expires="([^"]+)">/g)].map((m) => {
    const nodes = {};
    const card = {...element(), dataset:{eventCountdownName:m[1],eventStart:m[2],eventExpires:m[3]}, querySelector(s){return nodes[s] ??= element();}};
    return card;
  });
  const section = {...element(), hasAttribute:() => html.includes('data-next-livestream'), querySelectorAll:() => cards};
  const nodes = {};
  const banner = {...element(), querySelector(s){return nodes[s] ??= element();}};
  const document = {hidden:false, querySelectorAll(s){return s==='[data-worship-countdown]'?[banner]:s==='#upcoming-livestreams'?[section]:[];}, addEventListener(){}, createElement:element};
  class Clock extends Date {constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}}
  const window = {addEventListener(k,fn){listeners[k]=fn;}};
  const ctx = {window, document, Date:Clock, Intl, URL, Event, matchMedia:()=>({matches:!mobile,addEventListener(){}}), location:{protocol:'https:'}, setInterval(fn){intervals.push(fn);}, setTimeout(){}, fetch:async url=>({ok:true,json:async()=>url.includes('livestreams.json')?{'1471474951828902':hasVideo?video:null}:{connected:true,state,video:{id:videoId}}})};
  vm.runInNewContext(read('js/worship-schedule.js'),ctx);
  vm.runInNewContext(read('js/site-updates.js'),ctx);
  const update=intervals.find(fn=>fn.name==='update');
  const step=async s=>{now=at(s);update();await new Promise(resolve=>setImmediate(resolve));update();};
  return {step, cards, section, banner, nodes, schedule:window.StJohnWorshipSchedule,
    visible:()=>cards.filter(c=>!c.hidden).map(c=>c.dataset.eventStart),
    enableVideo(){hasVideo=true;}, replay(id='999999999999999'){state='replay';videoId=id;}};
}
for(const mobile of [false,true]) {
  test((mobile?'mobile':'desktop')+' viewport branch: countdown, verified completion, and fallback transitions',async()=>{
    const home = simulate('index.html',mobile);
    assert.deepEqual(home.visible(),[NYE]);
    assert.match(home.nodes['[data-countdown-label]'].textContent,/New Year’s Eve worship in/);
    assert.equal(home.nodes['[data-countdown-days]'].textContent,'02');
    await home.step(NYE);
    assert.equal(home.banner.children[0].hidden,false);
    assert.equal(home.banner.children[0].children[0].hidden,true);
    home.enableVideo();
    await home.step('2026-12-31T18:31:00-05:00');
    assert.equal(home.banner.children[0].children[0].hidden,false);
    home.replay('12345');
    await home.step('2026-12-31T19:00:00-05:00');
    assert.deepEqual(home.visible(),[NYE]);
    home.replay();
    await home.step('2026-12-31T19:01:00-05:00');
    assert.deepEqual(home.visible(),[JAN3]);
    assert.equal(home.banner.children[0].hidden,true);
    await home.step(JAN3);
    assert.equal(home.banner.children[0].hidden,false);
    await home.step('2027-01-03T12:30:00-05:00');
    assert.deepEqual(home.visible(),[JAN10]);
    await home.step('2027-01-10T12:30:00-05:00');
    assert.deepEqual(home.visible(),[]);
    assert.equal(home.schedule.nextWorshipService(new Date('2027-01-10T17:30:00Z')).start,at('2027-01-17T09:30:00-05:00'));
    const fallback=simulate('home.html',mobile);
    await fallback.step('2027-01-01T05:59:59-05:00');
    assert.deepEqual(fallback.visible(),[NYE]);
    await fallback.step('2027-01-01T06:00:00-05:00');
    assert.deepEqual(fallback.visible(),[JAN3]);
    const sermons=simulate('sermons.html',mobile);
    assert.deepEqual(sermons.visible(),[NYE,JAN3,JAN10]);
    await sermons.step('2027-01-01T06:00:00-05:00');
    assert.deepEqual(sermons.visible(),[JAN3,JAN10]);
    assert.match(read('sermons.html'),/videos%2F2423008691805951/);
  });
}
