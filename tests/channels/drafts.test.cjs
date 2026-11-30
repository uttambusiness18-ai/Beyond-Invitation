const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helper.cjs");
const drafts = load("lib/channels/google-merchant/drafts.ts");
const { normalizeMerchantProduct } = load("lib/channels/google-merchant/mapper.ts");
const product = (offer = "CARD-001") => normalizeMerchantProduct({
  name: `accounts/123/products/en~IN~${offer}`, offerId: offer, contentLanguage: "en", feedLabel: "IN",
  productAttributes: { title: "Ivory Wedding Card", description: "Existing verified product description.", productTypes: ["Stationery > Invitations"], brand: "Original Brand", mpn: "MPN-001", gtins: ["00012345600012"], color: "Ivory", material: "Paper", customLabel0: "Wedding", customLabel3: "Premium", sizes: ["A5"], condition: "NEW" },
}, "123", "2026-11-28T00:00:00.000Z");

test("retrieval preserves supported attributes/custom-label positions without guessing facts", () => {
  const p = product();
  assert.deepEqual(p.attributes.customLabels, ["Wedding", null, null, "Premium", null]);
  assert.deepEqual(p.attributes.gtins, ["00012345600012"]);
  const values = drafts.getCurrentValues(p);
  assert.equal(values.condition, "new");
  assert.equal(values.customLabel3, "Premium");
  assert.equal(values.ageGroup, "");
  assert.equal(values.googleProductCategory, "");
});

test("individual save separates base, proposed changes, validation and edit timestamp", () => {
  const p = product(); const original = structuredClone(p);
  const values = { ...drafts.getCurrentValues(p), title: "Ivory wedding invitation", material: "" };
  const draft = drafts.createDraft(p, values);
  assert.deepEqual(draft.changes, { title: "Ivory wedding invitation", material: "" });
  assert.equal(draft.base.title, p.title);
  assert.equal(draft.validation.length, 0);
  assert.ok(Number.isFinite(Date.parse(draft.updatedAt)));
  assert.equal(drafts.getDraftStatus(p, draft), "edited");
  assert.equal(drafts.getProposedValues(p, draft).brand, "Original Brand");
  assert.deepEqual(p, original);
  assert.equal(drafts.createDraft(p, drafts.getCurrentValues(p)), null);
});

test("validation rejects invalid identifiers, oversized values and unsafe unsupported attributes", () => {
  for (const changes of [{title:""},{description:""},{title:"A".repeat(151)},{description:"x".repeat(5001)},{brand:"B".repeat(71)},{gtin:"12345678"},{gtin:"00000000"},{gtin:"1.23E+12"},{material:"<script>alert(1)</script>"},{color:"red\u0000"},{condition:"fictional"},{googleProductCategory:"0"},{price:"1.00"},{productType:Array(6).fill("a").join("\n")}]) {
    assert.ok(drafts.validateDraftChanges(changes).length, JSON.stringify(changes));
  }
  assert.deepEqual(drafts.validateDraftChanges({ gtin:"00012345600012", mpn:"REAL-001", description:"বাংলা আমন্ত্রণ\nSecond line", customLabel4:"", gender:"unisex" }), []);
  const invalid = drafts.createDraft(product(), {...drafts.getCurrentValues(product()),gtin:"fake"});
  assert.equal(drafts.getDraftStatus(product(),invalid),"invalid");
});

test("missing existing attributes do not force invented values when editing another field", () => {
  const p = {...product(),description:null,attributes:undefined};
  const draft = drafts.createDraft(p,{...drafts.getCurrentValues(p),title:"Updated real title"});
  assert.deepEqual(draft.changes,{title:"Updated real title"});
  assert.deepEqual(draft.validation,[]);
  assert.equal(drafts.getProposedValues(p,draft).gtin,"");
});

test("changed live values mark drafts stale but retain proposed values for explicit review", () => {
  const p = product();
  const draft = drafts.createDraft(p,{...drafts.getCurrentValues(p),title:"My proposal"});
  const changed = {...p,title:"Google title changed"};
  assert.equal(drafts.getDraftStatus(changed,draft),"stale");
  assert.equal(drafts.getProposedValues(changed,draft).title,"My proposal");
  const proposal = drafts.previewBulkChanges([changed],{[p.name]:draft},{kind:"suffix",value:" - Wedding"});
  assert.equal(proposal.changes.length,0); assert.equal(proposal.rejected.length,1);
  const reviewed = drafts.createDraft(changed,drafts.getProposedValues(changed,draft));
  assert.equal(drafts.getDraftStatus(changed,reviewed),"edited");
});

test("bulk preview changes only selected products and does not apply before confirmation", () => {
  const first=product();const second=product("CARD-002"); const records={};
  const preview=drafts.previewBulkChanges([first],records,{kind:"prefix",value:"Premium "});
  assert.equal(preview.changes.length,1);assert.equal(preview.changes[0].after.title,"Premium Ivory Wedding Card");
  assert.equal(first.title,"Ivory Wedding Card");assert.equal(second.title,first.title);assert.deepEqual(records,{});
  const suffix=drafts.previewBulkChanges([first],{[first.name]:preview.changes[0].draft},{kind:"suffix",value:" - Invitation"});
  assert.equal(suffix.changes[0].after.title,"Premium Ivory Wedding Card - Invitation");
});

test("literal find/replace handles regex characters and replacement dollar signs without expansion", () => {
  const p={...product(),title:"Card (A.*) card (A.*)"};
  const result=drafts.previewBulkChanges([p],{},{kind:"findReplace",field:"title",find:"(a.*)",replace:"$&"});
  assert.equal(result.changes[0].after.title,"Card $& card $&");
  assert.throws(()=>drafts.previewBulkChanges([p],{},{kind:"findReplace",field:"title",find:"",replace:"x"}),/Enter text/);
});

test("bulk assigns categories/labels, previews optional clears and resets prior draft changes", () => {
  const p=product();
  for(const field of ["description","googleProductCategory","productType","brand","customLabel0","customLabel4"]){
    const preview=drafts.previewBulkChanges([p],{},{kind:"set",field,value:"Reviewed value"});
    assert.equal(preview.changes[0].draft.changes[field],"Reviewed value");
  }
  const clear=drafts.previewBulkChanges([p],{},{kind:"clear",fields:["mpn","customLabel0"]});
  assert.equal(clear.changes[0].after.mpn,"");assert.equal(clear.changes[0].after.customLabel0,"");
  assert.throws(()=>drafts.previewBulkChanges([p],{},{kind:"clear",fields:["title"]}),/optional/);
  const reset=drafts.previewBulkChanges([p],{[p.name]:clear.changes[0].draft},{kind:"reset"});
  assert.equal(reset.changes[0].draft,null);assert.equal(reset.changes[0].after.mpn,"MPN-001");
  const invalid=drafts.previewBulkChanges([p],{},{kind:"suffix",value:"x".repeat(200)});
  assert.equal(invalid.changes.length,0);assert.equal(invalid.rejected.length,1);
  const noop=drafts.previewBulkChanges([p],{},{kind:"prefix",value:" "});
  assert.equal(noop.changes.length,0);assert.equal(noop.unchanged,1);
  assert.throws(()=>drafts.previewBulkChanges([p,p],{},{kind:"reset"}),/duplicate/);
});

test("draft persistence fails honestly without browser storage and rejects cross-account writes first", async()=>{
  const store=load("lib/channels/google-merchant/draft-store.ts");
  const p=product();const draft=drafts.createDraft(p,{...drafts.getCurrentValues(p),title:"Edited"});
  await assert.rejects(store.loadDrafts("mock:123"),/storage is unavailable/);
  await assert.rejects(store.saveDrafts("live:456",{[p.name]:draft}),/identity or values/);
  await assert.rejects(store.saveDrafts("invalid",{}),/Invalid draft workspace/);
});

test("CLI snapshot import enforces completed account identity and retains supported data",()=>{
  const {validateSnapshotImport}=load("lib/channels/google-merchant/snapshot-import.ts");
  const data={format:"beyond-invitation-merchant-snapshot",version:1,mode:"live",snapshot:{
    account:{name:"accounts/123",accountId:"123",accountName:"Owner account",timeZone:null,languageCode:"en"},
    products:[product()],dataSources:[],lastSuccessAt:"2026-11-28T00:00:00.000Z",lastError:null,lastRun:{status:"complete",startedAt:"2026-11-28T00:00:00.000Z",completedAt:"2026-11-28T00:00:01.000Z"},
  }};
  const valid=validateSnapshotImport(data);assert.equal(valid.products[0].attributes.customLabels[3],"Premium");
  for(const mutate of [d=>d.mode="mock",d=>d.snapshot.products.push(product()),d=>d.snapshot.account.accountId="456",d=>d.snapshot.lastRun.status="incomplete",d=>d.snapshot.products[0].mapping.internalProductId="not-a-uuid"]){
    const bad=structuredClone(data);mutate(bad);assert.throws(()=>validateSnapshotImport(bad));
  }
});
