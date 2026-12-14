import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import { getDownloadURL } from 'firebase-admin/storage';
import { exact, invalid } from './schema.mjs';
import { RequestError } from './security/errors.mjs';
export async function normalizeImage(body){
 exact(body,['base64']);
 if(typeof body.base64!=='string'||body.base64.length>2800000||!body.base64.length||body.base64.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(body.base64))throw invalid();
 const input=Buffer.from(body.base64,'base64');if(input.length>2*1024*1024)throw new RequestError(413,'image_too_large','Choose a photo smaller than 2 MB.');
 try{
  const decoder=sharp(input,{limitInputPixels:24000000,animated:false});
  const metadata=await decoder.metadata();
  if(!['jpeg','png','webp'].includes(metadata.format)||(metadata.pages||1)>1)throw invalid();
  return await decoder.rotate().resize({width:1920,height:1920,fit:'inside',withoutEnlargement:true}).webp({quality:82}).toBuffer();
 }catch{throw new RequestError(400,'invalid_image','Choose a still JPEG, PNG or WebP photo under 24 megapixels.');}
}
// Documents: PDF only, checked by content (the file must start with %PDF-), at most 3 MB, and refused when it
// contains scripts, launch actions or embedded files. This is a best-effort screen, not a virus scanner.
export function checkPdf(body){
 exact(body,['base64','name']);
 if(typeof body.base64!=='string'||!body.base64.length||body.base64.length>4300000||body.base64.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(body.base64))throw invalid(); // flat pattern: a nested one can overflow the stack on multi-MB input
 if(typeof body.name!=='string'||body.name.length>200)throw invalid();
 const input=Buffer.from(body.base64,'base64');
 if(input.length>3*1024*1024)throw new RequestError(413,'document_too_large','Choose a PDF smaller than 3 MB.');
 if(input.subarray(0,5).toString('latin1')!=='%PDF-')throw new RequestError(400,'invalid_document','Only PDF documents can be attached.');
 if(/\/(JavaScript|JS|Launch|EmbeddedFile|RichMedia|XFA)\b/.test(input.toString('latin1')))throw new RequestError(400,'unsafe_document','This PDF contains scripts or embedded files. Export a plain PDF and try again.');
 const base=body.name.replace(/\.pdf$/i,'').replace(/[^A-Za-z0-9 _-]/g,'').trim().slice(0,60)||'update';
 return {bytes:input,filename:base+'.pdf'};
}

// Writing to Storage, with the two common set-up problems told apart (instead of one vague message):
//  - the bucket does not exist under that name. Projects made before late 2024 use "<project>.appspot.com", newer ones
//    "<project>.firebasestorage.app", so the other name is tried once automatically;
//  - the server account has no permission on the bucket.
// The real error is written to the server log (no secrets in it) so it can be read in Vercel > Logs.
const errCode=e=>Number(e?.code||e?.response?.status||0);
function otherBucketName(name){return name.endsWith('.firebasestorage.app')?name.replace(/\.firebasestorage\.app$/,'.appspot.com'):name.endsWith('.appspot.com')?name.replace(/\.appspot\.com$/,'.firebasestorage.app'):null;}
export async function saveToStorage(bucket,path,bytes,metadata){
 const attempt=async b=>{const file=b.file(path);await file.save(bytes,{resumable:false,metadata});return {file};};
 try{return await attempt(bucket);}
 catch(first){
  console.error('storage upload failed',bucket?.name,errCode(first),String(first?.message||first).slice(0,300));
  const alt=otherBucketName(bucket?.name||'');
  if(errCode(first)===404&&alt&&bucket.storage?.bucket){
   try{return await attempt(bucket.storage.bucket(alt));}catch(second){console.error('storage retry failed',alt,errCode(second),String(second?.message||second).slice(0,300));throw explainStorage(second,alt);}
  }
  throw explainStorage(first,bucket?.name);
 }
}
export function explainStorage(e,name){
 const code=errCode(e);
 if(code===404)return new RequestError(503,'storage_missing','Storage is not set up: the bucket '+(name||'')+' does not exist. In Firebase Console open Storage and click Get started (this may need the Blaze plan), then set FIREBASE_STORAGE_BUCKET in Vercel if the bucket has a different name. Until then, paste a photo link instead.');
 if(code===403||code===401)return new RequestError(503,'storage_forbidden','The website server is not allowed to write to Storage. In Google Cloud Console give its service account the role Storage Object Admin on the bucket '+(name||'')+'. Until then, paste a photo link instead.');
 return new RequestError(503,'storage_unavailable','Photo upload failed. Check Storage configuration and try again.');
}
// Cloud Storage is used when it works. When it is not set up (or not allowed), the file is kept in Firestore instead and
// served from /media/<id>, so PC uploads work without it. After a Storage failure it is not retried for 10 minutes.
let storageDownUntil=0;
async function storeFile({bucket,path,bytes,metadata,media}){
 if(Date.now()>=storageDownUntil){
  try{const {file}=await saveToStorage(bucket,path,bytes,metadata);
   try{return {url:await getDownloadURL(file)};}catch(e){console.error('download url failed',errCode(e),String(e?.message||e).slice(0,200));throw explainStorage(e,bucket?.name);}
  }catch(e){if(!media)throw e;storageDownUntil=Date.now()+600000;}
 }
 try{return {url:'/api/portal?action=media&id='+await media.save(metadata.contentType,bytes)};}
 catch(e){console.error('media save failed',String(e?.message||e).slice(0,200));throw new RequestError(503,'storage_unavailable','Upload failed. Please try again, or paste a link instead.');}
}
export function resetStorageMemory(){storageDownUntil=0;}
export async function uploadDocument(bucket,body,media){
 if(process.env.ENABLE_PHOTO_UPLOADS==='false')throw new RequestError(503,'storage_not_configured','Uploads are switched off. Paste a link instead.');
 const {bytes,filename}=checkPdf(body);
 return storeFile({bucket,media,bytes,path:'public-media/docs/'+randomUUID()+'.pdf',metadata:{contentType:'application/pdf',contentDisposition:'inline; filename="'+filename+'"',cacheControl:'public,max-age=31536000,immutable',metadata:{firebaseStorageDownloadTokens:randomUUID()}}});
}
export async function uploadImage(bucket,body,media){
 if(process.env.ENABLE_PHOTO_UPLOADS==='false')throw new RequestError(503,'storage_not_configured','Direct uploads are not enabled yet. Use a supported hosted photo URL instead.');
 const bytes=await normalizeImage(body);
 return storeFile({bucket,media,bytes,path:'public-media/'+randomUUID()+'.webp',metadata:{contentType:'image/webp',cacheControl:'public,max-age=31536000,immutable',metadata:{firebaseStorageDownloadTokens:randomUUID()}}});
}
