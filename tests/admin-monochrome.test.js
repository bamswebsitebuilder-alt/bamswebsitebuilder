import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { adminPanelPath, adminRoute } from "../js/admin-routing.js";

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
const source = read("js/admin-dashboard.js");
const navigation = source.slice(source.indexOf("const setActivePanel ="), source.indexOf("navigationButtons.forEach((button) => {\n  button.addEventListener"));

test("Overview and each dashboard tab use a clean URL and keep the query string", () => {
  for (const spanish of [false, true]) {
    const root = spanish ? "/es/admin" : "/admin";
    const location = { pathname: `${root}-dashboard`, search: "?source=bookmark", hash: "#overview" };
    const panels = ["overview", "files", "notifications"].map(id => ({id, classList: { toggle: (_c, active) => { if (active) location.active = id; } }}));
    const replacements = [], entries = [];
    let notifications = 0;
    const state = {};
    const navigate = (previous, _unused, url) => {
      assert.equal(previous, state);
      const parsed = new URL(url, "https://example.test");
      Object.assign(location, { pathname: parsed.pathname, hash: parsed.hash, search: parsed.search });
    };
    const scope = {
      panels, location, navigationButtons: [], adminPanelPath, spanish,
      history: { state,
        replaceState: (...args) => { navigate(...args); replacements.push(args[2]); },
        pushState: (...args) => { navigate(...args); entries.push(args[2]); }
      },
      document: { querySelector: () => null },
      window: { scrollTo() {} }, markNotificationsSeen: () => { notifications++; }
    };
    runInNewContext(navigation + `\nsetActivePanel("overview", {replace:true}); setActivePanel("files"); setActivePanel("invalid");`, scope);
    assert.deepEqual(replacements, [root + location.search]);
    assert.deepEqual(entries, [root + "/files" + location.search]);
    assert.equal(location.active, "files");
    runInNewContext(`setActivePanel("notifications"); setActivePanel("overview");`, scope);
    assert.equal(notifications, 1);
    assert.equal(entries.at(-1), root + location.search);
  }
});

test("all rendered tabs map to the corresponding localized rewrite and preserve old bookmarks", () => {
  const config = JSON.parse(read("vercel.json"));
  for (const [path, spanish] of [["admin-dashboard.html", false], ["es/admin-dashboard.html", true]]) {
    const root = spanish ? "/es/admin" : "/admin";
    const tabRewrite = config.rewrites.find(rule => rule.source.startsWith(root + "/:panel("));
    const baseRewrite = config.rewrites.find(rule => rule.source === root);
    const matches = [...read(path).matchAll(/<a[^>]+data-panel="([a-z]+)" href="([^"]+)"/g)];
    assert.ok(matches.length >= 9);
    for (const [, panel, href] of matches) {
      assert.equal(adminPanelPath(panel, spanish), href);
      assert.equal(adminRoute(new URL(href, "https://example.test")).panel, panel);
      assert.equal(adminRoute(new URL(`${root}-dashboard.html#${panel}`, "https://example.test")).path, href);
      assert.equal(baseRewrite.destination, path.replace(/\.html$/, "").replace(/^/, "/"));
      if (panel !== "overview") assert.ok(tabRewrite.source.split(/[()|]/).includes(panel));
      assert.equal(tabRewrite.destination, baseRewrite.destination);
    }
    assert.equal(adminRoute(new URL(`${root}/not-a-tab`, "https://example.test")), null);
  }
  assert.equal(adminRoute(new URL("https://example.test/es/admin/crm")), null);
  assert.equal(adminRoute(new URL("https://example.test/admin#main-content")).panel, "overview");
  assert.equal(adminRoute(new URL("https://example.test/admin/files#invoices")).panel, "files");
});

test("only the admin dashboards opt in, after the existing BAM palette", () => {
  for (const page of ["admin-dashboard.html", "es/admin-dashboard.html"]) {
    const html = read(page);
    assert.match(html, /bam-design\.css[\s\S]*admin-monochrome\.css\?v=2/);
    assert.match(html, /id="admin-received-files-title"/);
  }
  for (const page of ["index.html", "client-portal.html", "es/client-portal.html", "checkout.html"]) {
    assert.doesNotMatch(read(page), /admin-monochrome\.css/);
  }
});
