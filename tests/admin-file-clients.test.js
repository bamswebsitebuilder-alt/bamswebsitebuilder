import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import { adminClientPickerLabel, canSelectAdminClient } from "../js/admin-file-clients.js";
const source = await readFile(new URL("../js/admin-dashboard.js", import.meta.url), "utf8");
const picker = source.slice(source.indexOf("const renderClientOptions"), source.indexOf("/* =========================================================\n   CLIENT LIST"));
for (const spanish of [false,true]) {
  test((spanish?"Spanish":"English")+": pickers keep only active targets and retain lookup history", () => {
    const clientRecords = [
      {id:"legacy-id", fullName:"Same name", adminHideFileUpload:true},
      {id:"archived-id", fullName:"Archived", adminListArchived:true},
      {id:"current-id", fullName:"Same name", businessName:"Community Group", adminListArchived:false},
      {id:"new-id", fullName:"Another client"}
    ];
    const make = (value="")=>({value, innerHTML:""});
    const projectClientSelect=make("current-id"), invoiceClientSelect=make("legacy-id"),
      fileClientSelect=make("current-id"), receivedFileClientSelect=make("legacy-id");
    let callbacks, quoteIds, refreshes=0;
    const receivedFileHistory={checked:false,addEventListener:(event,handler)=>{callbacks=handler;}};
    vm.runInNewContext(picker+"\nbuildClientOptions();",{
      clientRecords, canSelectAdminClient, spanish, escapeHtml:String, adminClientPickerLabel,
      projectClientSelect,invoiceClientSelect,fileClientSelect,receivedFileClientSelect,receivedFileHistory,
      receivedFilesUI:{sync:()=>refreshes++}, agreementUI:{clients:records=>{quoteIds=records.map(c=>c.id);}}
    });
    for(const select of [projectClientSelect,invoiceClientSelect,fileClientSelect,receivedFileClientSelect]){
      assert.match(select.innerHTML,/current-id/);
      assert.match(select.innerHTML,/Community Group — Same name/);
      assert.match(select.innerHTML,/new-id/);
      assert.doesNotMatch(select.innerHTML,/legacy-id|archived-id/);
    }
    assert.equal(quoteIds.join(","),"current-id,new-id");
    assert.equal(projectClientSelect.value,"current-id");
    assert.equal(invoiceClientSelect.value,"");
    assert.equal(receivedFileClientSelect.value,"");
    receivedFileHistory.checked=true;
    callbacks();
    assert.match(receivedFileClientSelect.innerHTML,/legacy-id/);
    assert.match(receivedFileClientSelect.innerHTML,/archived-id/);
    assert.doesNotMatch(fileClientSelect.innerHTML,/legacy-id|archived-id/);
    receivedFileClientSelect.value="legacy-id";
    receivedFileHistory.checked=false;
    callbacks();
    assert.equal(receivedFileClientSelect.value,"");
    assert.equal(refreshes,3);
  });
}
test("missing and inactive accounts cannot be chosen for new operations",()=>{
  assert.equal(canSelectAdminClient(null),false);
  assert.equal(canSelectAdminClient({id:"a",adminHideFileUpload:true}),false);
  assert.equal(canSelectAdminClient({id:"a",adminListArchived:true}),false);
  assert.equal(canSelectAdminClient({id:"a",adminListArchived:false}),true);
});
