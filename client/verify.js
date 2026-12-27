import './styles.css';
import { certificateSvg,longDate } from './certificate.js';
const out=document.getElementById('result'),input=document.getElementById('cert-id');
const clean=v=>v.trim().toLowerCase().replace(/\s/g,'');
const say=(heading,note)=>{const h=document.createElement('h2'),p=document.createElement('p');h.className='text-xl font-bold text-brand-800';h.textContent=heading;p.textContent=note||'';out.replaceChildren(h,p);};
const get=query=>fetch('/api/portal?'+query).then(async r=>{const data=await r.json();if(!r.ok)throw new Error(data.error?.message||data.message||'Could not check right now. Try again.');return data;});
async function check(id){
 say('Checking…');
 try{
  const [c,settings]=await Promise.all([get('action=cert-verify&id='+encodeURIComponent(id)),get('action=public&kind=settings').catch(()=>({}))]);
  if(c.status==='not_found')return say('Not found','No certificate has this ID. Check each character and try again.');
  const photos=settings.photos||{},logos=['societyLogo','ntuLogo','daiLogo'].map((k,i)=>photos[k]?.url||`/assets/${['society','ntu','dai'][i]}-logo.webp`);
  say(c.status==='valid'?'Verified':'Revoked',c.status==='valid'?'':'This certificate has been revoked and is no longer valid.');
  const facts=document.createElement('p');facts.className='my-3 font-semibold';facts.textContent=`${c.name}: ${c.type} certificate for ${c.eventName}, ${longDate(c.eventDate)}`;
  const sheet=document.createElement('div');sheet.className='border border-slate-300'+(c.status==='valid'?'':' opacity-50');
  sheet.innerHTML=certificateSvg(c,{url:location.origin+'/verify/'+c.id,logos});
  out.append(facts,sheet);
  if(c.updatedAt){const note=document.createElement('p');note.className='mt-3';note.textContent='Corrected on '+longDate(c.updatedAt.slice(0,10))+'. Older copies of this certificate may differ.';out.append(note);}
 }catch(e){say('Could not check',e.message);}
}
document.getElementById('lookup').addEventListener('submit',e=>{e.preventDefault();const id=clean(input.value);history.pushState(null,'','/verify/'+encodeURIComponent(id));check(id);});
const route=()=>{const id=clean(decodeURIComponent(location.pathname.split('/')[2]||''));input.value=id;id?check(id):out.replaceChildren();};
addEventListener('popstate',route);route();
