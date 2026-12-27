import { api,escapeHTML as h } from './api.js';
import { certificateSvg } from './certificate.js';
import { certificateTypes,certificateThemes,parseCsv,checkRecipients } from '../shared/certificates.js';
const root=document.getElementById('certificates-panel'),$=id=>root.querySelector('#c-'+id);
const box='block w-full border border-slate-300 bg-white p-2 mt-1',btn='bg-brand-800 text-white font-semibold px-4 py-2';
let people=[],items=[],logos=[],signatures=['',''],replacing='';
const call=(action,body)=>api(action,{authenticated:true,method:body?'POST':'GET',body,timeoutMs:30000});
const dataUrl=async src=>{if(!src)return '';const r=await fetch(src);if(!r.ok)throw new Error('Could not load a logo or signature.');const blob=await r.blob();return new Promise(ok=>{const f=new FileReader();f.onload=()=>ok(f.result);f.readAsDataURL(blob);});};
const run=async work=>{$('note').textContent='Working…';try{await work();$('note').textContent='';}catch(e){$('note').textContent=e.message;alert(e.message);}};
const draft=()=>({type:$('type').value,theme:$('theme').value,eventName:$('event').value,eventDate:$('eventDate').value,issueDate:$('issueDate').value,body:$('body').value,
 signatories:[0,1].map(i=>({name:$('sn'+i).value.trim(),title:$('st'+i).value.trim(),image:signatures[i]})).filter(s=>s.name&&s.title)});
function preview(){const d=draft();$('preview').innerHTML=certificateSvg({...d,eventDate:d.eventDate||'2000-01-01',issueDate:d.issueDate||'2000-01-01',name:people[0]?.name||'Recipient name',position:people[0]?.position||'',id:'preview'},{url:location.origin+'/verify',logos});}
function table(){people=checkRecipients(people);const bad=people.filter(p=>p.problem).length;
 $('people').innerHTML=people.map((p,i)=>`<tr class="border-b"><td>${h(p.name)}</td><td>${h(p.position)}</td><td>${h(p.email)}</td><td class="text-red-700">${p.problem.replace('_',' ')}</td><td class="whitespace-nowrap"><button type="button" data-change="${i}" class="mr-3">Edit</button><button type="button" data-drop="${i}">Remove</button></td></tr>`).join('');
 $('count').textContent=`${people.length} recipients, ${bad} to fix (limit 200 per batch)`;$('issue').disabled=!people.length||bad>0||people.length>(replacing?1:200);$('issue').textContent=replacing?'Save changes':'Issue certificates';$('cancel').hidden=!replacing;preview();}
async function pdf(c){
 const {jsPDF}=await import('jspdf');
 const signatories=await Promise.all(c.signatories.map(async s=>({...s,image:await dataUrl(s.image)})));
 const svg=certificateSvg({...c,signatories},{url:location.origin+'/verify/'+c.id,logos:await Promise.all(logos.map(dataUrl))}).replace('width="100%"','width="3508" height="2480"');
 const img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);await img.decode();
 const canvas=Object.assign(document.createElement('canvas'),{width:3508,height:2480});canvas.getContext('2d').drawImage(img,0,0,3508,2480);
 const doc=new jsPDF({orientation:'landscape',unit:'mm',format:'a4'});doc.addImage(canvas.toDataURL('image/jpeg',.92),'JPEG',0,0,297,210);return doc.output('blob');}
const save=(blob,name)=>{const a=Object.assign(document.createElement('a'),{href:URL.createObjectURL(blob),download:name});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);};
const fileName=c=>`${c.name.replace(/[^\p{L}\p{N}]+/gu,'-')}-${c.id.slice(0,6)}`;
function list(){const q=$('search').value.toLowerCase();
 $('list').innerHTML=items.filter(c=>[c.name,c.eventName,c.id].join(' ').toLowerCase().includes(q)).slice(0,100).map(c=>`<div class="border-b py-2 flex flex-wrap gap-3 items-center"><span class="flex-1"><b>${h(c.name)}</b>, ${h(c.eventName)} (${h(c.status)}${c.revokedReason?': '+h(c.revokedReason):''})</span>${c.status==='valid'?`<button data-edit="${h(c.id)}">Edit</button>`:''}<a href="/verify/${h(c.id)}" target="_blank" rel="noopener">View</a><button data-pdf="${h(c.id)}">PDF</button><button data-zip="${h(c.batchId)}">Batch ZIP</button>${c.status==='valid'?`<button data-revoke="${h(c.id)}" class="text-red-700">Revoke</button>`:''}<button data-delete="${h(c.id)}" class="text-red-700">Delete</button></div>`).join('')||'<p>No certificates found.</p>';}
const refresh=async()=>{items=(await call('cert-list')).items;list();};
function build(){
 const field=(id,label,type='text')=>`<label class="block">${label}<input id="c-${id}" type="${type}" class="${box}"></label>`;
 const select=(id,label,values)=>`<label class="block">${label}<select id="c-${id}" class="${box}">${values.map(v=>`<option value="${v}">${v[0].toUpperCase()+v.slice(1)}</option>`).join('')}</select></label>`;
 root.innerHTML=`<h2 class="text-xl font-bold">Certificates</h2><p id="c-note" role="status" class="text-brand-800 my-2"></p>
<div id="c-form" class="grid md:grid-cols-2 gap-3">${select('type','Type',certificateTypes)}${select('theme','Theme',certificateThemes)}${field('event','Event name')}${field('eventDate','Event date','date')}${field('issueDate','Issue date','date')}
<label class="block md:col-span-2">Body text. Use {name} and {position}.<textarea id="c-body" maxlength="600" class="${box}"></textarea></label>
${[0,1].map(i=>`<fieldset><legend class="font-semibold">Signatory ${i+1}</legend>${field('sn'+i,'Name')}${field('st'+i,'Title')}<label class="block">Signature image (public link once issued)<input data-sign="${i}" type="file" accept="image/png,image/jpeg,image/webp" class="${box}"></label></fieldset>`).join('')}</div>
<div id="c-preview" class="my-4 border border-slate-300 max-w-3xl"></div>
<h3 class="font-bold">Recipients</h3><div class="grid md:grid-cols-3 gap-3">${field('name','Name')}${field('position','Position')}${field('email','Email (optional)')}</div><button id="c-add" type="button" class="${btn} mt-2">Add recipient</button>
<label class="block mt-3">Paste CSV (name, position, email)<textarea id="c-csv" class="${box}"></textarea></label><input id="c-file" type="file" accept=".csv,text/csv" class="my-2"><button id="c-parse" type="button" class="${btn}">Add from CSV</button>
<p id="c-count" class="mt-3"></p><div class="overflow-x-auto"><table class="w-full text-left"><tbody id="c-people"></tbody></table></div><button id="c-issue" type="button" class="${btn} mt-3 disabled:opacity-50">Issue certificates</button> <button id="c-cancel" type="button" class="px-4 py-2" hidden>Cancel edit</button>
<h3 class="font-bold mt-8">Issued (latest 1000)</h3>${field('search','Search name, event or ID')}<div id="c-list"></div>`;
 $('form').oninput=preview;$('search').oninput=list;
 $('cancel').onclick=()=>{replacing='';people=[];table();};
 $('add').onclick=()=>{people.push({name:$('name').value.trim(),position:$('position').value.trim(),email:$('email').value.trim()});['name','position','email'].forEach(k=>$(k).value='');table();};
 $('parse').onclick=()=>{people.push(...parseCsv($('csv').value));$('csv').value='';table();};
 $('file').onchange=async e=>{$('csv').value=await e.target.files[0].text();};
 const missing=()=>{for(const [id,label] of [['event','Event name'],['eventDate','Event date'],['issueDate','Issue date'],['body','Body text']])if(!$(id).value.trim()){$(id).focus();$(id).scrollIntoView({block:'center'});return 'Fill in "'+label+'" first.';}
  for(const i of [0,1]){const name=$('sn'+i).value.trim(),title=$('st'+i).value.trim();if((name||title||signatures[i])&&!(name&&title)){$('sn'+i).scrollIntoView({block:'center'});return 'Signatory '+(i+1)+' needs both a name and a title.';}}return '';};
 $('issue').onclick=()=>run(async()=>{const problem=missing();if(problem)throw new Error(problem);const id=replacing,total=people.length;if(!confirm(id?'Save changes? The QR code stays the same. Send the person the new PDF.':`Issue ${people.length} certificates? Check names and dates first.`))return;$('issue').disabled=true;try{
  if(id){const {problem,...one}=people[0];await call('cert-update',{id,...draft(),...one});}else await call('cert-issue',{...draft(),recipients:people.map(({problem,...p})=>p)});
  replacing='';people=[];await refresh();alert(id?'Changes saved.':total+' certificates issued. Download them from the list below.');$('search').scrollIntoView();}finally{table();}});
 root.querySelectorAll('[data-sign]').forEach(input=>input.onchange=()=>run(async()=>{const bitmap=await createImageBitmap(input.files[0]),scale=Math.min(1,600/bitmap.width);
  const canvas=Object.assign(document.createElement('canvas'),{width:Math.round(bitmap.width*scale),height:Math.round(bitmap.height*scale)}),g=canvas.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,canvas.width,canvas.height);g.drawImage(bitmap,0,0,canvas.width,canvas.height);
  signatures[input.dataset.sign]=(await call('upload',{base64:canvas.toDataURL('image/jpeg',.9).split(',')[1]})).url;preview();}));
}
root.addEventListener('click',e=>{const d=e.target.dataset;
 if(d.change){const [p]=people.splice(+d.change,1);['name','position','email'].forEach(k=>$(k).value=p[k]||'');table();$('name').focus();}
 if(d.edit){const c=items.find(i=>i.id===d.edit);replacing=c.id;
  for(const [id,key] of [['type','type'],['theme','theme'],['event','eventName'],['eventDate','eventDate'],['issueDate','issueDate'],['body','body']])$(id).value=c[key];
  [0,1].forEach(i=>{const sign=c.signatories?.[i];$('sn'+i).value=sign?.name||'';$('st'+i).value=sign?.title||'';signatures[i]=sign?.image||'';});
  people=[{name:c.name,position:c.position||'',email:c.email||''}];table();$('form').scrollIntoView();}
 if(d.drop){people.splice(+d.drop,1);table();}
 if(d.pdf)run(async()=>{const c=items.find(i=>i.id===d.pdf);if(c.status!=='valid')throw new Error('Revoked certificates cannot be downloaded.');save(await pdf(c),fileName(c)+'.pdf');});
 if(d.zip)run(async()=>{const {default:JSZip}=await import('jszip'),zip=new JSZip();for(const c of items.filter(i=>i.batchId===d.zip&&i.status==='valid'))zip.file(fileName(c)+'.pdf',await pdf(c));save(await zip.generateAsync({type:'blob'}),'certificates.zip');});
 if(d.delete&&confirm('Delete this certificate? Its QR code will show Not found. You cannot undo this from the website.'))run(async()=>{await call('cert-delete',{id:d.delete});if(replacing===d.delete){replacing='';people=[];table();}await refresh();});
 if(d.revoke){const reason=prompt('Reason for revoking');if(reason?.trim())run(async()=>{await call('cert-revoke',{id:d.revoke,reason});await refresh();});}});
document.querySelector('[data-panel="certificates-panel"]').addEventListener('click',()=>{if(!root.firstChild){build();table();}run(async()=>{if(!logos.length){const photos=(await api('public',{kind:'settings'}).catch(()=>({}))).photos||{};logos=['societyLogo','ntuLogo','daiLogo'].map((k,i)=>photos[k]?.url||`/assets/${['society','ntu','dai'][i]}-logo.webp`);preview();}await refresh();});});
