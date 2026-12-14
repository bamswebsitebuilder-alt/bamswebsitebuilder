import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clientsInArchiveView, isArchivedClient, setClientArchived } from '../js/admin-client-archive.js';

const fixture = (profile = { role: 'client', email: 'client@example.invalid', custom: 'keep' }) => {
  const profileRef = { id: 'client-fixture' };
  const writes = [];
  const config = {
    profileRef, administratorUid: 'admin-fixture',
    transact: (operation) => operation({
      async get(ref) {
        assert.equal(ref, profileRef);
        return { exists: () => profile !== null, data: () => profile };
      },
      update(ref, fields) {
        assert.equal(ref, profileRef);
        writes.push(fields);
        Object.assign(profile, fields);
      }
    })
  };
  return { config, profile, writes };
};

test('archive and restore only affect visibility in the client list', async () => {
  const { config, profile, writes } = fixture();
  const all = [profile, { role: 'client', email: 'other@example.invalid' }];
  assert.deepEqual(clientsInArchiveView(all), all);
  await setClientArchived({ ...config, archived: true });
  assert.deepEqual(writes, [{ adminListArchived: true }]);
  assert.deepEqual(clientsInArchiveView(all), [all[1]]);
  assert.deepEqual(clientsInArchiveView(all, true), [profile]);
  assert.equal(all.length, 2);
  await setClientArchived({ ...config, archived: false });
  assert.deepEqual(writes[1], { adminListArchived: false });
  assert.deepEqual(clientsInArchiveView(all), all);
  assert.equal(profile.role, 'client');
  assert.equal(profile.email, 'client@example.invalid');
  assert.equal(profile.custom, 'keep');
});

test('already-archived requests do not duplicate writes', async () => {
  const { config, writes } = fixture({ role: 'client', adminListArchived: true });
  await setClientArchived({ ...config, archived: true });
  assert.deepEqual(writes, []);
});

test('never archives a missing, non-client, or operator profile', async () => {
  for (const profile of [null, { role: 'admin' }, { role: 'unknown' }]) {
    const { config, writes } = fixture(profile);
    await assert.rejects(setClientArchived({ ...config, archived: true }));
    assert.deepEqual(writes, []);
  }
  const { config, writes } = fixture();
  await assert.rejects(setClientArchived({ ...config, archived: true, administratorUid: config.profileRef.id }));
  await assert.rejects(setClientArchived({ ...config, archived: true, administratorUid: null }));
  assert.deepEqual(writes, []);
});

test('both admin pages wire the selector and status to the updated asset', () => {
  for (const page of ['admin-dashboard.html', 'es/admin-dashboard.html']) {
    const html = readFileSync(new URL('../' + page, import.meta.url), 'utf8');
    assert.match(html, /<label for="client-list-view">/);
    assert.match(html, /<option value="active">/);
    assert.match(html, /<option value="archived">/);
    assert.match(html, /id="client-archive-status" role="status"/);
    assert.match(html, /admin-dashboard\.js\?v=20261214-upload-client-filter/);
  }
});

test('the dashboard list confirms archive, renders restore and leaves other client consumers alone', async () => {
  const vm = await import('node:vm');
  const source = readFileSync(new URL('../js/admin-dashboard.js', import.meta.url), 'utf8');
  const section = source.slice(source.indexOf('const changeClientArchive'), source.indexOf('/* =========================================================\n   PROJECT LIST'));
  for (const spanish of [false, true]) {
    const element = () => ({
      children: [], handlers: {}, disabled: false,
      replaceChildren() { this.children = []; },
      append(...children) { this.children.push(...children); },
      appendChild(child) { this.append(child); },
      addEventListener(type, fn) { this.handlers[type] = fn; },
      setAttribute() {}, focus() {}
    });
    const clientList = element();
    const clientListView = element();
    clientListView.value = 'active';
    const profile = { id: 'client-fixture', role: 'client', fullName: 'Test Client' };
    const admin = { uid: 'admin-fixture' };
    const clientRecords = [profile];
    const effects = [];
    let confirmed = false;
    const c = vm.createContext({
      clientRecords, clientList, clientListView, clientArchiveStatus: element(), clientArchivePending: new Set(),
      currentAdmin: admin, auth: { currentUser: admin }, firstClientSnapshotLoaded: true, spanish,
      getClientLabel: record => record.fullName,
      clientsInArchiveView, isArchivedClient,
      setClientArchived: async ({ archived }) => { effects.push(archived); profile.adminListArchived = archived; },
      doc: () => ({ id: profile.id }), db: {}, document: { createElement: element, body: {}, activeElement: {} },
      window: { confirm: () => confirmed }, showStatus() {}, hideStatus() {}
    });
    vm.runInContext(section + '\nrenderClients();', c);
    const action = () => clientList.children[0].children[1];
    assert.equal(action().textContent, spanish ? 'Archivar' : 'Archive');
    await action().handlers.click();
    assert.deepEqual(effects, []);
    confirmed = true;
    await action().handlers.click();
    assert.equal(clientRecords.length, 1);
    assert.equal(clientList.children[0].textContent, spanish ? 'No hay clientes activos.' : 'No active clients.');
    clientListView.value = 'archived';
    clientListView.handlers.change();
    assert.equal(action().textContent, spanish ? 'Restaurar' : 'Restore');
    await action().handlers.click();
    assert.deepEqual(effects, [true, false]);
    clientListView.value = 'active';
    clientListView.handlers.change();
    assert.equal(action().textContent, spanish ? 'Archivar' : 'Archive');
    c.auth.currentUser = { uid: 'different-account' };
    await action().handlers.click();
    assert.deepEqual(effects, [true, false]);
  }
});
