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
