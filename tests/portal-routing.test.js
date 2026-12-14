import test from 'node:test';
import assert from 'node:assert/strict';
import { portalLoginUrl, loginDestination } from '../js/portal-routing.js';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const origin = 'https://www.bamswebsitebuilder.com';
test('agreement links survive login in both languages and for either role', () => {
  for (const prefix of ['', '/es']) {
    const source = new URL(`${origin}${prefix}/client-portal?registered=1#agreements`);
    const login = new URL(portalLoginUrl(source), origin);
    assert.equal(login.pathname, `${prefix}/login`);
    for (const role of ['client', 'admin']) {
      assert.equal(loginDestination({origin, requestedPage:login.searchParams.get('next'), role, spanish:!!prefix}), `${prefix}/client-portal?registered=1#agreements`);
    }
  }
});
test('ordinary login defaults and unsafe next URLs stay within the proper portal', () => {
  for (const role of ['client', 'admin']) {
    for (const requestedPage of [null, 'https://evil.example/client-portal#agreements', '//evil.example/client-portal', '/contact']) {
      assert.equal(loginDestination({origin, requestedPage, role, spanish:true}), `/es/${role === 'admin' ? 'admin' : 'client-portal'}`);
    }
  }
});

test('admin return links preserve language and panel only for administrator accounts', () => {
  for (const prefix of ['', '/es']) {
    for (const suffix of ['', '.html']) {
      const requestedPage = `${prefix}/admin-dashboard${suffix}?view=clients#projects`;
      assert.equal(loginDestination({origin, requestedPage, role:'admin', spanish:!!prefix}), `${prefix}/admin/projects?view=clients`);
      assert.equal(loginDestination({origin, requestedPage, role:'client', spanish:!!prefix}), `${prefix}/client-portal`);
    }
    const location = new URL(`${origin}${prefix}/admin-dashboard#projects`);
    const login = new URL(portalLoginUrl(location), origin);
    assert.equal(login.pathname, `${prefix}/login`);
    assert.equal(login.searchParams.get('next'), `${prefix}/admin/projects`);
    const direct = `${prefix}/admin/files?view=latest`;
    assert.equal(loginDestination({origin, requestedPage:direct, role:'admin', spanish:!!prefix}), direct);
    assert.equal(loginDestination({origin, requestedPage:direct, role:'client', spanish:!!prefix}), `${prefix}/client-portal`);
    assert.equal(portalLoginUrl(new URL(origin + direct)), `${prefix}/login?next=${encodeURIComponent(direct)}`);
  }
  for (const requestedPage of ['https://evil.example/admin-dashboard', '//evil.example/admin/files', '/contact', '/admin-dashboard/other', '/admin/not-a-tab', '/admin/files/subpath']) {
    assert.equal(loginDestination({origin, requestedPage, role:'admin', spanish:false}), '/admin');
  }
});

test('retired agreements bookmarks open Billing; ordinary hash navigation still works', () => {
  const handlers = {};
  const element = (id, panel) => ({id, dataset:{panel:id}, active:false,
    classList:{contains:name => panel && name === 'portal-panel', toggle(name,value){ if(name === 'active') this.active=value; }},
    setAttribute(){}, addEventListener(){}
  });
  const panels = ['dashboard','billing'].map(id=>element(id,true));
  const buttons = ['dashboard','billing'].map(id=>element(id,false));
  const location = {hash:'#agreements'};
  const context = {location, history:{replaceState(_a,_b,hash){location.hash=hash;}},
    window:{addEventListener(type,fn){handlers[type]=fn;}},
    document:{addEventListener(_type,fn){handlers.ready=fn;},
      getElementById(id){return panels.find(p=>p.id===id)||null;},
      querySelectorAll(selector){return selector === '.portal-panel' ? panels : selector === '.portal-nav-link[data-panel]' ? buttons : [];}
    }
  };
  vm.runInNewContext(readFileSync(new URL('../js/portal.js',import.meta.url),'utf8'),context);
  handlers.ready();
  assert.equal(panels[1].classList.active,true);
  assert.equal(location.hash,"#billing");
  location.hash='#dashboard'; handlers.hashchange();
  assert.equal(panels[0].classList.active,true);
  assert.equal(panels[1].classList.active,false);
  location.hash='#not-a-panel'; handlers.hashchange();
  assert.equal(panels[0].classList.active,true);
});
