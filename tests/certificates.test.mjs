import test from 'node:test';
import assert from 'node:assert/strict';
import { createCertificates } from '../server/certificates.mjs';
import { createHandler } from '../server/handler.mjs';
import { parseCsv,checkRecipients } from '../shared/certificates.js';
function fakeDb(){const store=new Map();let n=0;
 const ref=(c,id=String(n++))=>({id,key:c+'/'+id,async get(){const v=store.get(this.key);return {exists:!!v,data:()=>v};}});
 const ops={create:(r,v)=>store.set(r.key,v),set:(r,v)=>store.set(r.key,v),update:(r,v)=>store.set(r.key,{...store.get(r.key),...v}),get:r=>r.get(),delete:r=>store.delete(r.key)};
 return {collection:c=>({doc:id=>ref(c,id)}),batch:()=>({...ops,async commit(){}}),runTransaction:f=>f(ops)};}
const input={type:'winner',theme:'classic',eventName:'Test event',eventDate:'2026-12-01',issueDate:'2026-12-02',body:'{name} {position}',recipients:[{name:'A'.repeat(40),position:'1st',email:'a@b.co'}]};
test('issue, verify without private data, revoke once',async()=>{
 const c=createCertificates(fakeDb()),{ids:[id]}=await c.issue('admin1',input);
 assert.match(id,/^[a-f0-9]{32}$/);
 const seen=await c.verify(id);assert.equal(seen.status,'valid');assert.equal(seen.email,undefined);assert.equal(seen.issuedBy,undefined);
 await c.revoke('admin1',id,'Wrong name');assert.equal((await c.verify(id)).status,'revoked');
 await assert.rejects(c.revoke('admin1',id,'again'));
 assert.equal((await c.verify('nope')).status,'not_found');
});
test('public verify is rate limited; issuing needs sign-in',async()=>{
 const keys=[],handle=createHandler({getServices:()=>({auth:{verifyIdToken(){},getUser(){}},certificates:createCertificates(fakeDb())}),limit:async k=>keys.push(k),siteOrigin:'https://society.example'});
 assert.equal((await handle(new Request('https://society.example/api/portal?action=cert-verify&id=x'))).status,200);
 assert.ok(keys.some(k=>k.startsWith('verify:')));
 assert.equal((await handle(new Request('https://society.example/api/portal?action=cert-list'))).status,401);
});
test('CSV quotes, header, duplicates and empty names',()=>{
 const rows=checkRecipients(parseCsv('name,position,email\r\n"Khan, A",1st\n"khan, a",1st\n,2nd'));
 assert.deepEqual(rows.map(r=>r.problem),['','duplicate','empty_name']);
});
test('40-character name shrinks, text is escaped, ID is printed',async()=>{
 const {certificateSvg,fitSize}=await import('../client/certificate.js');
 assert.ok(fitSize('M'.repeat(40),860,56)*40*.62<=860);
 const svg=certificateSvg({...input,name:'<b>',id:'f'.repeat(32),signatories:[]},{url:'https://society.example/verify/x',logos:[]});
 assert.ok(svg.includes('&#60;b&#62;')&&!svg.includes('<b>')&&svg.includes('f'.repeat(32)));
});
test('correction keeps the ID and is blocked after revoke',async()=>{
 const c=createCertificates(fakeDb()),{ids:[id]}=await c.issue('admin1',input),fix={...input,id,name:'Right Name'};
 await c.update('admin1',fix);
 const seen=await c.verify(id);assert.equal(seen.name,'Right Name');assert.ok(seen.updatedAt);assert.equal(seen.updatedBy,undefined);
 await c.revoke('admin1',id,'x');await assert.rejects(c.update('admin1',fix));
});
test('deleted certificate verifies as not found',async()=>{
 const c=createCertificates(fakeDb()),{ids:[id]}=await c.issue('admin1',input);
 await c.remove('admin1',id);assert.equal((await c.verify(id)).status,'not_found');await assert.rejects(c.remove('admin1',id));
});
