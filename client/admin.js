import './styles.css';
import { api, safeImage } from './api.js';
import { fields,kinds,settingFields,settingTextFields,featuredGroups,eventCategories,cabinetGenders } from '../shared/content-schema.js';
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
function editor(item){
 state.id=item?.id||null;state.version=item?.version||0;const kind=$('content-kind').value;$('editor-title').textContent=item?'Edit item':'New item';$('editor-fields').replaceChildren();
 for(const [key,label] of Object.entries(fields[kind])){if(key==='alt')continue;if(key==='image'){const p=photo('Photo','item-photo',['cabinet','alumni','featured'].includes(kind)?640:undefined);$('editor-fields').append(p);$('item-photo-url').value=item?.data.image||'';$('item-photo-alt').value=item?.data.alt||'';p.refresh();}else if(key==='photos'){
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
}else{const wrap=input(label,'field-'+key,['description','body','bio'].includes(key));wrap.lastChild.value=item?.data[key]||'';if(key==='date'||key==='applyDeadline')wrap.lastChild.type='date';
// status: the admin decides whether the event belongs under "Upcoming" or
// "Past Highlights" on the website. Defaults to whatever the event's date
// implies so editing an old event does not silently move it between tabs.
if(key==='status'){const select=node('select');select.id='field-status';const options=[['upcoming','Upcoming — event is yet to happen (shows under Upcoming)'],['past','Past highlight — event already happened (shows under Past Highlights)']];for(const [value,label]of options){const option=node('option',label);option.value=value;select.append(option);}const today=new Date().toISOString().slice(0,10);const derived=!item?'upcoming':(item.data.date&&/^\d{4}-\d{2}-\d{2}$/.test(item.data.date)&&new Date(item.data.date)>=new Date(today)?'upcoming':'past');select.value=['upcoming','past'].includes(item?.data.status)?item.data.status:derived;wrap.replaceChild(select,wrap.lastChild);}
if((key==='category'&&kind==='events')||(key==='gender'&&kind==='cabinet')){const select=node('select');select.id='field-'+key;for(const [value,label]of Object.entries(key==='category'?eventCategories:cabinetGenders)){const option=node('option',label);option.value=value;select.append(option);}select.value=item?.data[key]||(key==='category'?'other':'');wrap.replaceChild(select,wrap.lastChild);}
if(key==='session'){wrap.lastChild.placeholder='2026-2027';wrap.lastChild.pattern='20[0-9]{2}-20[0-9]{2}';wrap.lastChild.value=item?.data[key]||($('current-session')?.value||'2026-2027');}if(key==='group'){const select=node('select');select.id='field-group';const options=kind==='featured'?Object.entries(featuredGroups):Object.entries({core:'Main Body (President, VP, etc.)',exec:'Heads',general:'General Members'});for(const [value,label]of options){const option=node('option',label);option.value=value;select.append(option);}select.value=item?.data[key]||options[0][0];wrap.replaceChild(select,wrap.lastChild);}if(key==='placement'){const select=node('select');select.id='field-placement';const options=[['both','Both — Homepage + Cabinet page'],['homepage','Homepage only'],['cabinet','Cabinet page only']];for(const [value,label]of options){const option=node('option',label);option.value=value;select.append(option);}select.value=item?.data[key]||'both';wrap.replaceChild(select,wrap.lastChild);}if(key==='displayOrder')wrap.lastChild.type='number';if(key==='link'){wrap.lastChild.type='url';wrap.lastChild.maxLength=500;wrap.lastChild.placeholder='https://forms.gle/... — registration or apply page (leave empty if not needed)';}if(key==='row'){wrap.lastChild.type='number';wrap.lastChild.min='1';wrap.lastChild.max='20';wrap.lastChild.step='1';wrap.lastChild.value=item?.data[key]||'1';wrap.lastChild.placeholder='1';}wrap.lastChild.required=['title','date','session','group'].includes(key);$('editor-fields').append(wrap);}}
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
 for(const item of items){const b=node('button',null,'content-list-item');b.type='button';const title=node('strong',item.data.title,'font-semibold text-slate-900');const statusBadge=node('span',item.status,'status-badge '+item.status);b.append(title,statusBadge);b.onclick=()=>{document.querySelectorAll('.content-list-item').forEach(el=>el.classList.remove('active'));b.classList.add('active');editor(item);$('content-form').scrollIntoView({behavior:'smooth',block:'start'});};$('content-list').append(b);}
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
 for(const item of result.items){const card=node('article',null,'inbox-card');
  const kindBadge=node('span',item.kind,'inbox-kind');kindBadge.innerHTML='<i class="fas '+(item.kind==='contact'?'fa-envelope':item.kind==='suggestion'?'fa-lightbulb':item.kind==='alumni'?'fa-user-graduate':'fa-inbox')+'"></i> '+item.kind;
  card.append(kindBadge);
  const statusBadge=node('span',item.status,'user-role '+(item.status==='pending'?'member':item.status==='approved'?'editor':item.status==='rejected'?'admin':'member'));
  card.append(statusBadge);
  for(const[key,value]of Object.entries(item.data)){const row=node('div',null,'inbox-row');row.innerHTML='<span class="label">'+key+':</span> '+String(value).replace(/</g,'&lt;').replace(/>/g,'&gt;');card.append(row);}
  if(item.status==='pending'){const controls=node('div',null,'role-controls');for(const status of item.kind==='alumni'?['approved','rejected']:['reviewed','rejected']){const b=node('button',null,'role-btn');b.innerHTML='<i class="fas '+(status==='approved'?'fa-check':status==='rejected'?'fa-xmark':'fa-check-double')+'"></i> '+status;b.onclick=()=>task(async()=>{await api('moderate',{method:'POST',authenticated:true,body:{id:item.id,version:item.version,status}});await inbox();$('admin-status').textContent='Review saved.';});controls.append(b);}card.append(controls);}
  $('inbox-list').append(card);}
 if(!$('inbox-list').children.length)$('inbox-list').append(node('p','No submissions yet. New contact messages, suggestions and alumni applications will appear here.','empty-state'));
 state.inboxCursor=result.nextCursor;$('inbox-more').hidden=!result.nextCursor;}
for(const kind of kinds){const o=node('option',kind);o.value=kind;$('content-kind').append(o);}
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
$('users-refresh').onclick=()=>task(()=>loadUsers());$('users-more').onclick=()=>task(()=>loadUsers(true));
// loadUsers already shows the API error message in admin-status via task().
// The 503 from the server now carries a friendly 'Could not load the user
// list...' message instead of a bare 500, so editors see what to do next.
document.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>task(async()=>{document.querySelectorAll('.manage-panel').forEach(p=>p.hidden=p.id!==b.dataset.panel);document.querySelectorAll('.admin-tabs button').forEach(btn=>btn.classList.toggle('active',btn===b));if(b.dataset.panel==='photos-panel')await loadPhotos();if(b.dataset.panel==='inbox-panel')await inbox();if(b.dataset.panel==='users-panel')await loadUsers();if(b.dataset.panel==='alumni-panel')await loadAlumniReview();$('admin-status').textContent='Ready.';}));
// Mark the Content tab as active on initial load.
document.querySelector('.admin-tabs button[data-panel="content-panel"]')?.classList.add('active');
await task(async()=>{const user=await api('me',{authenticated:true});if(!['admin','editor'].includes(user.role))throw new Error('Your account has no management role. Ask the society owner to grant access.');state.role=user.role;state.uploadsEnabled=user.uploadsEnabled===true;$('admin-panel').hidden=false;document.querySelectorAll('[data-admin-only]').forEach(e=>e.hidden=user.role!=='admin');editor();await loadContent();$('admin-status').textContent='Signed in as '+user.role+'.';});
