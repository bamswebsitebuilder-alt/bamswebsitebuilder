import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {nextDeaconSunday} from '../st-john-primitive-baptist/js/deacon-sunday.js';

const schedule = {1: 'Sample 1', 2: 'Sample 2', 3: 'Sample 3', 4: 'Sample 4', 5: 'Sample 5'};
test('uses the upcoming Sunday and stays on the current Sunday in Eastern Time', () => {
  const a = nextDeaconSunday(new Date('2027-01-02T13:00:00Z'), schedule);
  assert.deepEqual(a, {ordinal: 1, date: '2027-01-03', displayDate: 'January 3, 2027', deacon: 'Sample 1'});
  assert.equal(nextDeaconSunday(new Date('2027-01-04T04:59:59Z'), schedule).ordinal, 1);
  assert.equal(nextDeaconSunday(new Date('2027-01-04T05:00:00Z'), schedule).ordinal, 2);
});
test('handles a fifth Sunday, month change, Eastern daylight time, and an unassigned Sunday', () => {
  assert.equal(nextDeaconSunday(new Date('2027-01-31T16:00:00Z'), schedule).deacon, 'Sample 5');
  assert.equal(nextDeaconSunday(new Date('2027-02-01T16:00:00Z'), schedule).date, '2027-02-07');
  assert.equal(nextDeaconSunday(new Date('2027-08-02T03:59:59Z'), schedule).date, '2027-08-01');
  assert.equal(nextDeaconSunday(new Date('2027-08-02T04:00:00Z'), schedule).date, '2027-08-08');
  assert.equal(nextDeaconSunday(new Date('2027-01-31T16:00:00Z'), {1: 'Sample 1'}).deacon, '');
});
test('membership preview has three checkboxes, optional email and address, and cannot submit', () => {
  const html = readFileSync(new URL('../st-john-primitive-baptist/contact.html', import.meta.url), 'utf8');
  const membership = html.split('<section id="join-our-church-family"')[1].split('</section>')[0];
  assert.equal([...membership.matchAll(/type="checkbox"/g)].length, 3);
  assert.match(membership, /id="membership-name"[^>]* required/);
  assert.match(membership, /id="membership-phone"[^>]* required/);
  assert.doesNotMatch(membership, /id="membership-(email|address)"[^>]* required/);
  assert.match(membership, /<button type="button"[^>]* disabled>/);
  assert.doesNotMatch(membership, /<form|name=|mailto:/);
});
