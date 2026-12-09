const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers.cjs");

function transport() {
  const calls=[];
  const api=load("../lib/api/support.ts",{URLSearchParams,require:(name)=>{
    assert.equal(name,"./client");return {apiFetch:async(path,init)=>{calls.push({path,init});return {success:true,data:null,message:"ok"};}};
  }});
  return {api,calls};
}

test("support API separates roles, encodes IDs and preserves opaque submission nonces",async()=>{
  const {api,calls}=transport();
  await api.createSupport({title:"Pertanyaan",kind:"question",body:"Teks pribadi",nonce:"opaque"});
  await api.replySupport(true,"a/b",{body:"Balasan",nonce:"same-on-retry"});
  await api.replySupport(true,"a/b",{body:"Balasan",nonce:"same-on-retry"});
  assert.equal(calls[0].path,"/api/support");
  assert.equal(calls[1].path,"/api/admin/support/a%2Fb/messages");
  assert.equal(calls[1].init.body,calls[2].init.body);
  assert.equal(JSON.parse(calls[1].init.body).nonce,"same-on-retry");
  assert.equal(calls[0].init.method,"POST");
  assert.equal(calls[0].init.headers["Content-Type"],"application/json");
});

test("support filters remain URL data and status/read writes carry explicit observed snapshots",async()=>{
  const {api,calls}=transport();
  await api.listSupport(false,2,{search:"name+test@example.com & status=done",status:"todo",kind:"issue",unread:true});
  const url=new URL(calls[0].path,"https://synthetic.invalid");
  assert.equal(url.searchParams.get("search"),"name+test@example.com & status=done");
  assert.equal(url.searchParams.get("status"),"todo");assert.equal(url.searchParams.get("page"),"2");
  await api.updateSupportStatus(true,"id","done",4);await api.readSupport(false,"id",12);
  assert.deepEqual(JSON.parse(calls[1].init.body),{status:"done",expected_version:4});
  assert.deepEqual(JSON.parse(calls[2].init.body),{sequence:12});
  assert.equal(calls[2].path,"/api/support/id/read");
});
