import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import { getDownloadURL } from 'firebase-admin/storage';
import { exact, invalid } from './schema.mjs';
import { RequestError } from './security/errors.mjs';
export async function normalizeImage(body){
 exact(body,['base64']);
 if(typeof body.base64!=='string'||body.base64.length>2800000||!body.base64.length||!/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(body.base64))throw invalid();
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
export async function uploadDocument(bucket,body){
 if(process.env.ENABLE_PHOTO_UPLOADS==='false')throw new RequestError(503,'storage_not_configured','Uploads are not enabled yet. Paste a Google Drive share link instead.');
 const {bytes,filename}=checkPdf(body),file=bucket.file('public-media/docs/'+randomUUID()+'.pdf');
 try{
  await file.save(bytes,{resumable:false,metadata:{contentType:'application/pdf',contentDisposition:'inline; filename="'+filename+'"',cacheControl:'public,max-age=31536000,immutable',metadata:{firebaseStorageDownloadTokens:randomUUID()}}});
  return {url:await getDownloadURL(file)};
 }catch{throw new RequestError(503,'storage_unavailable','Document upload failed. Check Storage configuration and try again.');}
}
export async function uploadImage(bucket,body){
 if(process.env.ENABLE_PHOTO_UPLOADS==='false')throw new RequestError(503,'storage_not_configured','Direct uploads are not enabled yet. Use a supported hosted photo URL instead.');
 const bytes=await normalizeImage(body),file=bucket.file('public-media/'+randomUUID()+'.webp');
 try{
  await file.save(bytes,{resumable:false,metadata:{contentType:'image/webp',cacheControl:'public,max-age=31536000,immutable',metadata:{firebaseStorageDownloadTokens:randomUUID()}}});
  return {url:await getDownloadURL(file)};
 }catch{throw new RequestError(503,'storage_unavailable','Photo upload failed. Check Storage configuration and try again.');}
}
