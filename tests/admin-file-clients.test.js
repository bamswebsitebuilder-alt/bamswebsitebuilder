import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import { canReceiveAdminUpload } from "../js/admin-file-clients.js";
const source = await readFile(new URL("../js/admin-dashboard.js", import.meta.url), "utf8");
const picker = source.slice(source.indexOf("const buildClientOptions"), source.indexOf("/* =========================================================\n   CLIENT LIST"));
for (const spanish of [false, true]) {
  test(`${spanish ? "Spanish" : "English"}: old profiles are excluded only from new uploads`, () => {
    const clientRecords = [
      {id:"old-id", name: "Same name", adminHideFileUpload:true},
      {id:"current-id", name: "Same name", adminListArchived:true},
      {id:"new-id", name: "New client"}
    ];
    const select = (value = "") => ({value, innerHTML:""});
    const fileClientSelect=select("current-id"), receivedFileClientSelect=select("old-id");
    const projectClientSelect=select(), invoiceClientSelect=select();
    let reads=0;
    vm.runInNewContext(picker+"\nbuildClientOptions();", {
      clientRecords, canReceiveAdminUpload, spanish, escapeHtml:String,
      getClientLabel:client=>client.name, fileClientSelect, receivedFileClientSelect,
      receivedFilesUI:{sync:()=>reads++}, projectClientSelect, invoiceClientSelect, agreementUI:null
    });
    assert.doesNotMatch(fileClientSelect.innerHTML,/old-id/);
    assert.match(fileClientSelect.innerHTML,/current-id/);
    assert.match(fileClientSelect.innerHTML,/new-id/);
    assert.equal(fileClientSelect.value,"current-id");
    assert.equal(receivedFileClientSelect.value,"old-id");
    assert.match(receivedFileClientSelect.innerHTML,spanish?/perfil anterior/:/old profile/);
    for(const select of [projectClientSelect,invoiceClientSelect])assert.match(select.innerHTML,/old-id/);
    assert.equal(reads,1);
    assert.equal(clientRecords.length,3);
  });
}
test("updates the live guard before starting storage uploads", () => {
  const start=source.indexOf('const userId = fileClientSelect.value;');
  const submit=source.slice(start,source.indexOf('const uploadTask',start));
  assert.match(submit,/some\(\(client\) => client.id === userId && canReceiveAdminUpload\(client\)\)/);
});
