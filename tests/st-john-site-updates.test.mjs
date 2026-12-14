import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const context = {window:{}, Intl, Date};
vm.runInNewContext(fs.readFileSync(new URL('../st-john-primitive-baptist/js/worship-schedule.js', import.meta.url), 'utf8'), context);
const schedule = context.window.StJohnWorshipSchedule.nextSundayService;

test('Sunday countdown follows Eastern time in winter and daylight saving time', () => {
  for (const [now, expected] of [
    ['2026-12-06T12:00:00Z','2026-12-06T14:30:00Z'],
    ['2027-03-14T10:00:00Z','2027-03-14T13:30:00Z'],
    ['2027-11-07T11:00:00Z','2027-11-07T14:30:00Z'],
    ['2026-12-31T20:00:00Z','2027-01-03T14:30:00Z']
  ]) assert.equal(new Date(schedule(new Date(now)).start).toISOString(), new Date(expected).toISOString());
});
test('scheduled worship window does not invent a confirmed live broadcast', () => {
  assert.equal(schedule(new Date('2026-12-06T15:00:00Z')).scheduledWindow, true);
  const after = schedule(new Date('2026-12-06T17:30:00Z'));
  assert.equal(after.scheduledWindow, false);
  assert.equal(new Date(after.start).toISOString(), '2026-12-13T14:30:00.000Z');
});
test('all church pages have connected dropdowns, automatic year and valid local assets', () => {
  const root = new URL('../st-john-primitive-baptist/', import.meta.url);
  for (const file of fs.readdirSync(root).filter(name => name.endsWith('.html'))) {
    const s = fs.readFileSync(new URL(file,root),'utf8');
    assert(s.includes('id="about-submenu"'),file);
    assert(s.includes('id="ministries-submenu"'),file);
    assert(s.includes('js/site-updates.js'),file);
    assert(s.includes('id="year"'),file);
    for (const m of s.matchAll(/(?:src|href)="((?:css|js|image|docs)\/[^"?#]+)"/g)) assert(fs.existsSync(new URL(m[1],root)),file+' '+m[1]);
  }
  const deacons = fs.readFileSync(new URL('deacons.html',root),'utf8');
  const mothers = fs.readFileSync(new URL('mothers.html',root),'utf8');
  assert.equal((deacons.match(/<li>/g)||[]).length,7);
  assert.equal((mothers.match(/<li>/g)||[]).length,12);
  assert.equal((fs.readFileSync(new URL('articles-of-faith.html',root),'utf8').match(/class="faith-article"/g)||[]).length,16);
});

test('public Facebook feed refreshes on schedule and resume, preserving an engaged player', () => {
  let now = 0, reloads = 0, serviceWindow = false;
  const listeners = {}, windowListeners = {}, timers = [];
  let src = 'https://www.facebook.com/plugins/page.php?width=500';
  const frame = {get src(){return src;},set src(value){src=value;reloads++;}};
  const container = {querySelector:()=>frame,getBoundingClientRect:()=>({width:500})};
  const button = {addEventListener:(event,fn)=>{listeners.refresh=fn;},closest:()=>({contains:()=>true})};
  const doc = {hidden:false,activeElement:null,querySelectorAll:selector=>selector==='[data-facebook-feed]'?[container]:selector==='[data-refresh-facebook]'?[button]:[],addEventListener:(event,fn)=>{listeners[event]=fn;}};
  class Clock extends Date { static now(){return now;} }
  const sandbox = {document:doc,window:{addEventListener:(event,fn)=>{windowListeners[event]=fn;},StJohnWorshipSchedule:{nextSundayService:()=>({scheduledWindow:serviceWindow})}},matchMedia:()=>({addEventListener(){}}),Date:Clock,URL,Intl,setInterval:(fn,ms)=>{timers.push({fn,ms});},setTimeout:fn=>fn()};
  vm.runInNewContext(fs.readFileSync(new URL('../st-john-primitive-baptist/js/site-updates.js',import.meta.url),'utf8'),sandbox);
  const refresh = timers.find(timer=>timer.fn.name==='refreshUnattendedFeeds').fn;
  now=299999; refresh(); assert.equal(reloads,0);
  now=300000; refresh(); assert.equal(reloads,1);
  serviceWindow=true; now+=60000; refresh(); assert.equal(reloads,2);
  doc.hidden=true; now+=300000; refresh(); assert.equal(reloads,2);
  doc.hidden=false; listeners.visibilitychange(); assert.equal(reloads,3);
  doc.activeElement=frame; windowListeners.blur(); now+=60000; refresh(); assert.equal(reloads,3);
  listeners.refresh(); assert.equal(reloads,4);
  now+=60000; refresh(); assert.equal(reloads,5);
});

test('both demo homepage URLs show the welcome, visit essentials and the same worship player without duplicating dedicated pages', () => {
  const root = new URL('../st-john-primitive-baptist/', import.meta.url);
  const home = fs.readFileSync(new URL('index.html',root),'utf8');
  assert.equal(fs.readFileSync(new URL('home.html',root),'utf8'),home);
  const main = home.slice(home.indexOf('<main'),home.indexOf('</main>'));
  assert.deepEqual([...main.matchAll(/<section id="([^"]+)"/g)].map(m=>m[1]),['home','welcome','visit']);
  assert.equal((main.match(/<iframe /g)||[]).length,1);
  assert.match(main,/videos%2F1857598361792805/);
  assert.match(main,/StJohnPrimitiveBaptistChurch\/live/);
  assert.match(main,/1002 Palmetto Street/);
  assert.match(home,/data-worship-countdown/);
  assert.doesNotMatch(home,/preserved from the original church website/i);
  for (const [,target] of main.matchAll(/data-scroll-target="([^"]+)"/g)) assert(main.includes(`id="${target}"`),target);
  for (const page of ['about','pastor','ministries','sermons','events','contact','giving']) {
    assert(home.includes(`href="/st-john-primitive-baptist/${page}"`),page);
  }
});
