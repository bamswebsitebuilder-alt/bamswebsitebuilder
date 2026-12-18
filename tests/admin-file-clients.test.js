import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import { adminClientPickerLabel, canSelectAdminClient, countActiveAdminClients, countOpenAdminProjects, projectsForAdminView } from "../js/admin-file-clients.js";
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

test("overview counts new, archived, restored and hidden clients like recipient pickers", () => {
  const clients = [];
  assert.equal(countActiveAdminClients(clients), 0);
  clients.push({id:"regular"}, {id:"hidden", adminHideFileUpload:true});
  assert.equal(countActiveAdminClients(clients), 1);
  clients.push({id:"new"});
  assert.equal(countActiveAdminClients(clients), 2);
  clients[2].adminListArchived = true;
  assert.equal(countActiveAdminClients(clients), 1);
  clients[2].adminListArchived = false;
  assert.equal(countActiveAdminClients(clients), 2);
});

test("overview counts only open projects owned by selectable active clients", () => {
  const clients = [{id:"working"},{id:"closed"},{id:"archived",adminListArchived:true},
    {id:"hidden",adminHideFileUpload:true},{id:"empty"}];
  const projects = new Map([["working",{status:"In Progress",userId:"hidden"}],
    ["closed",{status:" Completed "}],["archived",{status:"In Progress"}],["hidden",{status:"On Hold"}]]);
  const loaded = new Set(["working","closed"]);
  const errors = new Set();
  const count = () => countOpenAdminProjects(clients,projects,loaded,errors);
  assert.equal(count(),null);
  loaded.add("empty");
  assert.equal(count(),1);
  projects.set("empty",{status:"Not Started"});
  assert.equal(count(),2);
  projects.set("working",{status:"Cancelled"});
  assert.equal(count(),1);
  clients[4].adminListArchived=true;
  assert.equal(count(),0);
  clients[4].adminListArchived=false;
  assert.equal(count(),1);
  errors.add("hidden");
  assert.equal(count(),1);
  errors.add("working");
  assert.equal(count(),null);
  assert.equal(countOpenAdminProjects([],new Map(),new Set(),new Set()),0);
});

test("project list defaults to dropdown matches and preserves inactive history", () => {
  const clients = [{id:"current-M"},{id:"older-M",adminHideFileUpload:true},{id:"old",adminListArchived:true},{id:"another"}];
  const projects = [
    {userId:"older-M",title:"Website Project — Onboarding"},
    {userId:"another",title:"Website Project — Onboarding"},
    {userId:"current-M",title:"Website Project — Onboarding"},
    {userId:"old",title:"Old project"},
    {userId:"unmatched",title:"Unmatched"}
  ];
  assert.deepEqual(projectsForAdminView(projects,clients).map(x=>x.userId),["another","current-M"]);
  assert.deepEqual(projectsForAdminView(projects,clients,true).map(x=>x.userId),["older-M","old","unmatched"]);
  clients[2].adminListArchived=false;
  assert.deepEqual(projectsForAdminView(projects,clients).map(x=>x.userId),["another","current-M","old"]);
  assert.equal(projects.length,5);
});
