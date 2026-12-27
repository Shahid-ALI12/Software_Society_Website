import { randomBytes } from 'node:crypto';
import { certificateTypes,certificateThemes,checkRecipients } from '../shared/certificates.js';
import { RequestError } from './security/errors.mjs';
import { invalid } from './schema.mjs';
const text=(v,max,optional)=>{if(typeof v!=='string'||v.length>max||(!optional&&!v.trim()))throw invalid();return v.trim();};
const day=v=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||Number.isNaN(Date.parse(v)))throw invalid();return v;};
export const validId=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
const person=r=>({name:text(r.name,80),position:text(r.position||'',80,true),email:text(r.email||'',160,true)});
function details(body){
 const {type,theme,signatories=[]}=body;
 if(!certificateTypes.includes(type)||!certificateThemes.includes(theme)||!Array.isArray(signatories)||signatories.length>2)throw invalid();
 return {type,theme,eventName:text(body.eventName,120),eventDate:day(body.eventDate),issueDate:day(body.issueDate),body:text(body.body,600),
  signatories:signatories.map(s=>{const image=text(s.image,500,true);if(image&&!/^(https:\/\/|\/api\/)/.test(image))throw invalid();return {name:text(s.name,80),title:text(s.title,80),image};})};
}
export function createCertificates(db){
 const col=()=>db.collection('certificates'),log=()=>db.collection('auditLogs').doc();
 return {
  async issue(uid,body){
   const {recipients}=body;
   if(!Array.isArray(recipients)||!recipients.length||recipients.length>200)throw invalid();
   if(checkRecipients(recipients).some(r=>r.problem))throw invalid();
   const shared={...details(body),
    batchId:randomBytes(8).toString('hex'),status:'valid',issuedBy:uid,issuedAt:new Date().toISOString()};
   const write=db.batch(),ids=recipients.map(r=>{const id=randomBytes(16).toString('hex');write.create(col().doc(id),{...shared,...person(r)});return id;});
   write.set(log(),{actorUid:uid,action:'certificate-issue',target:shared.batchId,timestamp:shared.issuedAt});
   await write.commit();return {batchId:shared.batchId,ids};
  },
  async update(uid,body){
   const {id}=body;if(!validId(id))throw invalid();
   const changes={...details(body),...person(body),updatedBy:uid,updatedAt:new Date().toISOString()},ref=col().doc(id);
   await db.runTransaction(async t=>{const doc=await t.get(ref);if(!doc.exists)throw new RequestError(404,'not_found','Certificate not found.');if(doc.data().status!=='valid')throw new RequestError(409,'conflict','Revoked certificates cannot be edited.');
    t.set(log(),{actorUid:uid,action:'certificate-update',target:id,previous:doc.data(),timestamp:changes.updatedAt});t.update(ref,changes);});
   return {id,status:'valid'};
  },
  async remove(uid,id){
   if(!validId(id))throw invalid();const ref=col().doc(id);
   await db.runTransaction(async t=>{const doc=await t.get(ref);if(!doc.exists)throw new RequestError(404,'not_found','Certificate not found.');
    t.set(log(),{actorUid:uid,action:'certificate-delete',target:id,previous:doc.data(),timestamp:new Date().toISOString()});t.delete(ref);});
   return {id,status:'deleted'};
  },
  async list(){const snap=await col().orderBy('issuedAt','desc').limit(1000).get();return {items:snap.docs.map(d=>({id:d.id,...d.data()}))};},
  async revoke(uid,id,reason){
   if(!validId(id))throw invalid();const why=text(reason,300),ref=col().doc(id),at=new Date().toISOString();
   await db.runTransaction(async t=>{const doc=await t.get(ref);if(!doc.exists)throw new RequestError(404,'not_found','Certificate not found.');if(doc.data().status==='revoked')throw new RequestError(409,'conflict','Already revoked.');
    t.update(ref,{status:'revoked',revokedReason:why,revokedBy:uid,revokedAt:at});t.set(log(),{actorUid:uid,action:'certificate-revoke',target:id,timestamp:at});});
   return {id,status:'revoked'};
  },
  async verify(id){
   const doc=validId(id)?await col().doc(id).get():null;if(!doc?.exists)return {status:'not_found'};
   const d=doc.data(),keep=['status','type','theme','name','position','eventName','eventDate','issueDate','body','signatories','updatedAt'];
   return {id,...Object.fromEntries(keep.map(k=>[k,d[k]]))};
  }
 };
}
