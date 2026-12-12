import { RequestError } from './security/errors.mjs';
import { fields, kinds, settingFields, settingTextFields, featuredGroups, featuredTiers, eventCategories, cabinetGenders } from '../shared/content-schema.js';
import { linkInText } from './security/submissions.mjs';
export const invalid = (message='Check the submitted fields.') => new RequestError(400, 'invalid_input', message);
function field(label, fn){try{return fn();}catch(e){if(e instanceof RequestError)throw invalid(label+': '+e.message);throw e;}}
export function exact(value, keys) {
 if (!value || Object.getPrototypeOf(value)!==Object.prototype || Object.keys(value).some(k=>!keys.includes(k))) throw invalid();
}
export function text(value, max=200, min=0) {
 if(typeof value!=='string') throw invalid();
 const v=value.trim();
 if(v.length<min || v.length>max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(v)) throw invalid();
 return v;
}
export function imageURL(value, required=false) {
 const v=text(value,2000,required?1:0); if(!v) return '';
 let u; try{u=new URL(v);}catch{throw invalid();}
 // Never fetch arbitrary URLs on the server. Limit browser images to established image providers.
 // images.unsplash.com/images.pexels.com/res.cloudinary.com: stock photo sites.
 // firebasestorage.googleapis.com: this project's own uploads (see path check below).
 // lh3.googleusercontent.com: Google Photos/Drive "share" links use this host.
 // i.imgur.com/raw.githubusercontent.com: common free image hosts people already use.
 const allowedImageHosts=['images.unsplash.com','images.pexels.com','res.cloudinary.com','firebasestorage.googleapis.com','lh3.googleusercontent.com','i.imgur.com','raw.githubusercontent.com'];
 if(u.protocol!=='https:' || u.username || u.password || u.port || !allowedImageHosts.includes(u.hostname)) throw invalid('Use an HTTPS photo URL from Unsplash, Pexels, Cloudinary, Google Photos/Drive, Imgur, GitHub or this project’s Firebase Storage — or upload the photo from your PC instead.');
 if(u.hostname==='firebasestorage.googleapis.com' && !u.pathname.startsWith('/v0/b/softwarewebsite-861b4.firebasestorage.app/o/')) throw invalid();
 return u.href;
}
export function linkedIn(value) {
 const v=text(value,500); if(!v)return '';
 let u;try{u=new URL(v);}catch{throw invalid('Enter a valid LinkedIn URL.');}
 if(u.protocol!=='https:' || !['www.linkedin.com','linkedin.com'].includes(u.hostname) || u.username || u.password || u.port)throw invalid('Use a valid LinkedIn URL (https://www.linkedin.com/in/your-name or /company/your-company).');
 if(!u.pathname.startsWith('/in/') && !u.pathname.startsWith('/company/'))throw invalid('LinkedIn URL must be a personal profile (linkedin.com/in/...) or company page (linkedin.com/company/...).');
 return u.href;
}
// Optional registration/apply link on events (Google Forms, Eventbrite, society
// site — any secure public page). https-only and credential-free so the link can
// never smuggle a javascript:/data: scheme or embedded credentials into the page.
export function registrationURL(value) {
 const v=text(value,500); if(!v)return '';
 let u;try{u=new URL(v);}catch{throw invalid('Enter a valid registration URL.');}
 if(u.protocol!=='https:' || u.username || u.password || u.port || !u.hostname.includes('.'))throw invalid('Use a secure https:// registration link, for example https://forms.gle/... or https://www.eventbrite.com/...');
 return u.href;
}
// An attached document on an update: a PDF uploaded through this site, or a Google Drive / Docs share link.
// Nothing else is accepted, so an update can never point visitors at an unknown file host.
export function documentURL(value) {
 const v=text(value,700); if(!v)return '';
 let u;try{u=new URL(v);}catch{throw invalid('Enter a valid document link.');}
 const own=u.hostname==='firebasestorage.googleapis.com'&&u.pathname.startsWith('/v0/b/softwarewebsite-861b4.firebasestorage.app/o/public-media%2Fdocs%2F');
 if(u.protocol!=='https:'||u.username||u.password||u.port||!(own||['drive.google.com','docs.google.com'].includes(u.hostname)))throw invalid('Upload a PDF here, or paste a Google Drive or Google Docs share link.');
 return u.href;
}
export function identifier(v){ if(typeof v!=='string'||!/^[A-Za-z0-9_-]{1,80}$/.test(v))throw invalid();return v; }
// Optional photo gallery on events: one string of comma-separated image URLs
// (posters are session photos taken during the event). Each URL must pass the
// same strict imageURL() gate; the list is capped so the payload stays bounded.
export function imageList(value) {
 const v=text(value,4000); if(!v)return '';
 const urls=v.split(',').map(s=>s.trim()).filter(Boolean);
 if(urls.length>20)throw invalid('Add up to 20 event photos.');
 return urls.map(u=>imageURL(u)).join(',');
}
export function version(v){if(!Number.isSafeInteger(v)||v<0)throw invalid();return v;}
// Optional small non-negative integer used for ordering featured people inside a tab.
// Optional 1-5 star rating on feedback. Stored as a string like every other field; empty means no rating.
function rating(v){if(v===undefined||v===null||v==='')return '';const n=Number(v);if(!Number.isSafeInteger(n)||n<1||n>5)throw invalid('Rating must be a whole number from 1 to 5.');return String(n);}
function displayOrder(v){if(v===undefined||v===null||v==='')return 0;const n=Number(v);if(!Number.isSafeInteger(n)||n<0||n>9999)throw invalid('Display order must be a number between 0 and 9999.');return n;}
export function validateContent(body){
 exact(body,['kind','status','data']);if(!kinds.includes(body.kind)||!['draft','published','archived'].includes(body.status))throw invalid();
 const spec=fields[body.kind];exact(body.data,Object.keys(spec));const data={};
 for(const key of Object.keys(spec)) {
  const v=body.data[key]??'';
  data[key]=field(spec[key],()=>key==='image'?imageURL(v,body.kind==='gallery'):key==='linkedin'?linkedIn(v):key==='link'?registrationURL(v):key==='attachment'?documentURL(v):key==='photos'?imageList(v):key==='displayOrder'?displayOrder(v):key==='bio'?text(v,4000,0):key==='rating'?rating(v):key==='message'?text(v,body.kind==='featured'?1500:600,0):key==='team'?text(v,500,0):key==='attachmentName'?text(v,100,0):text(v,key==='body'?12000:key==='description'?4000:200,key==='title'?1:0));
 }
 if(data.image&&!data.alt)throw invalid('Add a photo description before saving.');
 if(body.kind==='events' && /^\d{2}-\d{2}-\d{4}$/.test(data.date))data.date=data.date.split('-').reverse().join('-');
 if(body.kind==='events' && (!/^\d{4}-\d{2}-\d{2}$/.test(data.date)||!Number.isFinite(Date.parse(data.date))||new Date(data.date).toISOString().slice(0,10)!==data.date))throw invalid('Choose a valid event date using the date picker.');
 // status: the admin decides whether the event is upcoming or a past highlight;
 // the website's Upcoming / Past Highlights tabs follow this choice. Items saved
 // before the field existed default from their (now validated) event date.
 if(body.kind==='events'){
  if(!data.category)data.category='other';
  if(!Object.keys(eventCategories).includes(data.category))throw invalid('Choose a valid event category.');
  if(!data.status)data.status=data.date>=new Date().toISOString().slice(0,10)?'upcoming':'past';
  if(!['upcoming','past'].includes(data.status))throw invalid('Choose the event status: upcoming or past.');
  // Optional registration deadline: the public site stops showing the Apply
  // Now button once the deadline day has passed, even while the event itself
  // is still upcoming. Empty means no deadline — registration stays open.
  if(data.applyDeadline&&(!/^\d{4}-\d{2}-\d{2}$/.test(data.applyDeadline)||!Number.isFinite(Date.parse(data.applyDeadline))||new Date(data.applyDeadline).toISOString().slice(0,10)!==data.applyDeadline))throw invalid('Choose a valid apply deadline using the date picker, or leave it empty.');
 }
 if(body.kind==='notices'&&data.date&&(!/^\d{4}-\d{2}-\d{2}$/.test(data.date)||!Number.isFinite(Date.parse(data.date))||new Date(data.date).toISOString().slice(0,10)!==data.date))throw invalid('Choose a valid notice date.');
 if(body.kind==='cabinet' && (!/^20\d{2}-20\d{2}$/.test(data.session)||!['core','exec','general'].includes(data.group)))throw invalid('Choose a cabinet group and enter the session as 2026-2027.');
 if(body.kind==='cabinet'&&!Object.keys(cabinetGenders).includes(data.gender))throw invalid('Choose male, female or leave gender unset.');
 // placement: where to show this member. Default to 'both' for old data.
 if(body.kind==='cabinet'){
  if(!data.placement) data.placement='both';
  if(!['homepage','cabinet','both'].includes(data.placement)) throw invalid('Choose where to show this member: homepage, cabinet, or both.');
  // row: which row on the cabinet page (1=top). Default to 1 for old data.
  if(data.row===undefined||data.row===null||data.row==='') data.row=1;
  const rowNum=Number(data.row);
  if(!Number.isSafeInteger(rowNum)||rowNum<1||rowNum>20) throw invalid('Row must be a number between 1 and 20.');
  data.row=rowNum;
 }
 if(body.kind==='feedback'&&data.message.length<10)throw invalid('Feedback text must be at least 10 characters.');
 if(body.kind==='featured' && !Object.keys(featuredTiers).includes(data.tier))throw invalid('Choose where this person appears: senior leadership, junior leadership or faculty.');
 if(body.kind==='featured' && !Object.keys(featuredGroups).includes(data.group))throw invalid('Choose a valid featured tab (e.g. hod, director, patron, dean).');
 return {kind:body.kind,status:body.status,data};
}
export function validateSettings(body){
 exact(body,['photos','currentSession','texts']);exact(body.photos,Object.keys(settingFields));
 const photos={};for(const key of Object.keys(settingFields)){
  exact(body.photos[key],['url','alt']);photos[key]={url:field(settingFields[key],()=>imageURL(body.photos[key].url)),alt:text(body.photos[key].alt,200)};
  if(photos[key].url&&!photos[key].alt)throw invalid(settingFields[key]+': add a photo description.');
 }
 const currentSession=text(body.currentSession,9,9);if(!/^20\d{2}-20\d{2}$/.test(currentSession))throw invalid();
 // HOD text fields are optional but, if present, must be sane strings so the homepage
 // block is never fed control characters or a multi-megabyte paste.
 exact(body.texts,Object.keys(settingTextFields));
 const texts={};for(const key of Object.keys(settingTextFields)){const limit=key.startsWith('about')?2000:200;texts[key]=text(body.texts[key],limit);}
 return {photos,currentSession,texts};
}
// Public feedback form. Nothing here is shown until an admin approves it, but the text is
// still screened: a link in feedback is almost always spam, so it is refused outright.
export function validateFeedback(b){
 exact(b,['name','role','message','rating','consent']);if(b.consent!==true)throw invalid('Please agree that your name and feedback may be shown publicly.');
 const message=text(b.message,600,10);if(linkInText(message))throw invalid('Please remove links from your feedback.');
 const name=text(b.name,80,1),role=text(b.role??'',80,0);if(linkInText(name)||linkInText(role))throw invalid('Please remove links from your name and role.');
 return {name,role,message,rating:rating(b.rating),consent:true};
}
export function validateAlumni(b){
 exact(b,['name','batch','role','linkedin','email','consent']);if(b.consent!==true)throw invalid();
 // Email is private: only used to tell the applicant the decision. It is never copied to the public directory.
 const email=text(b.email,254,3);if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email))throw invalid();
 return {name:text(b.name,120,1),batch:text(b.batch,40,1),role:text(b.role,200,1),linkedin:linkedIn(b.linkedin),email,consent:true};
}
