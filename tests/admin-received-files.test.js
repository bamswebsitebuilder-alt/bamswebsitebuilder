import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createAdminReceivedFiles, fetchReceivedFile } from "../js/admin-received-files.js";

class Element {
  constructor(tag = "") {
    this.tagName = tag;
    this.children = [];
    this.attributes = {};
    this.listeners = {};
    this.style = {};
    this.value = "";
    this.disabled = false;
    this.valueText = "";
  }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; this.valueText = ""; }
  set textContent(value) { this.children = []; this.valueText = value; }
  get textContent() { return this.valueText + this.children.map((child) => child.textContent).join(""); }
  addEventListener(name, listener) { this.listeners[name] = listener; }
  setAttribute(name, value) { this.attributes[name] = value; }
  removeAttribute(name) { delete this.attributes[name]; }
  focus() { this.focused = true; }
}

const stored = (name, uploadedBy, day, extra = {}) => ({
  name,
  metadata: {
    size: 2048,
    timeCreated: `2026-12-${day}T14:00:00Z`,
    customMetadata: { originalName: name, uploadedBy, ...extra }
  }
});

function fixture(overrides = {}) {
  const select = new Element("select");
  const list = new Element("ul");
  const status = new Element("p");
  const refresh = new Element("button");
  let admin = { uid: "admin", emailVerified: true };
  globalThis.document = { createElement: (tag) => new Element(tag) };
  globalThis.window = { open: () => null };
  const ui = createAdminReceivedFiles({
    select, list, status, refresh,
    getAdmin: () => admin,
    listPage: async () => ({ items: [] }),
    getMetadata: async (item) => item.metadata,
    getDownloadURL: async () => "https://firebasestorage.googleapis.com/example",
    ...overrides
  });
  return { ui, select, list, status, refresh, setAdmin: (value) => { admin = value; } };
}

test("reads only the selected folder across pages, filters sent/unknown files, and sorts newest first", async () => {
  const calls = [];
  const f = fixture({ listPage: async (id, token) => {
    calls.push([id, token]);
    return token
      ? { items: [stored("<b>Logo</b>.png", "client-a", "13")] }
      : { items: [
          stored("Older.pdf", "client-a", "12"),
          stored("Admin sent.pdf", "admin", "12", { uploadedFor: "client-a" }),
          stored("Profile.png", "client-a", "12", { purpose: "profile-picture" }),
          stored("Unknown.txt", null, "12")
        ], nextPageToken: "next" };
  } });
  await f.ui.sync();
  assert.deepEqual(calls, []);
  f.select.value = "client-a";
  await f.select.listeners.change();
  assert.deepEqual(calls, [["client-a", undefined], ["client-a", "next"]]);
  assert.equal(f.status.textContent, "2 received files.");
  assert.equal(f.list.children.length, 2);
  assert.match(f.list.children[0].textContent, /<b>Logo<\/b>\.png.*2 KB/);
  assert.match(f.list.children[1].textContent, /Older\.pdf/);
});

test("switching clients rejects stale metadata and clears the list on sign-out", async () => {
  let finish;
  const calls = [];
  const f = fixture({
    listPage: async (id) => {
      calls.push(id);
      return { items: [stored(`${id}.pdf`, id, "13")] };
    },
    getMetadata: (item) => item.name === "a.pdf" ? new Promise((resolve) => {
      finish = () => resolve(item.metadata);
    }) : Promise.resolve(item.metadata)
  });
  f.select.value = "a";
  const pending = f.ui.sync();
  await Promise.resolve();
  f.select.value = "b";
  await f.ui.sync();
  finish();
  await pending;
  assert.match(f.list.textContent, /b\.pdf/);
  assert.doesNotMatch(f.list.textContent, /a\.pdf/);
  f.setAdmin(null);
  await f.ui.sync();
  assert.equal(f.list.textContent, "");
  assert.equal(f.refresh.disabled, true);
  assert.deepEqual(calls, ["a", "b"]);
});

test("does not ask Storage for files until the administrator is verified", async () => {
  const f = fixture({ listPage: () => assert.fail("must not list") });
  f.setAdmin({ uid: "admin", emailVerified: false });
  f.select.value = "client";
  await f.ui.sync();
  assert.equal(f.list.children.length, 0);
});

test("opens only requested files and offers a focused link when a popup is blocked", async () => {
  let reads = 0;
  const f = fixture({
    listPage: async () => ({ items: [stored("Logo.png", "client", "13")] }),
    getDownloadURL: async () => {
      reads++;
      return "https://firebasestorage.googleapis.com/example";
    }
  });
  f.select.value = "client";
  await f.ui.sync();
  assert.equal(reads, 0);
  const [button, , feedback] = f.list.children[0].children[1].children;
  await button.listeners.click();
  assert.equal(reads, 1);
  assert.equal(feedback.children[0].href, "https://firebasestorage.googleapis.com/example");
  assert.equal(feedback.children[0].rel, "noopener noreferrer");
  assert.equal(feedback.children[0].focused, true);
});

test("a file that resolves after switching clients is not opened", async () => {
  let finish;
  let closed = false;
  const f = fixture({
    listPage: async (id) => ({ items: id === "a" ? [stored("Logo.png", "a", "13")] : [] }),
    getDownloadURL: () => new Promise((resolve) => { finish = resolve; })
  });
  window.open = () => ({
    location: { replace: () => assert.fail("stale file must not open") },
    close: () => { closed = true; }
  });
  f.select.value = "a";
  await f.ui.sync();
  const [button] = f.list.children[0].children[1].children;
  const pending = button.listeners.click();
  f.select.value = "b";
  await f.ui.sync();
  finish("https://firebasestorage.googleapis.com/example");
  await pending;
  assert.equal(closed, true);
  assert.equal(f.list.children.length, 0);
});

test("Spanish access and empty states stay distinct and can be refreshed", async () => {
  let fail = true;
  const f = fixture({ spanish: true, listPage: async () => {
    if (fail) throw Object.assign(new Error("denied"), { code: "storage/unauthorized" });
    return { items: [] };
  } });
  f.select.value = "cliente";
  await f.ui.sync();
  assert.match(f.status.textContent, /Firebase no permitió/);
  fail = false;
  await f.refresh.listeners.click();
  assert.match(f.status.textContent, /aún no ha subido/);
});

test("both dashboard locales keep the upload form separate from the received list", async () => {
  for (const [path, title] of [["admin-dashboard.html", "Received Files"], ["es/admin-dashboard.html", "Archivos recibidos"]]) {
    const html = await readFile(new URL(`../${path}`, import.meta.url), "utf8");
    const files = html.slice(html.indexOf('id="files"'), html.indexOf('id="messages"'));
    assert.match(files, /id="admin-file-form"/);
    assert.match(files, new RegExp(`</form>[\\s\\S]*id="admin-received-files-title">${title}`));
    assert.match(html, /\/js\/admin-dashboard\.js\?v=20261214-download-retry/);
  }
});

test("downloads only the clicked file by its original name without opening a new tab", async () => {
  const requests = [];
  const file = stored("Church photo.jpg", "client", "14");
  const blob = new Blob([new Uint8Array(2048)], { type: "image/jpeg" });
  const f = fixture({
    listPage: async () => ({ items: [file, stored("Other.jpg", "client", "13")] }),
    getDownloadURL: () => assert.fail("download does not use a shareable URL"),
    getFileBlob: async (item, max) => { requests.push([item, max]); return blob; },
    saveDownload: (data, name) => requests.push([data, name])
  });
  window.open = () => assert.fail("download does not need a new tab");
  f.select.value = "client";
  await f.ui.sync();
  assert.deepEqual(requests, []);
  const [, download] = f.list.children[0].children[1].children;
  assert.equal(download.attributes["aria-label"], "Download: Church photo.jpg");
  await download.listeners.click();
  assert.deepEqual(requests, [[file, 64 * 1024 * 1024], [blob, "Church photo.jpg"]]);
  assert.equal(download.disabled, false);
});

test("does not save a file if the selected client changes while it loads", async () => {
  let finish;
  const f = fixture({
    listPage: async (id) => ({ items: [stored("Sample.pdf", id, "14")] }),
    getFileBlob: () => new Promise(resolve => { finish = resolve; }),
    saveDownload: () => assert.fail("must not save a stale download")
  });
  f.select.value = "old";
  await f.ui.sync();
  const [, download] = f.list.children[0].children[1].children;
  const pending = download.listeners.click();
  f.select.value = "new";
  await f.ui.sync();
  finish(new Blob([new Uint8Array(2048)]));
  await pending;
});

test("retains Open and reports large or denied downloads without saving", async () => {
  const large = stored("Large.zip", "client", "14");
  large.metadata.size = 65 * 1024 * 1024;
  const f = fixture({
    spanish: true, listPage: async () => ({ items: [large, stored("Denied.pdf", "client", "13")] }),
    getFileBlob: async item => { assert.equal(item.name, "Denied.pdf"); throw Object.assign(new Error("denied"), {code:"storage/unauthorized"}); },
    saveDownload: () => assert.fail("must not save large or denied downloads")
  });
  f.select.value = "client";
  await f.ui.sync();
  const [open, download, feedback] = f.list.children[0].children[1].children;
  assert.equal(open.textContent, "Abrir");
  await download.listeners.click();
  assert.match(feedback.textContent, /64 MB/);
  const [, denied, deniedFeedback] = f.list.children[1].children[1].children;
  await denied.listeners.click();
  assert.match(deniedFeedback.textContent, /No tienes permiso/);
});

test("download fetch uses the existing Firebase link privately, without adding a Range header", async () => {
  const isCurrent = () => true;
  const blob = await fetchReceivedFile({ item: "file", isCurrent,
    getDownloadURL: async item => {
      assert.equal(item, "file");
      return "https://firebasestorage.googleapis.com/v0/b/example/o/test?alt=media&token=synthetic";
    },
    fetchFile: async (url, init) => {
      assert.equal(new URL(url).searchParams.get("token"), "synthetic");
      assert.equal(init.headers, undefined);
      assert.equal(init.credentials, "omit");
      assert.equal(init.cache, "no-store");
      assert.equal(init.redirect, "error");
      return new Response("synthetic photo bytes", { headers: {"Content-Type": "image/jpeg"} });
    }
  });
  assert.equal(blob.type, "image/jpeg");
  assert.equal(await blob.text(), "synthetic photo bytes");
});

test("stalled Firebase responses abort and do not leave the download pending", async () => {
  let signal;
  await assert.rejects(fetchReceivedFile({ item: "file", isCurrent: () => true, timeoutMs: 25,
    getDownloadURL: async () => "https://firebasestorage.googleapis.com/example",
    fetchFile: async (_, init) => { signal = init.signal; return new Promise(() => {}); }
  }), /timed out/);
  assert.equal(signal.aborted, true);
});

test("a slow URL lookup that becomes stale never starts reading file bytes", async () => {
  const result = await fetchReceivedFile({item:"file", isCurrent:()=>false,
    getDownloadURL: async () => "https://firebasestorage.googleapis.com/example",
    fetchFile: () => assert.fail("must not fetch after client changed")
  });
  assert.equal(result,null);
});
