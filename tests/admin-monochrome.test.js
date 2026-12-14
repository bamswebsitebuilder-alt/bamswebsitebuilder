import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
const source = read("js/admin-dashboard.js");
const navigation = source.slice(source.indexOf("const setActivePanel ="), source.indexOf("navigationButtons.forEach((button) => {\n  button.addEventListener"));

test("Overview has a clean URL while Files deep links and query strings still work in both languages", () => {
  for (const pathname of ["/admin-dashboard", "/es/admin-dashboard"]) {
    const location = { pathname, search: "?source=bookmark" };
    const panels = ["overview", "files", "notifications"].map(id => ({id, classList: { toggle: (_c, active) => { if (active) location.active = id; } }}));
    let replacements = [];
    let notifications = 0;
    const state = {};
    const scope = {
      panels, location, navigationButtons: [],
      history: { state, replaceState: (previous, _unused, url) => { assert.equal(previous, state); replacements.push(url); } },
      window: { scrollTo() {} }, markNotificationsSeen: () => { notifications++; }
    };
    runInNewContext(navigation + `\nsetActivePanel("overview"); setActivePanel("files"); setActivePanel("invalid");`, scope);
    assert.deepEqual(replacements, [pathname + location.search, pathname + location.search + "#files"]);
    assert.equal(location.active, "files");
    runInNewContext(`setActivePanel("notifications"); setActivePanel("overview");`, scope);
    assert.equal(notifications, 1);
    assert.equal(replacements.at(-1), pathname + location.search);
  }
});

test("only the admin dashboards opt in, after the existing BAM palette", () => {
  for (const page of ["admin-dashboard.html", "es/admin-dashboard.html"]) {
    const html = read(page);
    assert.match(html, /bam-design\.css[\s\S]*admin-monochrome\.css\?v=1/);
    assert.match(html, /id="admin-received-files-title"/);
  }
  for (const page of ["index.html", "client-portal.html", "es/client-portal.html", "checkout.html"]) {
    assert.doesNotMatch(read(page), /admin-monochrome\.css/);
  }
});
