import './styles.css';
import { api, safeImage } from './api.js';
import { fields,kinds,orderedKinds,settingFields,settingTextFields,featuredGroups,eventCategories,cabinetGenders } from '../shared/content-schema.js';
// esc = escapeHTML for safe text rendering in admin cards (alumni review, inbox, etc.)
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=id=>document.getElementById(id),state={id:null,version:0,settingsVersion:0,contentCursor:null,inboxCursor:null,usersCursor:null,uploadsEnabled:false};
let busy=false;
async function task(fn){if(busy)return;busy=true;document.querySelectorAll('button,input,select,textarea').forEach(b=>b.disabled=true);$('admin-status').textContent='Please wait…';try{await fn();}catch(e){$('admin-status').textContent=e.message||'Request failed. Please try again.';$('admin-status').scrollIntoView?.({block:'center',behavior:'smooth'});}finally{busy=false;document.querySelectorAll('button,input,select,textarea').forEach(b=>b.disabled=b.dataset.unavailable==='true');}}
function node(tag,text,classes){const e=document.createElement(tag);if(text)e.textContent=text;if(classes)e.className=classes;return e;}
function input(label,id,multiline=false){const wrap=node('label',label,'field-label');const field=node(multiline?'textarea':'input');field.id=id;field.name=id;if(multiline)field.rows=4;field.maxLength=id.endsWith('body')?12000:id.endsWith('description')?4000:id.endsWith('bio')?4000:2000;wrap.append(field);return wrap;}
// Shared upload pipeline: resize in-browser to max 1920px WebP, then push to
// the server. Returns the stored URL. Used by the single photo field and the
// events multi-photo gallery uploader.
async function resizeAndUpload(file,max){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024)throw new Error('Choose a JPEG, PNG or WebP photo no larger than 10 MB.');
 const bitmap=await createImageBitmap(file);
 let blob;try{if(bitmap.width*bitmap.height>24000000)throw new Error('Choose a photo smaller than 24 megapixels.');const scale=Math.min(1,(max||1920)/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',0.82));}finally{bitmap.close();}
 if(!blob||blob.size>2*1024*1024)throw new Error('This photo is still too large after resizing. Choose a smaller image.');
 const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(blob);});
 return (await api('upload',{method:'POST',authenticated:true,body:{base64}})).url;
}
function photo(label,prefix,max){
 const box=node('div',null,'photo-field'),url=input(label+' URL',prefix+'-url'),alt=input('Photo description',prefix+'-alt');
 const preview=node('img');preview.alt='Photo preview';preview.className='photo-preview';preview.hidden=true;
 const refresh=()=>{const v=safeImage(url.lastChild.value);preview.hidden=!v;if(v)preview.src=v;};url.lastChild.addEventListener('input',refresh);
 const hint=node('p',state.uploadsEnabled?'Choose a JPEG, PNG or WebP up to 10 MB. Large photos are resized before upload.':'PC uploads are not active yet. Ask the owner to finish photo storage setup, or paste a hosted photo URL.','text-sm text-slate-600');
 const fileWrap=node('label','Choose photo from PC','field-label'),file=node('input');file.type='file';file.accept='image/jpeg,image/png,image/webp';fileWrap.append(file);
 const button=node('button','Upload selected photo','secondary-button');button.type='button';
 for(const control of [file,button]){control.dataset.unavailable=String(!state.uploadsEnabled);control.disabled=!state.uploadsEnabled;}
 button.onclick=()=>task(async()=>{
  const f=file.files[0];if(!f)throw new Error('Choose a photo from your PC first.');
  url.lastChild.value=await resizeAndUpload(f,max);if(!alt.lastChild.value)alt.lastChild.value=$('field-title')?.value||label;refresh();file.value='';$('admin-status').textContent='Photo uploaded. Click Publish or Save website photos to make it visible.';
 });
 box.append(preview,url,alt,hint,fileWrap,button);box.refresh=refresh;return box;
}
// Attach a PDF to an update: choose a file, it is uploaded and its link is put in the box above. The server checks
// the file itself (must be a real PDF, 3 MB at most, no scripts). Without uploads enabled, a Google Drive link works.
function docUploader(urlField){
 const box=node('div',null,'photo-field space-y-2'),fileWrap=node('label','Choose a PDF from your PC','field-label'),file=node('input');file.type='file';file.accept='application/pdf,.pdf';fileWrap.append(file);
 const button=node('button','Upload PDF','secondary-button');button.type='button';
 for(const control of [file,button]){control.dataset.unavailable=String(!state.uploadsEnabled);control.disabled=!state.uploadsEnabled;}
 const clear=node('button','Remove document','secondary-button');clear.type='button';clear.onclick=()=>{urlField.value='';if($('field-attachmentName'))$('field-attachmentName').value='';$('admin-status').textContent='Document removed. Click Save or Publish to apply.';};
 button.onclick=()=>task(async()=>{
  const f=file.files[0];if(!f)throw new Error('Choose a PDF from your PC first.');
  if(f.type!=='application/pdf'&&!/\.pdf$/i.test(f.name))throw new Error('Only PDF documents can be attached.');
  if(f.size>3*1024*1024)throw new Error('Choose a PDF smaller than 3 MB.');
  const base64=await new Promise((resolve,reject)=>{const r=new window.FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=reject;r.readAsDataURL(f);});
  urlField.value=(await api('upload-document',{method:'POST',authenticated:true,body:{base64,name:f.name}})).url;
  const nameField=$('field-attachmentName');if(nameField&&!nameField.value)nameField.value=f.name.replace(/\.pdf$/i,'').slice(0,100);
  file.value='';$('admin-status').textContent='PDF uploaded. Click Save or Publish to attach it to this update.';
 });
 box.append(fileWrap,button,clear,node('p',state.uploadsEnabled?'PDF only, up to 3 MB. Visitors will see a button that opens it.':'PDF uploads are not active yet. Paste a Google Drive share link above instead.','text-sm text-slate-600'));return box;
}
function editor(item){
 state.id=item?.id||null;state.version=item?.version||0;const kind=$('content-kind').value;$('editor-title').textContent=item?'Edit item':'New item';$('editor-fields').replaceChildren();
 for(const [key,label] of Object.entries(fields[kind])){if(key==='alt')continue;if(key==='image'){const p=photo('Photo','item-photo',['cabinet','alumni','featured','credits'].includes(kind)?640:undefined);$('editor-fields').append(p);$('item-photo-url').value=item?.data.image||'';$('item-photo-alt').value=item?.data.alt||'';p.refresh();}else if(key==='photos'){
 // Events gallery: one stored comma-separated URL string, edited via a
 // multi-file uploader plus a paste-URLs textarea with live thumbnails.
 const wrap=node('div',null,'photo-field space-y-2');
 const ta=node('textarea');ta.id='field-'+key;ta.name='field-'+key;ta.rows=3;ta.maxLength=4000;ta.placeholder='Upload event photos below, or paste image URLs separated by commas';ta.value=item?.data[key]||'';
 const lbl=node('label',label,'field-label');lbl.append(ta);
 const fileWrap=node('label','Choose event photos (you can select many at once)','field-label'),file=node('input');file.type='file';file.accept='image/jpeg,image/png,image/webp';file.multiple=true;fileWrap.append(file);
 const button=node('button','Upload selected photos','secondary-button');button.type='button';
 for(const control of [file,button]){control.dataset.unavailable=String(!state.uploadsEnabled);control.disabled=!state.uploadsEnabled;}
 button.onclick=()=>task(async()=>{
  if(!file.files.length)throw new Error('Choose event photos first.');
  if(file.files.length>20)throw new Error('Upload up to 20 photos at a time.');
  const urls=[];for(const f of file.files)urls.push(await resizeAndUpload(f));
  const existing=ta.value.split(',').map(s=>s.trim()).filter(Boolean);
  ta.value=[...existing,...urls].join(',');
  refresh();file.value='';
  $('admin-status').textContent=urls.length+' event photo(s) uploaded. Click Publish to make them visible.';
 });
 const preview=node('div');preview.className='flex flex-wrap gap-2';preview.hidden=true;
 const refresh=()=>{const urls=ta.value.split(',').map(s=>s.trim()).filter(Boolean);preview.replaceChildren(...urls.map(u=>{const img=node('img');img.alt='Event photo preview';img.className='photo-preview';const v=safeImage(u);if(v)img.src=v;return img;}));preview.hidden=!urls.length;};
 ta.addEventListener('input',refresh);
 const hint=node('p',state.uploadsEnabled?'These photos appear as a gallery with this event (up to 20). Large photos are resized before upload.':'PC uploads are not active yet. Paste hosted photo URLs separated by commas.','text-sm text-slate-600');
 wrap.append(lbl,fileWrap,button,preview,hint);refresh();
 $('editor-fields').append(wrap);
}else{const wrap=input(label,'field-'+key,['description','body','bio','message','team','quote'].includes(key));wrap.lastChild.value=item?.data[key]||'';if(key==='date'||key==='applyDeadline')wrap.lastChild.type='date';
// status: the admin decides whether the event belongs under "Upcoming" or
// "Past Highlights" on the website. Defaults to whatever the event's date
// implies so editing an old event does not silently move it between tabs.
if(key==='status'){const select=node('select');select.id='field-status';const options=[['upcoming','Upcoming — event is yet to happen (shows under Upcoming)'],['past','Past highlight — event already happened (shows under Past Highlights)']];for(const [value,label]of options){const option=node('option',label);option.value=value;select.append(option);}const today=new Date().toISOString().slice(0,10);const derived=!item?'upcoming':(item.data.date&&/^\d{4}-\d{2}-\d{2}$/.test(item.data.date)&&new Date(item.data.date)>=new Date(today)?'upcoming':'past');select.value=['upcoming','past'].includes(item?.data.status)?item.data.status:derived;wrap.replaceChild(select,wrap.lastChild);}
if((key==='category'&&kind==='events')||(key==='gender'&&kind==='cabinet')){const select=node('select');select.id='field-'+key;for(const [value,label]of Object.entries(key==='category'?eventCategories:cabinetGenders)){const option=node('option',label);option.value=value;select.append(option);}select.value=item?.data[key]||(key==='category'?'other':'');wrap.replaceChild(select,wrap.lastChild);}
if(key==='session'){wrap.lastChild.placeholder='2026-2027';wrap.lastChild.pattern='20[0-9]{2}-20[0-9]{2}';wrap.lastChild.value=item?.data[key]||($('current-session')?.value||'2026-2027');}if(key==='group'){const select=node('select');select.id='field-group';const options=kind==='featured'?Object.entries(featuredGroups):Object.entries({core:'Main Body (President, VP, etc.)',exec:'Heads',general:'General Members'});for(const [value,label]of options){const option=node('option',label);option.value=value;select.append(option);}select.value=item?.data[key]||options[0][0];wrap.replaceChild(select,wrap.lastChild);}if(key==='placement'){const select=node('select');select.id='field-placement';const options=[['both','Both — Homepage + Cabinet page'],['homepage','Homepage only'],['cabinet','Cabinet page only']];for(const [value,label]of options){const option=node('option',label);option.value=value;select.append(option);}select.value=item?.data[key]||'both';wrap.replaceChild(select,wrap.lastChild);}if(key==='displayOrder')wrap.lastChild.type='number';if(key==='rating'){const select=node('select');select.id='field-rating';for(const [value,label]of [['','No rating'],['5','5 out of 5'],['4','4 out of 5'],['3','3 out of 5'],['2','2 out of 5'],['1','1 out of 5']]){const option=node('option',label);option.value=value;select.append(option);}select.value=item?.data.rating||'';wrap.replaceChild(select,wrap.lastChild);}if(key==='link'){wrap.lastChild.type='url';wrap.lastChild.maxLength=500;wrap.lastChild.placeholder=kind==='events'?'https://forms.gle/... — registration or apply page (leave empty if not needed)':'https://github.com/... — optional, https only';}if(key==='row'){wrap.lastChild.type='number';wrap.lastChild.min='1';wrap.lastChild.max='20';wrap.lastChild.step='1';wrap.lastChild.value=item?.data[key]||'1';wrap.lastChild.placeholder='1';}wrap.lastChild.required=['title','date','session','group'].includes(key);$('editor-fields').append(wrap);if(key==='attachment'){wrap.lastChild.type='url';wrap.lastChild.placeholder='https://... (filled automatically when you upload a PDF)';$('editor-fields').append(docUploader(wrap.lastChild));}}}
 $('content-status').value=item?.status||'draft';
 // Show delete buttons only when editing an existing item. Editors see "Archive" (soft
 // delete), admins also see "Delete forever" (permanent). Both ask for confirmation.
 const deleteBar=$('delete-bar');if(deleteBar)deleteBar.replaceChildren();
 if(item&&deleteBar){
  const archive=node('button',null,'secondary-button');archive.type='button';archive.dataset.adminOnly='';archive.innerHTML='<i class="fas fa-box-archive"></i> Archive (hide from website)';
  archive.onclick=()=>confirmAction('Archive this item? It will be hidden from the public website but kept in the database for recovery.',()=>deleteItem(false));
  const permanent=node('button',null,'danger-button');permanent.type='button';permanent.dataset.adminOnly='';permanent.innerHTML='<i class="fas fa-trash"></i> Delete forever';
  permanent.onclick=()=>confirmAction('Delete this item PERMANENTLY? This cannot be undone.',()=>deleteItem(true));
  deleteBar.append(archive,permanent);
  // Editor role cannot permanently delete: only archive.
  document.querySelectorAll('[data-admin-only]').forEach(e=>e.hidden=state.role!=='admin');
 }
}
function confirmAction(message,onConfirm){if(window.confirm(message))task(onConfirm);}
async function deleteItem(permanent){
 if(!state.id)throw new Error('Open an item before deleting it.');
 const result=await api('delete',{method:'POST',authenticated:true,body:{id:state.id,version:state.version,permanent}});
 $('admin-status').textContent=permanent?'Item deleted permanently.':('Item archived. Version '+result.version+'.');
 state.id=null;state.version=0;editor();
 try{await loadContent();}catch{}
}
// Re-number an ordered list 1..n after moving one item, saving only the rows whose number changed.
// Each save carries the item's current version, so a concurrent edit by someone else is reported, not overwritten.
async function moveItem(items,index,dir){
 const j=index+dir;if(j<0||j>=items.length)return;
 const list=items.slice();[list[index],list[j]]=[list[j],list[index]];
 for(let n=0;n<list.length;n++){const it=list[n];if(String(it.data.displayOrder)===String(n+1))continue;
  const data={...it.data,displayOrder:String(n+1)};
  await api('content',{method:'POST',authenticated:true,body:{id:it.id,version:it.version,content:{kind:it.kind,status:it.status,data}}});}
}
async function loadContent(append=false){const result=await api('list',{kind:$('content-kind').value,cursor:append?state.contentCursor:null,authenticated:true});if(!append)$('content-list').replaceChildren();
 // Cabinet group filter + search: if cabinet is selected, filter items by
 // group AND by search text (name contains search, case-insensitive).
 const filterVal=$('cabinet-filter')?.value||'all';
 const searchVal=($('cabinet-search')?.value||'').toLowerCase().trim();
 const kind=$('content-kind').value;
 let items=result.items;
 if(kind==='cabinet'){
  if(filterVal!=='all') items=items.filter(i=>i.data.group===filterVal);
  if(searchVal) items=items.filter(i=>(i.data.title||'').toLowerCase().includes(searchVal)||(i.data.role||'').toLowerCase().includes(searchVal));
 }
 if(orderedKinds.includes(kind))items=items.slice().sort((a,c)=>(Number(a.data.displayOrder)||0)-(Number(c.data.displayOrder)||0));
 state.items=items;
 for(const item of items){const row=node('div',null,'flex items-stretch gap-2');const b=node('button',null,'content-list-item flex-1');b.type='button';const title=node('strong',item.data.title,'font-semibold text-slate-900');const statusBadge=node('span',item.status,'status-badge '+item.status);
  if(fields[kind]?.image!==undefined){const src=safeImage(item.data.image),th=src?node('img',null,'content-thumb'):node('span',null,'content-thumb');if(src){th.src=src;th.alt='';th.loading='lazy';th.onerror=()=>{th.replaceWith(Object.assign(node('span',null,'content-thumb'),{innerHTML:'<i class="fas fa-image"></i>'}));};}else th.innerHTML='<i class="fas fa-image"></i>';b.classList.add('has-thumb');b.append(th);}
  b.append(title,statusBadge);b.onclick=()=>{document.querySelectorAll('.content-list-item').forEach(el=>el.classList.remove('active'));b.classList.add('active');editor(item);$('content-form').scrollIntoView({behavior:'smooth',block:'start'});};row.append(b);
  if(orderedKinds.includes(kind)){const at=items.indexOf(item);for(const [dir,icon,label]of [[-1,'fa-arrow-up','Move up'],[1,'fa-arrow-down','Move down']]){const m=node('button',null,'secondary-button');m.type='button';m.setAttribute('aria-label',label+': '+item.data.title);m.innerHTML='<i class="fas '+icon+'"></i>';const off=at+dir<0||at+dir>=items.length;m.disabled=off;m.dataset.unavailable=String(off);m.onclick=()=>task(async()=>{await moveItem(items,at,dir);await loadContent();$('admin-status').textContent='Order saved.';});row.append(m);}}
  $('content-list').append(row);}
 if(!$('content-list').children.length){
  let msg='No items yet. Create the first one.';
  if(kind==='cabinet'&&filterVal!=='all'&&!searchVal) msg='No members in this group. Try a different filter or create a new one.';
  else if(kind==='cabinet'&&searchVal) msg='No members found matching "'+searchVal+'". Try a different search.';
  $('content-list').append(node('p',msg,'empty-state'));
 }
 state.contentCursor=result.nextCursor;$('content-more').hidden=!result.nextCursor;
}
async function loadPhotos(){const result=await api('settings-read',{authenticated:true});state.settingsVersion=result.version;$('current-session').value=result.data?.currentSession||'2026-2027';
 // HOD photo -> HOD section container (next to HOD text fields)
 const hodWrap=$('hod-photo-field');if(hodWrap){hodWrap.replaceChildren();const p=photo('HOD portrait','site-hod');hodWrap.append(p);$('site-hod-url').value=result.data?.photos?.hod?.url||'';$('site-hod-alt').value=result.data?.photos?.hod?.alt||'';p.refresh();}
 // Convener photo -> Convener section container (next to Convener text fields)
 const convWrap=$('convenier-photo-field');if(convWrap){convWrap.replaceChildren();const p=photo('Convener portrait','site-convenier');convWrap.append(p);$('site-convenier-url').value=result.data?.photos?.convenier?.url||'';$('site-convenier-alt').value=result.data?.photos?.convenier?.alt||'';p.refresh();}
 // General website photos (hero, campus, lab, society) -> general grid
 const genWrap=$('general-photos');if(genWrap){genWrap.replaceChildren();for(const [key,label]of Object.entries(settingFields)){if(key==='hod'||key==='convenier')continue;const p=photo(label,'site-'+key);genWrap.append(p);$('site-'+key+'-url').value=result.data?.photos?.[key]?.url||'';$('site-'+key+'-alt').value=result.data?.photos?.[key]?.alt||'';p.refresh();}}
 // Text fields (HOD + Convener) — each rendered into its matching container.
 const textContainers={hodName:'hod-text-fields',hodTitle:'hod-text-fields',hodMessage:'hod-text-fields',hodBio:'hod-text-fields',hodLink:'hod-text-fields',convenierName:'convenier-text-fields',convenierTitle:'convenier-text-fields',convenierMessage:'convenier-text-fields',convenierBio:'convenier-text-fields',convenierLink:'convenier-text-fields',aboutIntro:'about-text-fields',aboutVision:'about-text-fields',aboutMission:'about-text-fields',aboutNtu:'about-text-fields',aboutDai:'about-text-fields',aboutSociety:'about-text-fields'};
 for(const containerId of [...new Set(Object.values(textContainers))]){$(containerId)?.replaceChildren?.();}
 for(const [key,label]of Object.entries(settingTextFields)){
  const containerId=textContainers[key];const wrap=$(containerId);if(!wrap)continue;
  const isMessage=key==='hodMessage'||key==='convenierMessage';
  const isBio=key==='hodBio'||key==='convenierBio';
  const isLink=key==='hodLink'||key==='convenierLink';
  const isAbout=key.startsWith('about');
  const multiline=isMessage||isBio||isAbout;
  const fieldWrap=input(label,'text-'+key,multiline);
  const ta=fieldWrap.lastChild;ta.value=result.data?.texts?.[key]||'';
  if(isMessage){ta.rows=4;ta.maxLength=4000;ta.placeholder='Welcome message shown beside the portrait on the homepage.';}
  if(isBio){ta.rows=5;ta.maxLength=4000;ta.placeholder='Full biography shown when the visitor clicks the photo on the homepage.';}
  if(isAbout){ta.rows=3;ta.maxLength=2000;ta.placeholder='Leave empty to keep the default text on the About page.';}
  if(isLink){ta.type='url';ta.maxLength=500;ta.placeholder='https://ntu.edu.pk/faculty/...';}
  wrap.append(fieldWrap);
 }}
async function loadUsers(append=false){const result=await api('users',{cursor:append?state.usersCursor:null,authenticated:true});if(!append)$('users-list').replaceChildren();
 for(const u of result.items){const card=node('article',null,'user-card');
  const emailRow=node('div',null,'user-email');emailRow.append(node('span',null,'fas fa-circle-user text-brand-500'),node('span',u.email||u.uid));
  const meta=node('div',null,'user-meta');
  const verified=u.emailVerified?'<i class="fas fa-check-circle text-emerald-500"></i> verified':'<i class="fas fa-exclamation-circle text-amber-500"></i> not verified';
  const status=u.disabled?'disabled':'enabled';
  meta.innerHTML='<span>'+verified+'</span><span>·</span><span>'+status+'</span>';
  const roleBadge=node('span',u.role,'user-role '+u.role);
  const controls=node('div',null,'role-controls');
  for(const role of ['member','editor','admin']){const b=node('button',null,'role-btn'+(u.role===role?' active':''));b.type='button';
   const label=role==='member'?'Member':role==='editor'?'Editor':'Admin';
   b.innerHTML='<i class="fas '+(role==='admin'?'fa-crown':role==='editor'?'fa-pen':'fa-user')+'"></i> '+label;
   b.disabled=u.role===role;
   b.onclick=()=>confirmAction('Change '+(u.email||u.uid)+' to '+label+'? The user must sign out and back in to see the change.',async()=>{await api('assign-role',{method:'POST',authenticated:true,body:{uid:u.uid,role}});$('admin-status').textContent='Role updated. Ask '+(u.email||u.uid)+' to sign out and sign in again.';await loadUsers();});
   controls.append(b);}
  card.append(emailRow,meta,roleBadge,controls);$('users-list').append(card);}
 if(!$('users-list').children.length)$('users-list').append(node('p','No users yet. Users will appear here after they sign up on the account page.','empty-state'));
 state.usersCursor=result.nextPageToken;$('users-more').hidden=!result.nextPageToken;}
async function inbox(append=false){const result=await api('inbox',{cursor:append?state.inboxCursor:null,authenticated:true});if(!append)$('inbox-list').replaceChildren();
 for(const item of result.items.filter(i=>['contact','suggestion'].includes(i.kind))){const card=node('article',null,'inbox-card');
  const kindBadge=node('span',item.kind,'inbox-kind');kindBadge.innerHTML='<i class="fas '+(item.kind==='contact'?'fa-envelope':item.kind==='suggestion'?'fa-lightbulb':item.kind==='alumni'?'fa-user-graduate':'fa-inbox')+'"></i> '+item.kind;
  card.append(kindBadge);
  const statusBadge=node('span',item.status,'user-role '+(item.status==='pending'?'member':item.status==='approved'?'editor':item.status==='rejected'?'admin':'member'));
  card.append(statusBadge);
  for(const[key,value]of Object.entries(item.data)){const row=node('div',null,'inbox-row');row.innerHTML='<span class="label">'+key+':</span> '+String(value).replace(/</g,'&lt;').replace(/>/g,'&gt;');card.append(row);}
  if(item.status==='pending'){const controls=node('div',null,'role-controls');for(const status of ['alumni','feedback'].includes(item.kind)?['approved','rejected']:['reviewed','rejected']){const b=node('button',null,'role-btn');b.innerHTML='<i class="fas '+(status==='approved'?'fa-check':status==='rejected'?'fa-xmark':'fa-check-double')+'"></i> '+status;b.onclick=()=>task(async()=>{await api('moderate',{method:'POST',authenticated:true,body:{id:item.id,version:item.version,status}});await inbox();$('admin-status').textContent='Review saved.';});controls.append(b);}card.append(controls);}
  $('inbox-list').append(card);}
 if(!$('inbox-list').children.length)$('inbox-list').append(node('p','No messages yet. Contact messages and suggestions appear here. Feedback and alumni applications have their own tabs.','empty-state'));
 state.inboxCursor=result.nextCursor;$('inbox-more').hidden=!result.nextCursor;}
// Plain names in the picker; the stored kind names stay the same.
const kindLabels={events:'Events',notices:'Updates (with documents)',posts:'Blog posts',cabinet:'Cabinet members',gallery:'Gallery photos',alumni:'Alumni profiles',featured:'Department leadership',projects:'Projects (Others)',credits:'Credits (Others)',feedback:'Approved feedback'};
for(const kind of kinds){const o=node('option',kindLabels[kind]||kind);o.value=kind;$('content-kind').append(o);}
$('content-kind').onchange=()=>task(async()=>{
 // Show cabinet filter + search only when cabinet is selected
 const isCabinet=$('content-kind').value==='cabinet';
 const fl=$('cabinet-filter-label');if(fl)fl.style.display=isCabinet?'':'none';
 const sl=$('cabinet-search-label');if(sl)sl.style.display=isCabinet?'':'none';
 // Clear search when switching content types
 if(!isCabinet){const si=$('cabinet-search');if(si)si.value='';}
 editor();await loadContent();$('admin-status').textContent='Content loaded.';
});
// Cabinet filter change — reload content list
$('cabinet-filter')?.addEventListener('change',()=>task(async()=>{await loadContent();$('admin-status').textContent='Filter applied.';}));
// Cabinet search — reload on each keystroke (debounced)
let searchTimer=null;
$('cabinet-search')?.addEventListener('input',()=>{
 clearTimeout(searchTimer);
 searchTimer=setTimeout(()=>task(async()=>{await loadContent();$('admin-status').textContent='Search applied.';}),300);
});
$('new-item').onclick=()=>{editor();$('content-form').scrollIntoView({behavior:'smooth'});};
$('content-more').onclick=()=>task(()=>loadContent(true));
$('content-form').onsubmit=e=>{e.preventDefault();if(e.submitter?.dataset.publish==='true')$('content-status').value='published';task(async()=>{const data={};for(const key of Object.keys(fields[$('content-kind').value]))data[key]=$(key==='image'?'item-photo-url':key==='alt'?'item-photo-alt':'field-'+key).value;if(data.image&&!data.alt)data.alt=data.title;const result=await api('content',{method:'POST',authenticated:true,body:{id:state.id,version:state.version,content:{kind:$('content-kind').value,status:$('content-status').value,data}}});state.id=result.id;state.version=result.version;$('editor-title').textContent='Edit item';const visibility=$('content-status').value;const confirmation=visibility==='published'?'Published and saved to the database. Refresh the website after 30 seconds.':visibility==='draft'?'Draft saved to the database. Click Publish to show it on the website.':'Archived and saved to the database. It will no longer appear publicly.';try{await loadContent();$('admin-status').textContent=confirmation;}catch{$('admin-status').textContent=confirmation+' The item list could not refresh; reopen this page.';}});};
$('photos-form').onsubmit=e=>{e.preventDefault();task(async()=>{const photos={};for(const key of Object.keys(settingFields))photos[key]={url:$('site-'+key+'-url').value,alt:$('site-'+key+'-alt').value||($('site-'+key+'-url').value?settingFields[key]:'')};
 const texts={};for(const key of Object.keys(settingTextFields))texts[key]=$('text-'+key).value;
 const result=await api('settings',{method:'POST',authenticated:true,body:{version:state.settingsVersion,data:{photos,currentSession:$('current-session').value,texts}}});state.settingsVersion=result.version;$('admin-status').textContent='Website photos, logos, About text and HOD/Convener text saved. Changes appear within 30 seconds.';});};
$('new-session-btn').onclick=()=>{const m=/^(20\d{2})-(20\d{2})$/.exec($('current-session').value.trim());if(!m){$('admin-status').textContent='Enter the current session like 2026-2027 first.';return;}const next=m[2]+'-'+(Number(m[2])+1);confirmAction('Start session '+next+'? The website will show an empty cabinet for '+next+' until you add members. Session '+m[0]+' stays saved and visitors can still view it from the session menu on the Cabinet page.',()=>{$('current-session').value=next;$('photos-form').requestSubmit();});};
$('inbox-refresh').onclick=()=>task(()=>inbox());$('inbox-more').onclick=()=>task(()=>inbox(true));
// Alumni Review panel
let alumniReviewCursor=null,alumniReviewStatus='pending',alumniReviewItems=[];
async function loadAlumniReview(append=false){
 const result=await api('inbox',{cursor:append?alumniReviewCursor:null,authenticated:true});
 if(!append)alumniReviewItems=[];
 alumniReviewItems=alumniReviewItems.concat(result.items.filter(i=>i.kind==='alumni'));
 alumniReviewCursor=result.nextCursor;
 $('alumni-review-more').hidden=!result.nextCursor;
 // Update counts
 const pending=alumniReviewItems.filter(i=>i.status==='pending').length;
 const approved=alumniReviewItems.filter(i=>i.status==='approved').length;
 const rejected=alumniReviewItems.filter(i=>i.status==='rejected').length;
 const pc=$('alumni-count-pending');if(pc)pc.textContent=pending;
 const ac=$('alumni-count-approved');if(ac)ac.textContent=approved;
 const rc=$('alumni-count-rejected');if(rc)rc.textContent=rejected;
 // Render current status tab
 const list=$('alumni-review-list');if(!list)return;
 const filtered=alumniReviewItems.filter(i=>i.status===alumniReviewStatus);
 if(!filtered.length){list.innerHTML='<p class="empty-state">No '+alumniReviewStatus+' alumni submissions.</p>';return;}
 list.innerHTML=filtered.map(item=>{
  const d=item.data||{};
  const statusColor=item.status==='pending'?'member':item.status==='approved'?'editor':'admin';
  return `<div class="inbox-card">
   <span class="inbox-kind"><i class="fas fa-user-graduate"></i> Alumni Application</span>
   <span class="user-role ${statusColor}">${item.status}</span>
   <div class="inbox-row"><span class="label">Name:</span> ${esc(d.name||'')}</div>
   <div class="inbox-row"><span class="label">Batch:</span> ${esc(d.batch||'')}</div>
   <div class="inbox-row"><span class="label">Role:</span> ${esc(d.role||'')}</div>
   ${d.linkedin?`<div class="inbox-row"><span class="label">LinkedIn:</span> <a href="${esc(d.linkedin)}" target="_blank" rel="noopener noreferrer" class="text-brand-700 hover:underline">${esc(d.linkedin)}</a></div>`:''}
   ${item.status==='pending'?`<div class="role-controls">
    <button class="role-btn" onclick="document.dispatchEvent(new CustomEvent('alumni-moderate',{detail:{id:'${item.id}',version:${item.version},status:'approved'}}))"><i class="fas fa-check"></i> Approve</button>
    <button class="role-btn" style="color:#dc2626;" onclick="document.dispatchEvent(new CustomEvent('alumni-moderate',{detail:{id:'${item.id}',version:${item.version},status:'rejected'}}))"><i class="fas fa-xmark"></i> Reject</button>
   </div>`:''}
   ${item.status==='rejected'?`<div class="role-controls"><span class="text-xs text-red-600"><i class="fas fa-envelope"></i> Rejection notification email sent to applicant</span></div>`:''}
  </div>`;
 }).join('');
}
// Alumni sub-tab switching
document.querySelectorAll('[data-alumni-status]').forEach(btn=>{
 btn.onclick=()=>{
  alumniReviewStatus=btn.dataset.alumniStatus;
  document.querySelectorAll('[data-alumni-status]').forEach(b=>{
   b.style.background='';b.style.color='';b.style.border='';
  });
  btn.style.background='#8a2a2e';
  btn.style.color='white';btn.style.border='none';
  loadAlumniReview();
 };
});
// Alumni moderate (approve/reject)
document.addEventListener('alumni-moderate',e=>task(async()=>{
 await api('moderate',{method:'POST',authenticated:true,body:{id:e.detail.id,version:e.detail.version,status:e.detail.status}});
 $('admin-status').textContent=e.detail.status==='approved'?'Alumni application approved. Profile is now public.':'Alumni application rejected. Notification email sent to applicant.';
 await loadAlumniReview();
}));
$('alumni-refresh')?.addEventListener('click',()=>task(()=>loadAlumniReview()));
$('alumni-review-more')?.addEventListener('click',()=>task(()=>loadAlumniReview(true)));

// ===== Feedback moderation (admin only) =====
// Pending and rejected items come from the private submissions inbox; approved items are the public
// content rows of kind "feedback", which is where Home visibility and order live.
let fbStatus='pending',fbSubs=[],fbLive=[];
async function pageAll(fetchPage){const out=[];let cursor=null,pages=0;do{const r=await fetchPage(cursor);out.push(...r.items);cursor=r.nextCursor;pages++;}while(cursor&&pages<10);return out;}
// Red counters on the Feedback and Alumni tabs show how many items are waiting for a decision.
async function refreshBadges(){
 if(state.role!=='admin')return;
 try{
  const r=await api('inbox',{authenticated:true}),count=k=>r.items.filter(i=>i.kind===k&&i.status==='pending').length;
  for(const [panel,n]of [['feedback-panel',count('feedback')],['alumni-panel',count('alumni')],['inbox-panel',r.items.filter(i=>['contact','suggestion'].includes(i.kind)&&i.status==='pending').length]]){
   const btn=document.querySelector('.admin-tabs button[data-panel="'+panel+'"]');if(!btn)continue;
   let b=btn.querySelector('.tab-badge');if(!n){b?.remove();continue;}
   if(!b){b=node('span',null,'tab-badge');btn.append(b);}b.textContent=String(n);b.setAttribute('aria-label',n+' waiting');
  }
 }catch{/* badges are a convenience; never block the panel */}
}
async function loadFeedbackPanel(){
 fbSubs=(await pageAll(cursor=>api('inbox',{cursor,authenticated:true}))).filter(i=>i.kind==='feedback');
 fbLive=(await pageAll(cursor=>api('list',{kind:'feedback',cursor,authenticated:true}))).sort((a,c)=>(Number(a.data.displayOrder)||0)-(Number(c.data.displayOrder)||0));
 renderFeedbackPanel();refreshBadges();
}
function fbButton(label,icon,onClick,{danger=false,disabled=false,adminOnly=false}={}){
 const b=node('button',null,danger?'danger-button':'role-btn');b.type='button';b.innerHTML='<i class="fas '+icon+'"></i> ';b.append(label);
 b.disabled=disabled;b.dataset.unavailable=String(disabled);if(adminOnly)b.hidden=state.role!=='admin';b.onclick=onClick;return b;
}
function fbCard(d,badge){
 const card=node('article',null,'inbox-card');
 card.append(node('span',badge,'inbox-kind'));
 const rows=[['Name',d.name??d.title],['Role',d.role],['Rating',d.rating?d.rating+' / 5':''],['Feedback',d.message]];
 for(const [k,v]of rows){if(!v)continue;const row=node('div',null,'inbox-row');row.append(node('span',k+':','label'),' ',document.createTextNode(String(v)));card.append(row);}
 return card;
}
function renderFeedbackPanel(){
 const pending=fbSubs.filter(i=>i.status==='pending'),rejected=fbSubs.filter(i=>i.status==='rejected');
 $('fb-count-pending').textContent=pending.length;$('fb-count-approved').textContent=fbLive.length;$('fb-count-rejected').textContent=rejected.length;
 document.querySelectorAll('[data-fb-status]').forEach(b=>b.classList.toggle('active',b.dataset.fbStatus===fbStatus));
 const list=$('feedback-list');list.replaceChildren();
 const decide=(item,status)=>task(async()=>{await api('moderate',{method:'POST',authenticated:true,body:{id:item.id,version:item.version,status}});await loadFeedbackPanel();$('admin-status').textContent=status==='approved'?'Feedback approved. It is added to the end of the Home list; move it with the arrows.':'Feedback rejected. It stays hidden.';});
 const drop=item=>confirmAction('Delete this feedback permanently? This cannot be undone.',async()=>{await api('submission-delete',{method:'POST',authenticated:true,body:{id:item.id,version:item.version}});await loadFeedbackPanel();$('admin-status').textContent='Feedback deleted.';});
 if(fbStatus==='approved'){
  fbLive.forEach((it,at)=>{
   const card=fbCard(it.data,it.status==='published'?'Showing on Home':'Hidden from Home');const bar=node('div',null,'role-controls');
   bar.append(
    fbButton('Up','fa-arrow-up',()=>task(async()=>{await moveItem(fbLive,at,-1);await loadFeedbackPanel();$('admin-status').textContent='Order saved.';}),{disabled:at===0}),
    fbButton('Down','fa-arrow-down',()=>task(async()=>{await moveItem(fbLive,at,1);await loadFeedbackPanel();$('admin-status').textContent='Order saved.';}),{disabled:at===fbLive.length-1}),
    fbButton(it.status==='published'?'Hide from Home':'Show on Home',it.status==='published'?'fa-eye-slash':'fa-eye',()=>task(async()=>{await api('content',{method:'POST',authenticated:true,body:{id:it.id,version:it.version,content:{kind:'feedback',status:it.status==='published'?'draft':'published',data:it.data}}});await loadFeedbackPanel();$('admin-status').textContent='Saved.';})),
    fbButton('Delete','fa-trash',()=>confirmAction('Delete this feedback permanently? This cannot be undone.',async()=>{await api('delete',{method:'POST',authenticated:true,body:{id:it.id,version:it.version,permanent:true}});await loadFeedbackPanel();$('admin-status').textContent='Feedback deleted.';}),{danger:true,adminOnly:true}));
   card.append(bar);list.append(card);});
 }else{
  const items=fbStatus==='pending'?pending:rejected;
  for(const it of items){
   const card=fbCard(it.data,fbStatus==='pending'?'Waiting for review':'Rejected, not public');const bar=node('div',null,'role-controls');
   if(fbStatus==='pending')bar.append(fbButton('Approve','fa-check',()=>decide(it,'approved')),fbButton('Reject','fa-xmark',()=>decide(it,'rejected')));
   else bar.append(fbButton('Approve instead','fa-check',()=>decide(it,'approved')));
   bar.append(fbButton('Delete','fa-trash',()=>drop(it),{danger:true}));card.append(bar);list.append(card);}
 }
 if(!list.children.length)list.append(node('p',{pending:'No feedback is waiting for review.',approved:'No approved feedback yet. Approve a pending item to show it on the Home page.',rejected:'No rejected feedback.'}[fbStatus],'empty-state'));
}
document.querySelectorAll('[data-fb-status]').forEach(b=>b.onclick=()=>{fbStatus=b.dataset.fbStatus;renderFeedbackPanel();});
$('feedback-refresh')?.addEventListener('click',()=>task(loadFeedbackPanel));

// ===== Leadership (featured people) =====
// One card per person, in display order. The + button adds another slot, so the list never has a fixed size.
// Order, tab, photo and visibility are all edited here; nothing about these people is hardcoded in the site.
let leadKey=0,leadItems=[];
function leadCard(item,at,total){
 const k='lead-'+(++leadKey),card=node('article',null,'editor-card');card.dataset.slot=k;
 const head=node('div',null,'flex items-center justify-between gap-3');head.append(node('strong',item?item.data.title||'Untitled':'New person','font-semibold'),node('span',item?(item.status==='published'?'shown':item.status==='draft'?'hidden':'archived'):'not saved yet','status-badge '+(item?.status||'draft')));
 const name=input('Full name',k+'-name'),role=input('Position / title',k+'-role'),group=node('label','Tab','field-label'),sel=node('select');sel.id=k+'-group';
 for(const [v,l]of Object.entries(featuredGroups)){const o=node('option',l);o.value=v;sel.append(o);}group.append(sel);
 const vis=node('label','Visibility','field-label'),vsel=node('select');vsel.id=k+'-status';for(const [v,l]of [['published','Shown on the website'],['draft','Hidden (draft)']]){const o=node('option',l);o.value=v;vsel.append(o);}vis.append(vsel);
 const ph=photo('Photo',k+'-photo',640);
 const quote=input('Featured quote (optional): shows a message block on the Home page',k+'-quote',true),bio=input('Biography (optional): shown when the card is clicked',k+'-bio',true),link=input('Faculty page link (optional, https://...)',k+'-link');
 card.append(head,name,role,group,vis,ph,quote,bio,link);$('lead-list').append(card);
 quote.lastChild.rows=3;quote.lastChild.maxLength=1500;bio.lastChild.rows=4;bio.lastChild.maxLength=4000;link.lastChild.type='url';link.lastChild.maxLength=500;link.lastChild.placeholder='https://';
 quote.lastChild.value=item?.data.message||'';bio.lastChild.value=item?.data.bio||'';link.lastChild.value=item?.data.link||'';
 const where=node('p',null,'text-sm text-slate-500');const showWhere=()=>{where.textContent=quote.lastChild.value.trim()?'Shows on Home as a message block with their quote (above Department Leadership).':'Shows as a card in the Department Leadership grid on Home.';};showWhere();quote.lastChild.addEventListener('input',showWhere);head.after(where);
 name.lastChild.value=item?.data.title||'';name.lastChild.required=true;name.lastChild.maxLength=200;role.lastChild.value=item?.data.role||'';role.lastChild.maxLength=200;
 sel.value=Object.keys(featuredGroups).includes(item?.data.group)?item.data.group:(item?.data.group?'other':'director');vsel.value=item?.status==='draft'?'draft':'published';
 $(k+'-photo-url').value=item?.data.image||'';$(k+'-photo-alt').value=item?.data.alt||'';ph.refresh();
 const bar=node('div',null,'flex flex-wrap gap-2 pt-2');
 const save=node('button','Save','primary-button');save.type='button';
 save.onclick=()=>task(async()=>{
  const title=name.lastChild.value.trim();if(!title)throw new Error('Enter the full name first.');
  const url=$(k+'-photo-url').value,data={title,role:role.lastChild.value.trim(),group:sel.value,message:quote.lastChild.value.trim(),bio:bio.lastChild.value.trim(),link:link.lastChild.value.trim(),displayOrder:String(item?(Number(item.data.displayOrder)||at+1):total+1),image:url,alt:url?($(k+'-photo-alt').value||title):''};
  await api('content',{method:'POST',authenticated:true,body:{id:item?.id||null,version:item?.version||0,content:{kind:'featured',status:vsel.value,data}}});
  await loadLeadership();$('admin-status').textContent='Saved. Changes appear on the website within 30 seconds.';});
 bar.append(save);
 if(item){
  for(const [dir,icon,label]of [[-1,'fa-arrow-up','Move up'],[1,'fa-arrow-down','Move down']]){const m=node('button',null,'secondary-button');m.type='button';m.setAttribute('aria-label',label+': '+item.data.title);m.innerHTML='<i class="fas '+icon+'"></i>';const off=at+dir<0||at+dir>=leadItems.length;m.disabled=off;m.dataset.unavailable=String(off);m.onclick=()=>task(async()=>{await moveItem(leadItems,at,dir);await loadLeadership();$('admin-status').textContent='Order saved.';});bar.append(m);}
  const del=node('button',null,'danger-button');del.type='button';del.hidden=state.role!=='admin';del.innerHTML='<i class="fas fa-trash"></i> Delete';
  del.onclick=()=>confirmAction('Delete '+item.data.title+' permanently? This cannot be undone.',async()=>{await api('delete',{method:'POST',authenticated:true,body:{id:item.id,version:item.version,permanent:true}});await loadLeadership();$('admin-status').textContent='Deleted.';});bar.append(del);
 }else{const drop=node('button','Remove slot','secondary-button');drop.type='button';drop.onclick=()=>{card.remove();};bar.append(drop);}
 card.append(bar);return card;
}
async function loadLeadership(){
 const fetchAll=async()=>(await pageAll(cursor=>api('list',{kind:'featured',cursor,authenticated:true}))).sort((a,c)=>(Number(a.data.displayOrder)||0)-(Number(c.data.displayOrder)||0));
 leadItems=await fetchAll();
 if(!leadItems.length&&state.role==='admin'&&!wasSeeded()){markSeeded();try{await addDefaultLeaders();leadItems=await fetchAll();$('admin-status').textContent='Dr. Muhammad Asif and Dr. Muhammad Naeem were added from your saved HOD and Convener details.';}catch{/* the + button still works */}}
 $('lead-list').replaceChildren();leadItems.forEach((it,at)=>leadCard(it,at,leadItems.length));
}
$('lead-add').onclick=()=>{const c=leadCard(null,leadItems.length,leadItems.length);c.scrollIntoView?.({behavior:'smooth',block:'center'});c.querySelector('input')?.focus();};
// The two people the site already names (HOD and Convener) are added automatically the first time the Leadership
// tab opens with an empty list: names, photos, messages, biographies and links come from the older Photos & Messages
// text, so nothing is retyped. After that they are ordinary cards. A browser flag stops them being re-added if someone
// later deletes them on purpose.
const seededKey='se-leadership-seeded';
const wasSeeded=()=>{try{return window.localStorage.getItem(seededKey)==='1';}catch{return false;}};
const markSeeded=()=>{try{window.localStorage.setItem(seededKey,'1');}catch{/* private mode: fine */}};
async function addDefaultLeaders(){
 const set=await api('settings-read',{authenticated:true}),t=set.data?.texts||{},ph=set.data?.photos||{};
 const https=u=>/^https:\/\//.test(u||'')?u:'';
 const people=[{title:t.hodName||'Dr. Muhammad Asif',role:t.hodTitle||'Head of Department, NTU Faisalabad',group:'hod',photo:ph.hod,message:(t.hodMessage||'').slice(0,1500),bio:t.hodBio||'',link:https(t.hodLink)},{title:t.convenierName||'Dr. Muhammad Naeem',role:t.convenierTitle||'Program Director BSCS and Convener, SE Society',group:'director',photo:ph.convenier,message:(t.convenierMessage||'').slice(0,1500),bio:t.convenierBio||'',link:https(t.convenierLink)}];
 for(const [i,p]of people.entries())await api('content',{method:'POST',authenticated:true,body:{id:null,version:0,content:{kind:'featured',status:'published',data:{title:p.title,role:p.role,group:p.group,message:p.message,bio:p.bio,link:p.link,displayOrder:String(i+1),image:p.photo?.url||'',alt:p.photo?.url?(p.photo.alt||p.title):''}}}});
}


// ===== Dashboard =====
// First screen after sign-in: what is waiting for you, how much is on the website, and one-click shortcuts.
const kindMeta={events:['fa-calendar-days','Events'],notices:['fa-bullhorn','Updates'],posts:['fa-newspaper','Blog posts'],cabinet:['fa-people-group','Cabinet members'],gallery:['fa-images','Gallery photos'],alumni:['fa-user-graduate','Alumni profiles'],featured:['fa-landmark','Department leadership'],projects:['fa-diagram-project','Projects'],credits:['fa-code','Credits'],feedback:['fa-comments','Approved feedback']};
async function showPanel(id){const b=document.querySelector('.admin-tabs button[data-panel="'+id+'"]');if(b&&!b.hidden)await b.onclick();}
// Open the Content tab on one type, optionally with an empty "New item" form ready.
async function openContent(kind,create){await showPanel('content-panel');$('content-kind').value=kind;await $('content-kind').onchange();if(create)$('new-item').onclick();}
function dashButton(label,icon,onClick,primary){const b=node('button',null,primary?'primary-button':'secondary-button');b.type='button';b.innerHTML='<i class="fas '+icon+'"></i> ';b.append(label);b.onclick=onClick;return b;}
async function loadDashboard(){
 const hello=state.role==='admin'?'Welcome back, admin':'Welcome back';$('dash-title').textContent=hello;
 let stats={content:{},pending:{}};
 try{stats=await api('stats',{authenticated:true});}catch{$('dash-intro').textContent='Counts could not be loaded right now. You can still use every section.';}
 const num=v=>v===null||v===undefined?'-':String(v);
 // Needs attention (admins decide on submissions)
 const att=$('dash-attention');att.replaceChildren();att.hidden=state.role!=='admin';
 if(state.role==='admin'){
  const items=[['feedback','Feedback waiting for review','feedback-panel'],['alumni','Alumni applications waiting','alumni-panel'],['contact+suggestion','Messages and suggestions to read','inbox-panel']];
  let any=false;
  for(const [key,text,panel]of items){const n=key.split('+').reduce((sum,k)=>sum+(Number(stats.pending?.[k])||0),0);if(!n)continue;any=true;
   const a=node('button',null,'dash-alert');a.type='button';a.append(node('span',String(n),'num'),node('span',text,'txt'));a.onclick=()=>showPanel(panel);att.append(a);}
  if(!any){const c=node('div',null,'dash-alert calm');c.append(node('span','0','num'),node('span','Nothing is waiting for you. You are all caught up.','txt'));att.append(c);}
 }
 // Content tiles
 const grid=$('dash-grid');grid.replaceChildren();
 for(const kind of kinds){
  const [icon,label]=kindMeta[kind]||['fa-file',kind],c=stats.content?.[kind]||{},card=node('article',null,'dash-card');
  const top=node('div',null,'top'),ico=node('span',null,'ico');ico.innerHTML='<i class="fas '+icon+'"></i>';
  const meta=node('div');meta.append(node('div',num(c.published),'count'),node('div',label,'label'));top.append(ico,meta);
  const hidden=c.total!=null&&c.published!=null?c.total-c.published:0;
  card.append(top,node('div',c.total==null?'':(hidden>0?hidden+' hidden or draft':'All published'),'sub'));
  const acts=node('div',null,'acts');
  const manage=kind==='featured'?'leadership-panel':kind==='feedback'&&state.role==='admin'?'feedback-panel':null;
  if(kind!=='feedback')acts.append(dashButton('Add','fa-plus',()=>kind==='featured'?showPanel('leadership-panel').then(()=>$('lead-add').onclick()):openContent(kind,true),true));
  acts.append(dashButton('Manage','fa-pen',()=>manage?showPanel(manage):openContent(kind,false)));
  card.append(acts);grid.append(card);
 }
 // Shortcuts
 const sc=$('dash-shortcuts');sc.replaceChildren();
 const shortcuts=[['Change Home photos and About text','fa-image','photos-panel',true],['Manage users and roles','fa-users','users-panel',true],['Leadership and message blocks','fa-landmark','leadership-panel',false]];
 for(const [label,icon,panel,adminOnly]of shortcuts){if(adminOnly&&state.role!=='admin')continue;sc.append(dashButton(label,icon,()=>showPanel(panel)));}
 const view=node('a',null,'secondary-button');view.href='/';view.target='_blank';view.rel='noopener';view.innerHTML='<i class="fas fa-globe"></i> Open the live website';sc.append(view);
}

$('users-refresh').onclick=()=>task(()=>loadUsers());$('users-more').onclick=()=>task(()=>loadUsers(true));
// loadUsers already shows the API error message in admin-status via task().
// The 503 from the server now carries a friendly 'Could not load the user
// list...' message instead of a bare 500, so editors see what to do next.
document.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>task(async()=>{document.querySelectorAll('.manage-panel').forEach(p=>p.hidden=p.id!==b.dataset.panel);document.querySelectorAll('.admin-tabs button').forEach(btn=>btn.classList.toggle('active',btn===b));if(b.dataset.panel==='dashboard-panel')await loadDashboard();if(b.dataset.panel==='photos-panel')await loadPhotos();if(b.dataset.panel==='inbox-panel')await inbox();if(b.dataset.panel==='users-panel')await loadUsers();if(b.dataset.panel==='alumni-panel')await loadAlumniReview();if(b.dataset.panel==='feedback-panel')await loadFeedbackPanel();if(b.dataset.panel==='leadership-panel')await loadLeadership();$('admin-status').textContent='Ready.';}));
// Mark the Content tab as active on initial load.
document.querySelector('.admin-tabs button[data-panel="dashboard-panel"]')?.classList.add('active');
await task(async()=>{const user=await api('me',{authenticated:true});if(!['admin','editor'].includes(user.role))throw new Error('Your account has no management role. Ask the society owner to grant access.');state.role=user.role;state.uploadsEnabled=user.uploadsEnabled===true;$('admin-panel').hidden=false;document.querySelectorAll('[data-admin-only]').forEach(e=>e.hidden=user.role!=='admin');editor();await loadContent();refreshBadges();await loadDashboard();$('admin-status').textContent='Signed in as '+user.role+'.';});
