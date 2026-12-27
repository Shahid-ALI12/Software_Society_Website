import { RequestError } from './security/errors.mjs';
import { fields, kinds, settingFields, settingTextFields, featuredGroups, featuredTiers, defaultLeadershipTiers, tierKeyPattern, eventCategories, cabinetGenders } from '../shared/content-schema.js';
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
// A real internet address: has a dot, is not an IP number, not localhost or an internal name.
// Files uploaded from a PC when Cloud Storage is not available (see server/uploads.mjs).
export const mediaPath=/^\/(?:media\/|api\/portal\?action=media&id=)[a-f0-9]{32}$/;
export function publicHost(h){return typeof h==='string'&&h.includes('.')&&!h.includes(':')&&!/^\d{1,3}(\.\d{1,3}){3}$/.test(h)&&!/(^|\.)(localhost|local|internal|lan)$/i.test(h);}
export function imageURL(value, required=false) {
 const v=text(value,2000,required?1:0); if(!v) return '';
 if(mediaPath.test(v)) return v; // a photo uploaded from a PC and kept by this site
 let u; try{u=new URL(v);}catch{throw invalid();}
 // The server never fetches these. Any public https address is accepted (a plain page cannot run anything from an image URL).
 if(u.protocol!=='https:' || u.username || u.password || u.port || !publicHost(u.hostname)) throw invalid('Use a photo link that starts with https:// (from any website), or upload the photo from your PC.');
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
 if(!['https:','http:'].includes(u.protocol) || u.username || u.password || !publicHost(u.hostname))throw invalid('Enter a web link that starts with https:// (or http://), for example https://forms.gle/...');
 return u.href;
}
// An attached document on an update: a PDF uploaded through this site, or a link to a document anywhere on the web.
export function documentURL(value) {
 const v=text(value,700); if(!v)return '';
 if(mediaPath.test(v))return v;
 let u;try{u=new URL(v);}catch{throw invalid('Enter a valid document link.');}
 if(!['https:','http:'].includes(u.protocol)||u.username||u.password||!publicHost(u.hostname))throw invalid('Upload a PDF here, or paste a link to the document (Google Drive, a website, anywhere).');
 return u.href;
}
export function identifier(v){ if(typeof v!=='string'||!/^[A-Za-z0-9_-]{1,80}$/.test(v))throw invalid();return v; }
// Optional photo gallery on events: one string of comma-separated image URLs
// (posters are session photos taken during the event). Each URL must pass the
// same strict imageURL() gate; the list is capped so the payload stays bounded.
export function imageList(value) {
 const v=text(value,4000); if(!v)return '';
 const urls=v.split(',').map(s=>s.trim()).filter(Boolean);
 if(urls.length>20)throw invalid('Add up to 20 photos.');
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
  data[key]=field(spec[key],()=>(key==='image'||key==='imageMobile')?imageURL(v,body.kind==='gallery'):key==='alertBar'?alertValue(v):key==='homeFeatured'?yesNo(v):key==='authors'?text(v,500,0):key==='linkedin'?linkedIn(v):key==='link'?registrationURL(v):key==='attachment'?documentURL(v):key==='photos'?imageList(v):key==='displayOrder'?displayOrder(v):['bio','contributions','experience','education','achievements'].includes(key)?text(v,4000,0):key==='skills'?text(v,500,0):key==='rating'?rating(v):key==='message'?text(v,body.kind==='featured'?1500:600,0):key==='team'?text(v,500,0):key==='attachmentName'?text(v,100,0):text(v,key==='body'?12000:key==='description'?4000:200,key==='title'?1:0));
 }
 if((data.image||data.imageMobile)&&!data.alt)throw invalid('Add a photo description before saving.');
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
 // tier is no longer a fixed enum: admins can add their own sections from the Leadership
 // panel (settings.leadershipTiers), so any short id-safe key is accepted here — the set of
 // sections actually shown on Home is whatever is currently saved in settings, plus the
 // always-present "faculty". The historic defaults still work with no settings saved at all.
 if(body.kind==='featured' && !tierKeyPattern.test(data.tier||''))throw invalid('Choose where this person appears (pick a section).');
 if(body.kind==='featured' && !Object.keys(featuredGroups).includes(data.group))throw invalid('Choose a valid featured tab (e.g. hod, director, patron, dean).');
 return {kind:body.kind,status:body.status,data};
}
export function validateSettings(body){
 exact(body,['photos','currentSession','texts','leadershipTiers']);exact(body.photos,Object.keys(settingFields));
 const photos={};for(const key of Object.keys(settingFields)){
  exact(body.photos[key],['url','alt']);photos[key]={url:field(settingFields[key],()=>imageURL(body.photos[key].url)),alt:text(body.photos[key].alt,200)};
  if(photos[key].url&&!photos[key].alt)throw invalid(settingFields[key]+': add a photo description.');
 }
 const currentSession=text(body.currentSession,9,9);if(!/^20\d{2}-20\d{2}$/.test(currentSession))throw invalid();
 // HOD text fields are optional but, if present, must be sane strings so the homepage
 // block is never fed control characters or a multi-megabyte paste.
 exact(body.texts,Object.keys(settingTextFields));
 const texts={};for(const key of Object.keys(settingTextFields)){const limit=key.startsWith('about')?2000:200;texts[key]=text(body.texts[key],limit);}
 if(texts.navColor&&!/^#[0-9a-fA-F]{6}$/.test(texts.navColor))throw invalid('Top bar colour must look like #ffffff (a # and six letters or numbers).');
 if(!['','on','off'].includes(texts.siteAnimations.toLowerCase()))throw invalid('Animations: type on or off, or leave it empty.');
 // Leadership sections (Home: "Top Leadership" and any admin-added sections). Optional —
 // older saves, or a save from a form that doesn't touch this, fall back to the defaults.
 // "faculty" is reserved: it is always its own fixed section and is never stored here.
 let leadershipTiers=defaultLeadershipTiers;
 if(body.leadershipTiers!==undefined){
  if(!Array.isArray(body.leadershipTiers)||body.leadershipTiers.length<1||body.leadershipTiers.length>8)throw invalid('Add between 1 and 8 leadership sections.');
  const seen=new Set();
  leadershipTiers=body.leadershipTiers.map(t=>{
   exact(t,['key','label','style']);
   const key=text(t.key,40,1);
   if(!tierKeyPattern.test(key)||key.toLowerCase()==='faculty')throw invalid('Each section needs a short id (letters/numbers only) and cannot be named "faculty".');
   if(seen.has(key.toLowerCase()))throw invalid('Section ids must be unique.');
   seen.add(key.toLowerCase());
   const label=text(t.label,60,1);
   const style=['bar','card'].includes(t.style)?t.style:'card';
   return {key,label,style};
  });
 }
 return {photos,currentSession,texts,leadershipTiers};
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
function alertValue(v){const x=String(v??'').trim().toLowerCase();if(!['','yes','no','urgent'].includes(x))throw invalid('Alert bar: type yes, urgent, no, or leave it empty.');return x;}
function yesNo(v){const x=String(v??'').trim().toLowerCase();if(!['','yes','no'].includes(x))throw invalid('Show on Home: type yes or no.');return x;}
