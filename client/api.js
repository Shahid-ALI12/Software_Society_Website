export async function api(action,{kind,cursor,method='GET',body,key,authenticated=false,timeoutMs=12000}={}){
 const query=new URLSearchParams({action});if(kind)query.set('kind',kind);if(cursor)query.set('cursor',cursor);
 const headers={};if(body)headers['Content-Type']='application/json';if(key)headers['Idempotency-Key']=key;
 if(authenticated){
  const [{auth},{ready}]=await Promise.all([import('./firebase.js'),import('./auth-service.js')]);await ready;await auth.authStateReady();
  if(!auth.currentUser)throw new Error('Please sign in from Account before continuing.');
  headers.Authorization='Bearer '+await auth.currentUser.getIdToken();
 }
 const response=await fetch('/api/portal?'+query,{method,headers,body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(timeoutMs)});
 let data;try{data=await response.json();}catch{throw new Error('The data service is not available yet. Please try again later.');}
 if(!response.ok){const error=new Error(data.message||'Request failed. Please try again.');error.status=response.status;throw error;}return data;
}
export function escapeHTML(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
// A real internet address: has a dot, is not an IP number, not localhost or an internal name. Mirrors the server.
const publicHost=h=>typeof h==='string'&&h.includes('.')&&!h.includes(':')&&!/^\d{1,3}(\.\d{1,3}){3}$/.test(h)&&!/(^|\.)(localhost|local|internal|lan)$/i.test(h);
// Files uploaded from a PC: older entries were saved as /media/<id>; both forms open the same file through the API.
const uploadedFile=v=>{const m=typeof v==='string'&&v.match(/^\/(?:media\/|api\/portal\?action=media&id=)([a-f0-9]{32})$/);return m?'/api/portal?action=media&id='+m[1]:'';};
export function safeImage(value){if(uploadedFile(value))return uploadedFile(value);if(typeof value==='string'&&/^\/assets\/[A-Za-z0-9._-]+\.(?:svg|png|jpe?g|webp)$/.test(value))return value;try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&publicHost(u.hostname)?u.href:'';}catch{return '';}}
export function safeLinkedIn(value){try{const u=new URL(value);return u.protocol==='https:'&&['www.linkedin.com','linkedin.com'].includes(u.hostname)&&u.pathname.startsWith('/in/')?u.href:'';}catch{return '';}}
// Event photo galleries: a stored comma-separated URL string becomes a bounded
// list of provider-whitelisted image URLs. Anything unsafe is silently dropped
// so stored content can never render an executable or foreign image source.
export function safeImageList(value){return String(value??'').split(',').map(s=>safeImage(s.trim())).filter(Boolean).slice(0,20);}
// Public registration/apply links on events. Mirrors server registrationURL():
// https-only, no embedded credentials — anything else (javascript:, data:, etc.)
// is dropped so stored content can never create an executable hyperlink.
export function safeLink(value){if(uploadedFile(value))return uploadedFile(value);try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password&&publicHost(u.hostname)?u.href:'';}catch{return '';}}
