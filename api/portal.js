import { Readable } from 'node:stream';
import { getFirebase } from '../server/firebase.mjs';
import { createRepository } from '../server/repository.mjs';
import { rateLimit } from '../server/limits.mjs';
import { uploadImage, uploadDocument } from '../server/uploads.mjs';
import { createCertificates } from '../server/certificates.mjs';
import { createHandler } from '../server/handler.mjs';
import { errorResponse } from '../server/security/errors.mjs';
// The site now also answers on its own custom domain (sose-ntu.page), on top of the
// original Vercel URL — both apex and www variants need to be allowed to submit POST
// requests (admin saves, uploads, suggestions, etc.), not just whichever one SITE_ORIGIN
// happens to be set to. EXTRA_SITE_ORIGINS lets more domains (e.g. a future custom
// domain, or a staging domain) be added later without another code change.
const knownOrigins=['https://softwarewebsite-brown.vercel.app','https://sose-ntu.page','https://www.sose-ntu.page'];
const extraOriginsFromEnv=(process.env.EXTRA_SITE_ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean);
const handle=createHandler({getServices(){const {auth,db,bucket}=getFirebase();const repo=createRepository(db),media={save:(type,bytes)=>repo.saveMedia(type,bytes)};return {auth,repo,certificates:createCertificates(db),upload:body=>uploadImage(bucket,body,media),uploadDocument:body=>uploadDocument(bucket,body,media)};},limit:rateLimit,uploadsEnabled:process.env.ENABLE_PHOTO_UPLOADS!=='false',production:process.env.VERCEL==='1',siteOrigin:process.env.SITE_ORIGIN||'https://www.sose-ntu.page',extraOrigins:[...(process.env.VERCEL_URL?['https://'+process.env.VERCEL_URL]:[]),...knownOrigins,...extraOriginsFromEnv]});
export default async function handler(req,res){
 let result;
 try{
  const headers=new Headers();for(const [key,value]of Object.entries(req.headers))if(value!==undefined)headers.set(key,Array.isArray(value)?value.join(','):value);
  const init={method:req.method,headers};
  if(!['GET','HEAD'].includes(req.method)){
   init.body=req.body===undefined?Readable.toWeb(req):Buffer.isBuffer(req.body)||typeof req.body==='string'?req.body:JSON.stringify(req.body);init.duplex='half';
  }
  result=await handle(new Request(new URL(req.url,'https://softwarewebsite-brown.vercel.app'),init));
 }catch(error){result=errorResponse(error);}
 res.statusCode=result.status;for(const[key,value]of result.headers)res.setHeader(key,value);res.end(Buffer.from(await result.arrayBuffer()));
}
