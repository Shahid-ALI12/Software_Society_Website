import './styles.css';
import { api,escapeHTML as esc,safeImage,safeLinkedIn,safeLink,safeImageList } from './api.js';
import { sampleContent } from './sample.js';
import { seedContent, showSeedData } from './seed-data.js';
import { itemPath, idOk } from '../shared/seo.js';
import { kinds, featuredGroups, eventCategories, defaultLeadershipTiers } from '../shared/content-schema.js';
const $=id=>document.getElementById(id),state={content:sampleContent,cursors:{},eventFilter:'all',eventCategory:'all',noticeCategory:'all',researchCategory:'all',researchId:'',featuredGroup:'all',othersSub:'projects',live:false,session:'2025-2026',settings:null,seeded:{},blogSeeded:false};
// Never show a broken image icon: swap in a local placeholder instead.
document.addEventListener('error',e=>{const t=e.target;if(!(t instanceof HTMLImageElement)||t.dataset.fallbackDone)return;t.dataset.fallbackDone='1';const f=t.dataset.fallback||(t.closest('.avatar-ring,.photo-frame')?'/assets/avatar-hod.svg':t.closest('[data-photo-tile],.blog-image,.hero-photo-wrap')?'/assets/event-placeholder.svg':'');if(f)t.src=f;else t.style.visibility='hidden';},true);
// Brand loader: fade out once the homepage has either loaded its content or
// fallen back to sample data. Also has a hard safety timeout (8s) so the
// overlay never strands a visitor if a script error blocks the ready path.
// 8s matches the worst-case API round-trip (cold Firebase start) so the
// loader stays visible until real content is ready, not sample content.
function hideBrandLoader(){
 const loader=$('brand-loader');if(!loader||loader.classList.contains('hidden-loader'))return;
 loader.classList.add('hidden-loader');
 loader.setAttribute('aria-hidden','true');
 // Remove from the accessibility tree entirely after the fade so screen
 // readers never announce a phantom loading state.
 setTimeout(()=>{loader.remove?.();},700);
}
setTimeout(hideBrandLoader,8000);
// Logos and site photos: remember the last saved set so a returning visitor sees the real logos
// on the first paint, instead of waiting for the settings request to finish.
// ---- Update alerts: only updates marked as top priority in the admin get the red count and a place in the bar under the nav ----
const SEEN_KEY='se-seen-updates',mem={};
const readSet=(kind,key)=>{try{return new Set(JSON.parse((kind==='local'?localStorage:sessionStorage).getItem(key)||'[]'));}catch{return new Set(mem[kind+key]||[]);}};
const writeSet=(kind,key,set)=>{const arr=[...set].slice(-60);mem[kind+key]=arr;try{(kind==='local'?localStorage:sessionStorage).setItem(key,JSON.stringify(arr));}catch{}};
const noticeRows=()=>(state.content.notices||[]).filter(it=>it?.data?.title).map(it=>({id:it.id,title:it.data.title,category:it.data.category||'',mode:String(it.data.alertBar||'').toLowerCase(),when:it.updatedAt||0}));
const isPriority=n=>n.mode==='yes'||n.mode==='urgent';
let alertList=[],alertAt=0,alertTimer;
function refreshAlerts(){
 const rows=noticeRows().filter(isPriority),seen=readSet('local',SEEN_KEY);
 const fresh=rows.filter(n=>!seen.has(n.id)).length;
 document.querySelectorAll('[data-updates-badge]').forEach(b=>{b.hidden=!fresh;b.textContent=fresh>9?'9+':String(fresh);b.setAttribute('aria-label',fresh+' new');});
 alertList=rows.sort((a,b)=>(a.mode==='urgent'?0:1)-(b.mode==='urgent'?0:1)||b.when-a.when).slice(0,5);
 const bar=$('alertBar');if(!bar)return;
 clearTimeout(alertTimer);bar.hidden=!alertList.length;
 if(!alertList.length)return;
 alertAt=0;showAlert();
}
// Long text slides sideways so the whole sentence can be read on any screen, then the next announcement comes in.
function showAlert(animate){
 const n=alertList[alertAt],text=$('alertText'),view=$('alertView'),bar=$('alertBar');if(!n||!text||!view)return;
 bar.classList.toggle('alert-urgent',n.mode==='urgent');
 const set=()=>{
  text.classList.remove('out','scroll');text.style.removeProperty('--shift');text.style.removeProperty('--dur');
  text.textContent=(n.category?n.category+': ':'')+n.title;$('alertCount').textContent=alertList.length>1?(alertAt+1)+' / '+alertList.length:'';
  let hold=5000;const over=Math.ceil(text.scrollWidth-view.clientWidth);
  if(over>2&&!document.documentElement.classList.contains('no-motion')){const dur=Math.max(4,over/40);text.style.setProperty('--shift',-over+'px');text.style.setProperty('--dur',dur+'s');text.classList.add('scroll');hold=dur*1000+2800;}
  queueAlert(hold);
 };
 if(animate){text.classList.add('out');setTimeout(set,220);}else set();
}
function queueAlert(ms){clearTimeout(alertTimer);if(alertList.length<2)return;alertTimer=setTimeout(()=>{const bar=$('alertBar');if(bar?.matches(':hover,:focus-within')){queueAlert(1500);return;}alertAt=(alertAt+1)%alertList.length;showAlert(true);},ms);}
function openAlert(){switchTab('notices');}
function markUpdatesSeen(){const seen=readSet('local',SEEN_KEY);noticeRows().forEach(n=>seen.add(n.id));writeSet('local',SEEN_KEY,seen);refreshAlerts();}
const PHOTO_CACHE='se-site-photos';
function applySitePhotos(settings){
 document.querySelectorAll('[data-site-photo]').forEach(img=>{const photo=settings?.photos?.[img.dataset.sitePhoto];if(photo?.url&&safeImage(photo.url)){if(img.getAttribute('src')!==photo.url)img.src=photo.url;img.alt=photo.alt;img.hidden=false;img.closest('[data-photo-tile],figure')?.removeAttribute('hidden');}});
}
// Top bar colour and the animations switch both come from the admin (Website photos and text).
const THEME_CACHE='se-site-theme';
function applySiteTheme(t){
 const root=document.documentElement,c=/^#[0-9a-f]{6}$/i.test(t?.navColor||'')?t.navColor:'';
 if(c){root.style.setProperty('--nav-bg',c);const [r,g,b]=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));root.classList.toggle('nav-dark',0.299*r+0.587*g+0.114*b<140);}
 else{root.style.removeProperty('--nav-bg');root.classList.remove('nav-dark');}
 root.classList.toggle('no-motion',String(t?.siteAnimations||'').toLowerCase()==='off');
}
try{applySiteTheme(JSON.parse(localStorage.getItem(THEME_CACHE)||'null'));}catch{}
// Cards and list items rise in one after another the first time they scroll into view.
const staggerIds=['eventsGrid','alumniGrid','blogGrid','projectsGrid','creditsList','feedbackGrid','homeExecutiveGrid','cabinetRows','noticeContainer'];
let staggerIO;
function staggerIn(){
 if(!('IntersectionObserver' in window)||document.documentElement.classList.contains('no-motion'))return;
 staggerIO=staggerIO||new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');staggerIO.unobserve(e.target);}}),{threshold:0.06,rootMargin:'0px 0px -30px 0px'});
 for(const id of staggerIds){const box=document.getElementById(id);if(!box)continue;
  const kids=id==='cabinetRows'?box.querySelectorAll('.cab-lead,.cab-section-head'):box.children;
  let i=0;for(const k of kids){if(k.dataset.rise||k.classList.contains('empty-state')||k.tagName==='P')continue;k.dataset.rise='1';k.classList.add('rise');k.style.setProperty('--i',String(i++%8));staggerIO.observe(k);}}
}
try{const cached=JSON.parse(localStorage.getItem(PHOTO_CACHE)||'null');if(cached)applySitePhotos({photos:cached});}catch{}
// Scroll-reveal: toggle .is-visible on .reveal-up elements every time they
// enter/leave the viewport — works in BOTH scroll directions.
//   - Scrolling DOWN  -> element enters from bottom -> fade IN
//   - Scrolling UP    -> element leaves from bottom -> fade OUT
//                        -> element re-enters from top -> fade IN again
// The IntersectionObserver fires on every enter/leave with rootMargin
// applied on BOTH top and bottom, so the animation triggers whether the
// element scrolls in from the top OR the bottom of the viewport.
// Respects reduced-motion (CSS shows them at the final state with no transition).
function initRevealOnScroll(){
 const targets=document.querySelectorAll('.reveal-up');if(!targets.length)return;
 if(!('IntersectionObserver' in window)){targets.forEach(t=>t.classList.add('is-visible'));return;}
 const io=new IntersectionObserver((entries)=>{
  entries.forEach(e=>{
   if(e.isIntersecting){
    // Element is at least 12% visible (from either direction) -> reveal
    e.target.classList.add('is-visible');
   }else{
    // Element has fully left the viewport -> reset so the next entrance
    // (down OR up) replays the fade-in animation.
    e.target.classList.remove('is-visible');
   }
  });
  // Symmetric rootMargin: -8% top AND -8% bottom so the trigger point is
  // equally fair regardless of scroll direction.
 },{rootMargin:'-8% 0px -8% 0px',threshold:0.12});
 targets.forEach(t=>io.observe(t));
}
const empty='<p class="empty-state">Nothing published here yet.</p>';
const card='bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm';
function image(data,classes='w-full h-56 sm:h-64 object-cover'){const url=safeImage(data.image);return url?`<img src="${esc(url)}" alt="${esc(data.alt||data.title)}" loading="lazy" decoding="async" class="${classes}">`:'';}
// Default avatar when a member has no photo: a plain silhouette in the brand
// colours, differing by gender so it never looks like a broken image.
function avatar(m){
 if(safeImage(m.image))return image(m,'w-full h-full object-cover');
 const hair=m.gender==='female'?'<path d="M27 44c0-19 9-30 23-30s23 11 23 30v24c0 4-7 6-11 3V48H38v23c-4 3-11 1-11-3z" fill="#72242a"/>':m.gender==='male'?'<path d="M32 38c0-13 8-21 18-21s18 8 18 21c-5-6-11-9-18-9s-13 3-18 9z" fill="#72242a"/>':'';
 const face=m.gender==='female'?'<circle cx="50" cy="44" r="15" fill="#c98f8c"/>':'<circle cx="50" cy="40" r="16" fill="#c98f8c"/>';
 return `<svg viewBox="0 0 100 100" class="w-full h-full" role="img" aria-label="Default photo"><rect width="100" height="100" fill="#f5e4e2"/>${m.gender==='female'?hair:''}<path d="M14 100c0-23 16-34 36-34s36 11 36 34z" fill="#8a2a2e"/>${face}${m.gender==='male'?hair:''}</svg>`;
}
function blogFill(n,html){
 const pitch='<button type="button" class="blog-pitch" onclick="switchTab(\'suggestion\')">Pitch a story</button>';
 if(!n)return `<div class="blog-empty rounded-2xl sm:col-span-2 grid gap-6"><div class="space-y-3"><h3 class="font-serif text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">The first stories are being written</h3><p class="text-sm text-slate-600 dark:text-slate-300">Event recaps, student projects and practical guides from society members will appear here. Have something worth sharing? Use the Pitch a story button and the team will help you publish it.</p></div><ul class="blog-topics"><li><i class="fas fa-calendar-check"></i><span><strong>Event recaps</strong>What happened, what was built, who won.</span></li><li><i class="fas fa-code"></i><span><strong>Student projects</strong>Final-year and side projects, explained.</span></li><li><i class="fas fa-book-open"></i><span><strong>Guides</strong>Interview prep, tools and career advice.</span></li></ul></div>`;
 return html;
}
// Every item appears once: duplicates by id are dropped, and posts that share the same
// title and author collapse into the first one (real posts come before samples).
// Real addresses for every item so search engines can follow links from the lists; a normal click still opens the usual popup or page.
const bioHint='<span class="bio-hint">View biography</span>';
const seoLink=(kind,it,inner)=>{if(!it?.id||!it?.title||!idOk(it.id))return inner;return `<a href="${esc(itemPath(kind,it.id,it.title))}" data-seo>${inner}</a>`;};
function content(kind){const seen=new Set();return (state.content[kind]||[]).map(item=>({...item.data,id:item.id})).filter(i=>{const byId='id:'+i.id,byText=kind==='posts'?'post:'+String(i.title||'').trim().toLowerCase()+'|'+String(i.author||'').trim().toLowerCase():byId;if(seen.has(byId)||seen.has(byText))return false;seen.add(byId);seen.add(byText);return true;});}
function markSeeds(){const map={events:'eventsGrid',notices:'noticeContainer',cabinet:'cabinetRows',alumni:'alumniGrid',featured:'featuredPanel',posts:'blogGrid'};document.querySelectorAll('.sample-note').forEach(n=>n.remove());for(const [kind,id]of Object.entries(map)){const on=kind==='posts'?state.blogSeeded:state.seeded[kind];const el=$(id);if(!on||!el)continue;const p=document.createElement('p');p.className='sample-note';p.textContent='Sample entries are shown until the society publishes its own.';el.insertAdjacentElement('beforebegin',p);}}
function ensureBlogSeeds(){if(!showSeedData)return;const real=state.content.posts.filter(i=>!String(i.id).startsWith('seed-'));state.content.posts=real.length?real:[...seedContent.posts];state.blogSeeded=state.content.posts.length>real.length;}
function fmtDate(d){const t=new Date(d+'T00:00:00');return Number.isNaN(t.getTime())?d:t.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});}
function render(){renderCore();markSeeds();}
function renderCore(){renderHome();renderEvents();renderHomeEvents();renderNotices();loadCabinet();renderAlumni();renderFeatured();renderLeadershipBars();renderFeedback();renderProjects();renderCredits();renderEventPage();renderResearch();renderResearchPage();initRevealOnScroll();staggerIn();refreshAlerts();if(document.getElementById('tab-notices')?.classList.contains('active'))markUpdatesSeen();}
// Cabinet rows + section heads also get scroll reveal — call AFTER loadCabinet
// has rendered the DOM, so the observer picks them up.
function initCabinetReveal(){
 const targets=document.querySelectorAll('.cabinet-row, .cabinet-section-head');if(!targets.length)return;
 if(!('IntersectionObserver' in window)){targets.forEach(t=>t.classList.add('is-visible'));return;}
 const io=new IntersectionObserver((entries)=>{
  entries.forEach(e=>{
   if(e.isIntersecting){e.target.classList.add('is-visible');}
   else{e.target.classList.remove('is-visible');}
  });
 },{rootMargin:'-8% 0px -8% 0px',threshold:0.12});
 targets.forEach(t=>io.observe(t));
}
function renderHome(){
 $('home-session')&&($('home-session').textContent='Session '+state.session+' Society Leadership');
 // Show only 3 members on the homepage Core Executive Body strip.
 // Filter by placement: only 'homepage' or 'both' (or missing = old data = both).
 const core=content('cabinet').filter(m=>m.session===state.session&&m.group==='core'&&(m.placement==='homepage'||m.placement==='both'||!m.placement)).sort((a,b)=>(Number(a.displayOrder)||0)-(Number(b.displayOrder)||0)).slice(0,3);
 if($('homeExecutiveGrid'))$('homeExecutiveGrid').innerHTML=core.map(m=>`<article class="profile-card rounded-2xl p-6 sm:p-7 border border-slate-200 dark:border-slate-800 text-center"><div class="avatar-ring w-36 h-36 sm:w-44 sm:h-44 md:w-48 md:h-48 mx-auto mb-5">${avatar(m)}</div><h3 class="font-bold text-lg sm:text-xl text-slate-900 dark:text-white">${esc(m.title)}</h3><div class="role-label mt-2">${esc(m.role)}</div></article>`).join('')||empty;
 if($('blogGrid'))ensureBlogSeeds();
 if($('blogGrid'))$('blogGrid').innerHTML=blogFill(content('posts').length,content('posts').map(b=>`<button type="button" class="blog-card rounded-2xl p-5 border border-slate-200 dark:border-slate-800 text-left space-y-3" data-blog="${esc(b.id)}"><div class="blog-image">${image(b,'w-full h-56 sm:h-64 lg:h-72 object-cover')}</div><h3 class="font-bold text-lg text-slate-900 dark:text-white">${esc(b.title)}</h3><p class="text-sm text-slate-500 dark:text-slate-400 line-clamp-2">${esc(b.description)}</p><p class="text-sm text-brand-700 dark:text-brand-400 font-medium">By ${esc(b.author)}</p></button>`).join(''));
 const t=state.settings?.texts||{};
 for(const [id,key]of [['about-intro','aboutIntro'],['about-vision','aboutVision'],['about-mission','aboutMission'],['about-ntu','aboutNtu'],['about-dai','aboutDai'],['about-society','aboutSociety']]){if(t[key]&&$(id))$(id).textContent=t[key];}
}
// Event classification for the All / Upcoming / Past Highlights tabs. An
// admin-set status (chosen in the admin panel) always wins; events saved
// before the status field existed fall back to comparing the date with today.
function eventStatus(e){const today=new Date().toISOString().slice(0,10);if(e.status==='past'||(/^\d{4}-\d{2}-\d{2}$/.test(e.date||'')&&e.date<today))return 'past';return 'upcoming';}
// Status chip shown on every event card and in the details modal so the
// website visibly reflects the admin's past/upcoming classification.
// Days from today (local time) to a YYYY-MM-DD date; negative once it has passed.
function daysUntil(d){if(!/^\d{4}-\d{2}-\d{2}$/.test(d||''))return null;const n=new Date(),[y,m,day]=d.split('-').map(Number);return Math.round((Date.UTC(y,m-1,day)-Date.UTC(n.getFullYear(),n.getMonth(),n.getDate()))/864e5);}
// Red warning for an upcoming event: the apply deadline or the event itself is within 2 days.
// The deadline wins because it is the sooner thing a visitor can still act on.
function urgentLabel(e){
 if(eventStatus(e)!=='upcoming')return '';
 const dl=daysUntil(e.applyDeadline);
 if(dl!==null&&dl>=0&&dl<=2&&applyLink(e))return dl===0?'Deadline today':dl===1?'Deadline tomorrow':'Deadline in 2 days';
 const ev=daysUntil(e.date);
 if(ev!==null&&ev>=0&&ev<=2)return ev===0?'Happening today':ev===1?'Tomorrow':'In 2 days';
 return '';
}
function statusChip(e){
 const s=eventStatus(e),hot=urgentLabel(e);
 if(hot)return `<span class="event-urgent text-xs font-bold px-2 py-0.5 rounded-md bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300">${esc(hot)}</span>`;
 return `<span class="text-xs font-semibold px-2 py-0.5 rounded-md ${s==='upcoming'?'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300':'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}">${s==='upcoming'?'Upcoming':'Ended'}</span>`;
}
// Event photos: a wide desktop picture and an optional portrait picture for phones.
// Whichever one exists is used everywhere; with both, phones (under 640px) get the portrait one.
const evUrl=e=>safeImage(e.image)||safeImage(e.imageMobile);
function evPicture(e,imgClass,alt,extra=''){
 const d=safeImage(e.image),m=safeImage(e.imageMobile),main=d||m;if(!main)return '';
 return `<picture>${d&&m?`<source media="(max-width:639px)" srcset="${esc(m)}">`:''}<img src="${esc(main)}" alt="${esc(alt)}" class="${imgClass}" ${extra}></picture>`;
}
// Registration only makes sense before an event happens: past events keep
// their photos, details and "Ended" chip, but never an Apply Now button.
// An optional applyDeadline (last day to register) hides the button too,
// even while the event itself is still upcoming — apply stays open through
// the whole deadline day, then disappears the day after.
function applyLink(e){
 if(eventStatus(e)!=='upcoming')return '';
 const dl=e.applyDeadline;
 if(/^\d{4}-\d{2}-\d{2}$/.test(dl||'')&&dl<new Date().toISOString().slice(0,10))return '';
 return safeLink(e.link);
}
const catLabel=e=>eventCategories[e.category]||'';
// Apply / Done control shown on event cards, the slideshow and the details
// modal. Once an event has actually happened (eventStatus === 'past') it
// always shows a disabled "Done" pill instead of "Apply Now" — even if a
// registration link is still saved on the record — so visitors never try
// to apply to something that already took place. A still-upcoming event
// past its optional applyDeadline just drops the button (applyLink('')),
// since registration being closed isn't the same as the event being over.
const applyVariants={
 card:'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition',
 slide:'shrink-0 inline-flex items-center gap-2 px-4 py-2 text-sm font-bold rounded-lg shadow-sm transition',
 slideCompact:'shrink-0 inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-md shadow-sm transition',
 modal:'inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold rounded-lg shadow-sm transition'
};
function applyButtonHTML(e,variant){
 const base=applyVariants[variant]||applyVariants.card;
 const compact=variant==='slideCompact';
 if(eventStatus(e)==='past')return `<span class="${base} bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-400 cursor-not-allowed" aria-disabled="true" title="This event has ended"><i class="fas fa-check"></i> Done</span>`;
 const apply=applyLink(e);
 return apply?`<a href="${esc(apply)}" target="_blank" rel="noopener noreferrer" class="${base} bg-brand-700 hover:bg-brand-800 text-white"><i class="fas fa-user-plus"></i> ${compact?'Apply':'Apply Now'}</a>`:'';
}
// Event card markup — shared by the Events & Gallery grid and the homepage
// "Explore Events" preview grid.
function eventCardHTML(e){
 const url=evUrl(e),photos=safeImageList(e.photos);
 return `<div class="blog-card rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 cursor-pointer${eventStatus(e)==='past'?' event-ended':''}" data-event-id="${esc(e.id)}" style="transition:transform 0.3s ease,box-shadow 0.3s ease;">
  ${url?`<div class="blog-image">${evPicture(e,'w-full h-56 sm:h-48 object-cover',e.alt||e.title)}</div>`:`<div class="w-full h-48 bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-400 text-3xl"><i class="fas fa-calendar-day"></i></div>`}
  <div class="p-4 space-y-2">
   <div class="flex items-center justify-between gap-2"><p class="text-xs text-brand-700 dark:text-brand-400 font-semibold">${esc(e.date)}</p>${statusChip(e)}</div>
   <h3 class="font-bold text-base text-slate-900 dark:text-white">${seoLink('events',e,esc(e.title))}</h3>
   ${catLabel(e)?`<p class="text-xs font-semibold text-slate-600 dark:text-slate-300">${esc(catLabel(e))}</p>`:''}
   <p class="text-xs text-slate-500 dark:text-slate-400">${esc(e.location||'')}</p>
   ${photos.length?`<div class="flex flex-wrap gap-1.5 pt-1">${photos.slice(0,4).map(p=>`<button type="button" data-photo="${esc(p)}" aria-label="Open photo" class="w-14 h-14 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 hover:border-brand-400 transition"><img src="${esc(p)}" alt="${esc(e.title)} photo" loading="lazy" decoding="async" class="w-full h-full object-cover"></button>`).join('')}${photos.length>4?`<span class="w-14 h-14 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-500 dark:text-slate-300 flex items-center justify-center">+${photos.length-4}</span>`:''}</div>`:''}
   <div class="flex flex-wrap items-center gap-2 pt-1">
    <p class="text-xs text-brand-700 dark:text-brand-400 font-medium">View details</p>
    ${applyButtonHTML(e,'card')}
   </div>
  </div>
 </div>`;
}
function renderEventChips(all){const wrap=$('eventCategoryChips');if(!wrap)return;const present=Object.keys(eventCategories).filter(k=>all.some(e=>(e.category||'other')===k));wrap.hidden=present.length<2;wrap.replaceChildren(...[['all','All categories'],...present.map(k=>[k,eventCategories[k]])].map(([k,label])=>{const b=document.createElement('button');b.type='button';b.className='event-chip';b.dataset.cat=k;b.textContent=label;b.setAttribute('aria-pressed',String(state.eventCategory===k));b.onclick=()=>filterEventCategory(k);return b;}));}
function filterEventCategory(k){state.eventCategory=k;renderEvents();}
function renderEventSections(list,card,total){
 const grid=$('eventsGrid');if(!grid)return;
 if(!list.length){grid.innerHTML=total?'<p class="empty-state" style="grid-column:1/-1;">No events match these filters.</p>':empty;return;}
 const byDate=dir=>(a,b)=>dir*String(a.date).localeCompare(String(b.date));
 const up=list.filter(e=>eventStatus(e)==='upcoming').sort(byDate(1)),past=list.filter(e=>eventStatus(e)==='past').sort(byDate(-1));
 if(state.eventFilter==='upcoming'){grid.innerHTML=up.map(card).join('');return;}
 if(state.eventFilter==='past'){grid.innerHTML=past.map(card).join('');return;}
 const head=(t,n)=>`<div class="events-section-head"><h3>${t}</h3><span>${n}</span></div>`;
 grid.innerHTML=head('Upcoming Events',up.length)+(up.length?up.map(card).join(''):'<p class="empty-state" style="grid-column:1/-1;">No upcoming events right now. Have a look at the highlights below.</p>')+(past.length?head('Past Highlights',past.length)+past.map(card).join(''):'');
}
function renderEvents(){
 const allEvents=content('events');
 renderEventChips(allEvents);
 if(state.eventCategory!=='all'&&!allEvents.some(e=>(e.category||'other')===state.eventCategory))state.eventCategory='all';
 const list=allEvents.filter(e=>(state.eventFilter==='all'||eventStatus(e)===state.eventFilter)&&(state.eventCategory==='all'||(e.category||'other')===state.eventCategory));
 if($('eventsHeading'))$('eventsHeading').textContent={all:'All Events',upcoming:'Upcoming Events',past:'Past Highlights'}[state.eventFilter]||'All Events';
 renderEventSections(list,eventCardHTML,allEvents.length);
 // Render slideshow with all events that have images
 renderSlideshowInto('events',allEvents.filter(e=>evUrl(e)));
}
// Homepage "Explore Events" preview: a small auto-rotating slideshow of
// UPCOMING events only (past/completed events stay out of the homepage
// teaser — they're still visible under "Past Highlights" on the Events
// tab). The full grid of events stays on the Events tab only.
function renderHomeEvents(){
 const upcomingWithImages=content('events').filter(e=>evUrl(e)&&eventStatus(e)==='upcoming');
 const section=$('homeEventsSection');if(section)section.hidden=!upcomingWithImages.length;
 renderSlideshowInto('home',upcomingWithImages);
}

// Slideshow logic — the same auto-rotating slideshow is used on both the
// homepage ("Explore Events") and the Events & Gallery tab, each with its
// own DOM ids, its own slide height and its own rotation state so the two
// run independently (the home version is a smaller, compact preview).
const slideIds={
 events:{wrap:'eventSlideshow',track:'slideshowTrack',dots:'slideDots',prev:'slidePrev',next:'slideNext',height:0},
 home:{wrap:'homeEventSlideshow',track:'homeSlideshowTrack',dots:'homeSlideDots',prev:'homeSlidePrev',next:'homeSlideNext',height:0}
};
const slideStates={};
function renderSlideshowInto(key,events){
 const ids=slideIds[key];if(!ids)return;
 const ss=document.getElementById(ids.wrap);
 if(!events.length){if(ss)ss.style.display='none';return;}
 if(ss)ss.style.display='';
 const st=slideStates[key]||(slideStates[key]={index:0,timer:null,items:[]});
 st.items=events;st.index=0;
 const track=document.getElementById(ids.track);
 const dots=document.getElementById(ids.dots);
 if(!track||!dots)return;
 // Photo display: the slide band is much wider than tall, so a plain
 // object-cover fill zooms portrait photos into a giant cropped slice.
 // Instead the photo is shown in full (object-contain, centred) over a
 // blurred cover copy of itself, so ANY aspect ratio looks intentional.
 const compact=key==='home';
 track.innerHTML=events.map(e=>{
  const url=evUrl(e);
  // overflow-hidden on EACH slide is required: the blurred cover copy is
  // scaled 1.15x so its edges stay soft, and without per-slide clipping the
  // scaled copy bleeds ~7.5% of the band into the NEIGHBOURING slide —
  // e.g. the orange Sufi Night backdrop tinting the edges of the DAI slide.
  return `<div class="shrink-0 w-full relative overflow-hidden" style="aspect-ratio:16/9;background:#0f172a;">
   ${url?`<img src="${esc(url)}" alt="" aria-hidden="true" class="absolute inset-0 w-full h-full object-cover" style="filter:blur(28px) saturate(1.3);transform:scale(1.15);">
   <div class="absolute inset-0" style="background:rgba(2,6,23,.45);"></div>
   ${evPicture(e,'absolute inset-0 w-full h-full object-contain',e.alt||e.title,'loading="lazy" decoding="async"')}`:''}
   <div class="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent"></div>
   <div class="absolute bottom-0 left-0 right-0 ${compact?'p-3':'p-6'} text-white flex flex-wrap items-end justify-between gap-2">
    <div>${compact?'':`<p class="text-xs text-brand-300 font-semibold mb-1">${esc(e.date)}</p>`}<h3 class="${compact?'text-sm font-bold':'text-xl font-bold'}">${esc(e.title)}</h3>${compact?'':`<p class="text-sm text-slate-200 mt-1">${esc(e.location||'')}</p>`}</div>
    ${applyButtonHTML(e,compact?'slideCompact':'slide')}
   </div>
  </div>`;
 }).join('');
 dots.innerHTML=events.map((_,i)=>`<button type="button" class="rounded-full transition" style="width:${i===0?'24px':'8px'};height:8px;background:${i===0?'#c26a6b':'rgba(255,255,255,0.4)'};" data-slide="${i}" aria-label="Slide ${i+1}"></button>`).join('');
 dots.querySelectorAll('[data-slide]').forEach(btn=>btn.onclick=()=>{goToSlide(key,Number(btn.dataset.slide));resetSlideTimer(key);});
 updateSlide(key);
 startSlideTimer(key);
}
function updateSlide(key){
 const ids=slideIds[key],st=slideStates[key];if(!ids||!st)return;
 const track=document.getElementById(ids.track);if(!track)return;
 track.style.transform=`translateX(-${st.index*100}%)`;
 const dots=document.getElementById(ids.dots);if(!dots)return;
 dots.querySelectorAll('[data-slide]').forEach((btn,i)=>{
  btn.style.width=i===st.index?'24px':'8px';
  btn.style.background=i===st.index?'#c26a6b':'rgba(255,255,255,0.4)';
 });
}
function goToSlide(key,i){const st=slideStates[key];if(!st||!st.items.length)return;st.index=(i+st.items.length)%st.items.length;updateSlide(key);}
function nextSlide(key){goToSlide(key,(slideStates[key]?.index||0)+1);}
function prevSlide(key){goToSlide(key,(slideStates[key]?.index||0)-1);}
function startSlideTimer(key){const st=slideStates[key];if(!st)return;clearInterval(st.timer);st.timer=setInterval(()=>nextSlide(key),4000);}
function resetSlideTimer(key){const st=slideStates[key];if(!st)return;clearInterval(st.timer);startSlideTimer(key);}
// Wire up slideshow buttons (once, on load) for every slideshow instance
document.addEventListener('DOMContentLoaded',()=>{
 for(const key of Object.keys(slideIds)){
  const ids=slideIds[key];
  const prev=document.getElementById(ids.prev),next=document.getElementById(ids.next);
  if(prev)prev.onclick=()=>{prevSlide(key);resetSlideTimer(key);};
  if(next)next.onclick=()=>{nextSlide(key);resetSlideTimer(key);};
 }
});
// Event card click → open event details modal
document.addEventListener('click',e=>{
 if(e.target.closest('a:not([data-seo]),[data-photo]'))return; // Apply links navigate and photo thumbs open the lightbox; don't also open this modal
 const card=e.target.closest('[data-event-id]');
 if(card){
  const ev=content('events').find(x=>x.id===card.dataset.eventId);
  if(ev)openEventPage(ev);
 }
});
function eventDetailHTML(ev){
 const url=evUrl(ev),photos=safeImageList(ev.photos),applyHtml=applyButtonHTML(ev,'modal');
 return `
  <div class="space-y-4">
   ${url?evPicture(ev,'w-full max-h-[28rem] object-contain rounded-xl bg-slate-100 dark:bg-slate-800',ev.alt||ev.title):''}
   <div class="text-center">
    <div class="flex items-center justify-center gap-2"><p class="text-xs text-brand-700 dark:text-brand-400 font-semibold">${esc(ev.date)}</p>${statusChip(ev)}${catLabel(ev)?`<span class="text-xs font-semibold text-slate-600 dark:text-slate-300">${esc(catLabel(ev))}</span>`:''}</div>
    <h2 class="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">${esc(ev.title)}</h2>
    ${ev.location?`<p class="text-sm text-slate-500 dark:text-slate-400 mt-1"><i class="fas fa-map-marker-alt mr-1"></i>${esc(ev.location)}</p>`:''}
   </div>
   <div class="pt-4 border-t border-slate-200 dark:border-slate-800">
    <p class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">${esc(ev.description||'No description available.')}</p>
   </div>
   ${photos.length?`<div class="pt-4 border-t border-slate-200 dark:border-slate-800">
    <p class="text-sm font-bold text-slate-900 dark:text-white mb-2"><i class="fas fa-images mr-1.5 text-brand-500"></i>Event Photos <span class="text-slate-400 font-medium">(${photos.length})</span></p>
    <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
     ${photos.map(p=>`<button type="button" data-photo="${esc(p)}" aria-label="Open photo full size" class="aspect-square rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700"><img src="${esc(p)}" alt="${esc(ev.title)} photo" loading="lazy" decoding="async" class="w-full h-full object-cover hover:scale-105 transition"></button>`).join('')}
    </div>
    <p class="text-xs text-slate-400 mt-2">Tap a photo to view it full size.</p>
   </div>`:''}
   ${applyHtml?`<div class="text-center pt-2">${applyHtml}</div>`:''}
  </div>
 `;
}
// Every event has its own full page and shareable link: /events/<id>.
function openEventPage(ev){
 state.eventId=ev.id;renderEventPage();
 const path='/events/'+encodeURIComponent(ev.id);
 applyTab('event');window.scrollTo({top:0});
 if(window.location.pathname!==path)history.pushState({tab:'event',eventId:ev.id},'',path);
}
function renderEventPage(){
 const box=$('eventPageBody');if(!box)return;
 if(!state.eventId){box.innerHTML='';return;}
 const ev=content('events').find(x=>x.id===state.eventId);
 if(!ev){box.innerHTML=`<p class="empty-state">${state.live?'This event could not be found. It may have been removed.':'Loading event\u2026'}</p>`;document.title='Event | SE Society NTU';return;}
 document.title=ev.title+' | SE Society NTU';
 box.innerHTML=eventDetailHTML(ev);
}
function copyEventLink(){const url=window.location.origin+'/events/'+encodeURIComponent(state.eventId||'');(navigator.clipboard?.writeText(url)||Promise.reject()).then(()=>showToast('Event link copied.'),()=>showToast(url));}
// ---- Researches: Home shows up to two picked in the admin, Others > Researches lists all, and every research has its own page ----
const researchSort=(a,b)=>(Number(a.displayOrder)||0)-(Number(b.displayOrder)||0);
function researchCard(r){
 const authors=String(r.authors||'').split(',').map(x=>x.trim()).filter(Boolean);
 return `<article class="blog-card research-card rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 flex flex-col" data-research-id="${esc(r.id)}" tabindex="0" role="link" style="cursor:pointer">
  ${safeImage(r.image)?`<div class="blog-image">${image(r,'w-full h-48 object-cover')}</div>`:''}
  <div class="p-5 space-y-3 flex-1 flex flex-col">
   <div class="flex flex-wrap items-center gap-2">${r.category?`<span class="research-tag">${esc(r.category)}</span>`:''}${r.year?`<span class="text-xs text-slate-500 dark:text-slate-400">${esc(r.year)}</span>`:''}</div>
   <h3 class="font-bold text-lg text-slate-900 dark:text-white">${seoLink('research',r,esc(r.title))}</h3>
   <p class="text-sm text-slate-600 dark:text-slate-300 research-clamp">${esc(r.description)}</p>
   ${authors.length?`<p class="text-xs text-slate-500 dark:text-slate-400"><span class="font-semibold">By</span> ${authors.map(esc).join(', ')}</p>`:''}
   <span class="mt-auto text-sm font-semibold text-brand-700 dark:text-brand-400">Read this research</span>
  </div></article>`;
}
function renderResearch(){
 const all=content('research').sort(researchSort);
 const grid=$('researchGrid'),chips=$('researchCategoryChips');
 if(grid){
  const map=new Map();all.forEach(r=>{const label=String(r.category||'').trim();if(label&&!map.has(label.toLowerCase()))map.set(label.toLowerCase(),label);});
  if(state.researchCategory!=='all'&&!map.has(state.researchCategory))state.researchCategory='all';
  if(chips){chips.hidden=map.size<2;chips.replaceChildren(...[['all','All'],...map].map(([key,label])=>{const b=document.createElement('button');b.type='button';b.className='cab-tab';b.textContent=label;b.setAttribute('aria-pressed',String(state.researchCategory===key));b.onclick=()=>{state.researchCategory=key;renderResearch();};return b;}));}
  const shown=all.filter(r=>state.researchCategory==='all'||String(r.category||'').trim().toLowerCase()===state.researchCategory);
  grid.innerHTML=shown.map(researchCard).join('')||'<p class="empty-state" style="grid-column:1/-1;">No research has been published yet.</p>';
 }
 const homeGrid=$('homeResearchGrid');
 if(homeGrid){const feat=all.filter(r=>String(r.homeFeatured||'').toLowerCase()==='yes'),top=(feat.length?feat:all).slice(0,2);homeGrid.innerHTML=top.map(researchCard).join('')||'<p class="empty-state" style="grid-column:1/-1;">Research from our members will appear here soon.</p>';}
}
function renderResearchPage(){
 const box=$('researchPageBody');if(!box)return;
 if(!state.researchId){box.innerHTML='';return;}
 const r=content('research').find(x=>x.id===state.researchId);
 if(!r){box.innerHTML=`<p class="empty-state">${state.live?'This research could not be found. It may have been removed.':'Loading research\u2026'}</p>`;document.title='Research | SE Society NTU';return;}
 document.title=r.title+' | SE Society NTU';
 const authors=String(r.authors||'').split(',').map(x=>x.trim()).filter(Boolean),photos=safeImageList(r.photos),link=safeLink(r.link);
 const paras=t=>String(t||'').split(/\n+/).map(x=>x.trim()).filter(Boolean).map(x=>`<p>${esc(x)}</p>`).join('');
 box.innerHTML=`<div class="research-page space-y-5">
  <div class="flex flex-wrap items-center gap-2">${r.category?`<span class="research-tag">${esc(r.category)}</span>`:''}${r.year?`<span class="text-sm text-slate-500 dark:text-slate-400">${esc(r.year)}</span>`:''}</div>
  <h1 class="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white leading-tight">${esc(r.title)}</h1>
  ${authors.length?`<p class="text-slate-600 dark:text-slate-300"><span class="font-semibold">Authors:</span> ${authors.map(esc).join(', ')}</p>`:''}
  ${r.supervisor?`<p class="text-slate-600 dark:text-slate-300"><span class="font-semibold">Supervisor:</span> ${esc(r.supervisor)}</p>`:''}
  ${safeImage(r.image)?`<div class="research-cover">${image(r,'w-full max-h-[28rem] object-cover')}</div>`:''}
  ${r.description?`<p class="text-lg text-slate-700 dark:text-slate-200 leading-relaxed">${esc(r.description)}</p>`:''}
  ${r.body?`<div class="research-body space-y-4 text-slate-700 dark:text-slate-300 leading-relaxed">${paras(r.body)}</div>`:''}
  ${photos.length?`<div><h2 class="text-xl font-bold mb-3 text-slate-900 dark:text-white">Photos</h2><div class="research-gallery">${photos.map(u=>`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer"><img src="${esc(u)}" alt="${esc(r.title)} photo" loading="lazy" decoding="async"></a>`).join('')}</div></div>`:''}
  ${link?`<p><a href="${esc(link)}" target="_blank" rel="noopener noreferrer" class="cab-more-btn inline-block">Open the paper or project</a></p>`:''}
 </div>`;
}
function openResearch(id){
 state.researchId=id;renderResearchPage();applyTab('research');window.scrollTo({top:0});
 const path='/researches/'+encodeURIComponent(id);if(window.location.pathname!==path)history.pushState({tab:'research',researchId:id},'',path);
}
function copyResearchLink(){const url=window.location.origin+'/researches/'+encodeURIComponent(state.researchId||'');(navigator.clipboard?.writeText(url)||Promise.reject()).then(()=>showToast('Research link copied.'),()=>showToast(url));}
document.addEventListener('click',e=>{const l=e.target.closest?.('a[data-seo]');if(l&&!(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button))e.preventDefault();},true);
document.addEventListener('click',e=>{const c=e.target.closest?.('[data-research-id]');if(c&&!e.target.closest('a:not([data-seo])'))openResearch(c.dataset.researchId);});
document.addEventListener('keydown',e=>{if(e.key!=='Enter')return;const c=e.target.closest?.('[data-research-id]');if(c)openResearch(c.dataset.researchId);});
function renderNotices(){renderNoticeChips();const query=$('noticeSearch')?$('noticeSearch').value.toLowerCase():'';if($('noticeContainer'))$('noticeContainer').innerHTML=content('notices').filter(n=>(n.title+' '+n.description).toLowerCase().includes(query)&&(state.noticeCategory==='all'||String(n.category||'').trim().toLowerCase()===state.noticeCategory)).map(n=>`<article class="${card} space-y-3"><div class="flex items-center justify-between gap-3"><span class="text-xs font-semibold text-brand-800 dark:text-brand-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">${esc(n.category)}</span>${n.alertBar==='urgent'?'<span class="notice-flag notice-urgent">Urgent</span>':n.alertBar==='yes'?'<span class="notice-flag">Priority</span>':''}${n.date?`<time class="text-xs text-slate-500" datetime="${esc(n.date)}">${esc(fmtDate(n.date))}</time>`:''}</div><h3 class="font-bold">${esc(n.title)}</h3><p class="text-sm text-slate-500 whitespace-pre-wrap">${esc(n.description)}</p>${safeLink(n.attachment)?`<a href="${esc(safeLink(n.attachment))}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 text-sm font-semibold text-brand-700 dark:text-brand-400 hover:underline"><i class="fas fa-file-lines"></i> ${esc(n.attachmentName||'Open document')}</a>`:''}</article>`).join('')||empty;}
function renderNoticeChips(){
 const box=$('noticeCategoryChips');if(!box)return;
 const map=new Map();content('notices').forEach(n=>{const label=String(n.category||'').trim();if(label&&!map.has(label.toLowerCase()))map.set(label.toLowerCase(),label);});
 if(state.noticeCategory!=='all'&&!map.has(state.noticeCategory))state.noticeCategory='all';
 box.hidden=map.size<2;
 box.replaceChildren(...[['all','All'],...map].map(([key,label])=>{const b=document.createElement('button');b.type='button';b.className='cab-tab';b.textContent=label;b.setAttribute('aria-pressed',String(state.noticeCategory===key));b.onclick=()=>{state.noticeCategory=key;renderNotices();};return b;}));
}
function loadCabinet(){
 const select=$('cabinetSessionSelect');if(!select)return;
 const sessions=[...new Set(content('cabinet').map(m=>m.session))].sort().reverse();const previous=select.value;
 select.replaceChildren(...sessions.map(s=>{const o=document.createElement('option');o.value=s;o.textContent=s===state.session?s+' (current)':s+' (archive)';return o;}));select.value=sessions.includes(previous)?previous:sessions.includes(state.session)?state.session:sessions[0]||'';

 // Filter by session + placement (cabinet or both or missing=old data).
 const allMembers=content('cabinet').filter(m=>m.session===select.value&&(m.placement==='cabinet'||m.placement==='both'||!m.placement));

 // Every member belongs to a category (set in the admin). Older members without one are placed by their row number.
 const fallbackCategory=m=>{const r=Number(m.row);if(r===1)return 'Leadership';if(r===2)return 'Core Team';if(r===3)return 'Heads';if(m.group==='core')return 'Core Team';if(m.group==='exec')return 'Heads';return 'Members';};
 const rowOf=m=>{let row=Number(m.row);if(!Number.isSafeInteger(row)||row<1){row=m.group==='core'?((Number(m.displayOrder)||0)===0?1:2):m.group==='exec'?3:4;}return row;};
 const people=allMembers.map(m=>({...m,_row:rowOf(m),_cat:(m.category||'').trim()||fallbackCategory({...m,row:rowOf(m)})}));
 const catMap=new Map();people.forEach(m=>{if(!catMap.has(m._cat))catMap.set(m._cat,[]);catMap.get(m._cat).push(m);});
 const cats=[...catMap.entries()].map(([name,list])=>({name,list,top:Math.min(...list.map(m=>m._row))})).sort((a,b)=>a.top-b.top||a.name.localeCompare(b.name));
 if(!cats.some(c=>c.name===state.cabinetCategory))state.cabinetCategory='all';

 const rowsWrap=$('cabinetRows');if(!rowsWrap)return;
 // Category filter chips (only worth showing when there is more than one category).
 const chips=$('cabinetCategoryChips');
 if(chips){
  chips.hidden=cats.length<2;
  chips.replaceChildren(...[{name:'all',label:'All'},...cats.map(c=>({name:c.name,label:c.name}))].map(c=>{const b=document.createElement('button');b.type='button';b.className='cab-tab';b.textContent=c.label;b.setAttribute('aria-pressed',String(state.cabinetCategory===c.name));b.onclick=()=>{state.cabinetCategory=c.name;loadCabinet();};return b;}));
 }
 rowsWrap.replaceChildren();
 if(!cats.length){rowsWrap.innerHTML=empty;return;}
 const brief=(t,n)=>{t=String(t||'').trim();return t.length>n?t.slice(0,n).replace(/\s+\S*$/,'')+'\u2026':t;};
 const byOrder=(a,b)=>a._row-b._row||(Number(a.displayOrder)||0)-(Number(b.displayOrder)||0);
 const lead=m=>`<article class="cab-lead rounded-2xl no-corner-mark" data-bio-id="${esc(m.id)}" title="Click to view biography"><div class="cab-lead-photo">${avatar(m)}</div><div class="cab-lead-text">${m.message?`<p class="cab-tagline">\u201C${esc(m.message)}\u201D</p>`:''}<h3 class="cab-lead-name">${seoLink('cabinet',m,esc(m.title))}</h3><p class="cab-lead-role">${esc(m.role)}</p>${m.bio?`<button type="button" class="cab-more-btn">Read full biography</button>`:''}</div></article>`;
 const card=m=>`<div class="cab-photo-wrap" data-bio-id="${esc(m.id)}"><div class="avatar-ring">${avatar(m)}</div><div class="cab-info"><div class="name">${seoLink('cabinet',m,esc(m.title))}</div><div class="role-label">${esc(m.role)}</div>${m.message?`<p class="cab-card-tag">\u201C${esc(brief(m.message,90))}\u201D</p>`:''}${bioHint}</div></div>`;
 const rowsOf=list=>`<div class="cabinet-row" data-row="${Math.min(...list.map(m=>m._row))}">${list.map(card).join('')}</div>`;
 cats.filter(c=>state.cabinetCategory==='all'||c.name===state.cabinetCategory).forEach(c=>{
  const sorted=[...c.list].sort(byOrder),leads=sorted.filter(m=>m._row===1),rest=sorted.filter(m=>m._row!==1);
  const sec=document.createElement('section');sec.className='cab-section';sec.setAttribute('aria-label',c.name);
  sec.innerHTML=`<div class="cab-section-head"><h2>${esc(c.name)}</h2><span class="cab-count">${c.list.length} ${c.list.length===1?'member':'members'}</span></div>${leads.length?`<div class="cab-lead-row">${leads.map(lead).join('')}</div>`:''}${rest.length?`<div class="cab-rows">${rowsOf(rest)}</div>`:''}`;
  rowsWrap.append(sec);
 });
 // Clicking a photo opens the biography window.
 rowsWrap.querySelectorAll('[data-bio-id]').forEach(el=>{
  el.onclick=()=>{const member=content('cabinet').find(m=>m.id===el.dataset.bioId);if(member)openBioModal(member);};
 });
 staggerIn();initCabinetReveal();
}
function renderAlumni(){if(!$('alumniGrid'))return;
 const alumni=content('alumni');
 if(!alumni.length){$('alumniGrid').innerHTML='<p class="empty-state" style="grid-column:1/-1;">No alumni profiles yet. Approved submissions will appear here.</p>';return;}
 $('alumniGrid').innerHTML=alumni.map(a=>{
  const url=safeImage(a.image);
  return `<article data-alumni-id="${esc(a.id)}" style="cursor:pointer" class="blog-card rounded-2xl p-5 border border-slate-200 dark:border-slate-800 space-y-3 text-center" style="transition:transform 0.3s ease,box-shadow 0.3s ease;">
   ${url?`<div class="blog-image"><img src="${esc(url)}" alt="${esc(a.alt||a.title)}" class="w-28 h-28 sm:w-32 sm:h-32 rounded-full object-cover mx-auto"></div>`:`<div class="w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-400 text-3xl mx-auto"><i class="fas fa-user-graduate"></i></div>`}
   <h3 class="font-bold text-base text-slate-900 dark:text-white">${seoLink('alumni',a,esc(a.title))}</h3>
   <p class="text-xs text-slate-500 dark:text-slate-400">Batch: ${esc(a.batch)}</p>
   <p class="text-sm text-slate-700 dark:text-slate-300">${esc(a.role)}</p>
   ${safeLinkedIn(a.linkedin)?`<a href="${esc(safeLinkedIn(a.linkedin))}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-brand-700 dark:text-brand-400 text-sm font-medium hover:underline"><i class="fab fa-linkedin text-xs"></i> Connect on LinkedIn</a>`:''}
   <div><button type="button" class="bio-hint">View biography</button></div>
  </article>`;
 }).join('');
 $('alumniGrid').querySelectorAll('[data-alumni-id]').forEach(el=>{el.onclick=e=>{if(e.target.closest('a:not([data-seo])'))return;const a=alumni.find(x=>x.id===el.dataset.alumniId);if(a)openBioModal({...a,role:[a.role,a.batch&&'Batch '+a.batch].filter(Boolean).join(', '),link:a.linkedin});};});
}
// Lower displayOrder shows first; items without a number count as 0 and keep the order the API gave them.
const byOrder=(a,b)=>(Number(a.displayOrder)||0)-(Number(b.displayOrder)||0);
// Home leadership sections above Faculty: "Top Leadership" by default, plus whatever an
// admin has renamed or added from the Leadership panel (settings.leadershipTiers). Faculty
// is always its own fixed section and is never part of this list.
const activeTiers=()=>(Array.isArray(state.settings?.leadershipTiers)&&state.settings.leadershipTiers.length?state.settings.leadershipTiers:defaultLeadershipTiers);
// Which Home section a Leadership person belongs to. Older entries without a tier: a person with a quote was a message
// block (the first/top section), everyone else a faculty card, so nothing moves unexpectedly.
const tierOf=p=>{
 const tiers=activeTiers();
 if(p.tier==='faculty'||tiers.some(t=>t.key===p.tier))return p.tier;
 return p.message?(tiers[0]?.key||'senior'):'faculty';
};
// Department Leadership: ONE list ordered by the admin's display order (so Asif, Naeem, Nadeem Faisal
// follow the numbers set in the admin panel). The chips only filter that list. "All" is the default;
// the chips appear only when two or more groups have people. A person whose group is not a known
// one (old data, typo) is shown under "Other" instead of silently disappearing.
function renderFeatured(){
 const wrap=$('featuredSection');
 if(!wrap)return;
 // Faculty cards only: Senior and Junior leadership are the bars above (renderLeadershipBars).
 const all=content('featured').filter(p=>tierOf(p)==='faculty').map(p=>({...p,group:featuredGroups[p.group]?p.group:'other'})).sort(byOrder);
 if(!all.length){wrap.hidden=true;return;}
 wrap.hidden=false;
 const groups=Object.keys(featuredGroups).filter(g=>all.some(p=>p.group===g));
 if(state.featuredGroup!=='all'&&!groups.includes(state.featuredGroup))state.featuredGroup='all';
 const tabs=$('featuredTabs');tabs.hidden=groups.length<2;
 tabs.replaceChildren(...['all',...groups].map(g=>{const b=document.createElement('button');b.type='button';b.className='featured-tab'+(g===state.featuredGroup?' active':'');b.textContent=g==='all'?'All':featuredGroups[g];b.dataset.group=g;b.setAttribute('aria-pressed',String(g===state.featuredGroup));b.onclick=()=>{state.featuredGroup=g;renderFeatured();};return b;}));
 const shown=state.featuredGroup==='all'?all:all.filter(p=>p.group===state.featuredGroup);
 state.leaders=shown;
 $('featuredPanel').innerHTML=shown.map((p,i)=>`<article class="profile-card rounded-2xl p-5 border border-slate-200 dark:border-slate-800 text-center" tabindex="0" role="button" style="cursor:pointer" title="Click to view biography" aria-label="View biography of ${esc(p.title)}" onclick="openLeader(${i})" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openLeader(${i});}"><div class="avatar-ring w-28 h-28 sm:w-32 sm:h-32 mx-auto mb-4">${avatar(p)}</div><h3 class="font-bold text-slate-900 dark:text-white">${esc(p.title)}</h3><p class="text-sm text-brand-700 dark:text-brand-400 mt-0.5">${esc(p.role)}</p>${bioHint}</article>`).join('');
}
// Opens the biography window for a person shown in the leadership grid or a message block.
function openLeader(i){const p=i<0?(state.messageLeaders||[])[-i-1]:(state.leaders||[])[i];if(p)openBioModal(p);}
// Leadership sections above Faculty: a "bar"-style section (default: Top Leadership) renders
// one large photo bar per person; a "card"-style section (default: Junior Leadership, and any
// section an admin adds) renders small cards in a grid. Sections and their labels come from
// activeTiers() — an admin can rename them or add more from the Leadership panel. An empty
// section is not shown at all; nothing here is fixed in the page.
function renderLeadershipBars(){
 const box=$('leadershipMessages');if(!box)return;
 const people=content('featured'),tiers=activeTiers();
 state.messageLeaders=[];
 const bar=(p,i)=>{
  const src=safeImage(p.image)||'/assets/avatar-hod.svg',photoSize='w-44 h-44 sm:w-52 sm:h-52 md:w-60 md:h-60',pad='p-8 sm:p-10 md:p-12',tone=p.group==='hod'?'amber':'emerald';
  return `<section class="reveal-up message-card${tone==='emerald'?' convenier':''} rounded-2xl ${pad} border border-slate-200 dark:border-slate-800">
   ${p.message?'<span class="quote-mark" aria-hidden="true">&rdquo;</span>':''}
   <div class="flex flex-col md:flex-row items-center gap-8 md:gap-12 pl-3">
    <div class="photo-frame ${photoSize}" style="cursor:pointer" title="Click to view biography" onclick="openLeader(-${i+1})"><img src="${esc(src)}" data-fallback="/assets/avatar-hod.svg" alt="${esc(p.alt||p.title)}"></div>
    <div class="space-y-4 text-center md:text-left flex-1">
     ${p.message?`<span class="pill-badge ${tone}"><span class="dot"></span>Message</span><p class="msg-text italic">\u201C${esc(p.message)}\u201D</p>`:''}
     <div class="${p.message?'pt-2 border-t border-slate-200 dark:border-slate-700':''}"><p class="msg-name ${p.message?'mt-3':''}">${esc(p.title)}</p><p class="msg-title mt-1">${esc(p.role)}</p><button type="button" class="bio-hint" onclick="openLeader(-${i+1})">View biography</button></div>
    </div>
   </div>
  </section>`;};
 // Card-style section: photo, name, role, short quote.
 const card=(p,i)=>`<article class="profile-card rounded-2xl p-4 border border-slate-200 dark:border-slate-800 flex items-center gap-4" tabindex="0" role="button" style="cursor:pointer" title="Click to view biography" aria-label="View biography of ${esc(p.title)}" onclick="openLeader(-${i+1})" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openLeader(-${i+1});}"><div class="avatar-ring w-20 h-20 flex-none">${avatar(p)}</div><div class="min-w-0 text-left"><h3 class="font-bold text-slate-900 dark:text-white">${esc(p.title)}</h3><p class="text-sm text-brand-700 dark:text-brand-400">${esc(p.role)}</p>${p.message?`<p class="text-xs italic text-slate-500 dark:text-slate-400 mt-1 line-clamp-3">\u201C${esc(p.message)}\u201D</p>`:''}${bioHint}</div></article>`;
 const heading=t=>`<h2 class="text-2xl font-bold text-slate-900 dark:text-white">${esc(t)}</h2>`;
 let html='';
 for(const tier of tiers){
  const group=people.filter(p=>tierOf(p)===tier.key).sort(byOrder);
  if(!group.length)continue;
  const start=state.messageLeaders.length;
  state.messageLeaders.push(...group);
  html+=tier.style==='bar'
   ?`<section class="space-y-6">${heading(tier.label)}${group.map((p,i)=>bar(p,start+i)).join('')}</section>`
   :`<section class="space-y-4">${heading(tier.label)}<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">${group.map((p,i)=>card(p,start+i)).join('')}</div></section>`;
 }
 box.innerHTML=html;
}
// Others > Projects. Order, visibility and content are all admin-controlled.
function renderProjects(){
 const el=$('projectsGrid');if(!el)return;
 const items=content('projects').sort(byOrder);
 if(!items.length){el.innerHTML='<p class="empty-state" style="grid-column:1/-1;">No projects have been published yet.</p>';return;}
 el.innerHTML=items.map(p=>{
  const link=safeLink(p.link),team=String(p.team||'').split(',').map(n=>n.trim()).filter(Boolean);
  return `<article class="blog-card rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 flex flex-col">
   ${safeImage(p.image)?`<div class="blog-image">${image(p,'w-full h-48 object-cover')}</div>`:''}
   <div class="p-5 space-y-3 flex-1 flex flex-col">
    <h3 class="font-bold text-lg text-slate-900 dark:text-white">${seoLink('projects',p,esc(p.title))}</h3>
    <p class="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-wrap">${esc(p.description)}</p>
    ${team.length?`<p class="text-xs text-slate-500 dark:text-slate-400"><span class="font-semibold">Team:</span> ${team.map(esc).join(', ')}</p>`:''}
    ${link?`<a href="${esc(link)}" target="_blank" rel="noopener noreferrer" class="mt-auto inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 dark:text-brand-400 hover:underline"><i class="fas fa-arrow-up-right-from-square text-xs"></i> View project</a>`:''}
   </div>
  </article>`;}).join('');
}
// Others > Credits: who built and maintains the website.
function renderCredits(){
 const el=$('creditsList');if(!el)return;
 const items=content('credits').sort(byOrder);
 if(!items.length){el.innerHTML='<p class="empty-state" style="grid-column:1/-1;">Credits have not been added yet.</p>';return;}
 el.innerHTML=items.map((c,i)=>{
  // Minimal card — photo, name and quote only, like the leadership strip.
  // Role, studies (semester/section) and links live in the profile modal
  // that opens on click/tap, same interaction as the cabinet biographies.
  return `<article class="profile-card p-5 border border-slate-200 dark:border-slate-800 text-center"><div class="avatar-ring zoom-on-hover w-24 h-24 sm:w-28 sm:h-28 mx-auto mb-4">${avatar(c)}</div><h3 class="font-bold text-slate-900 dark:text-white">${esc(c.title)}</h3>${c.quote?`<blockquote class="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300 italic border-t border-slate-100 dark:border-slate-800 pt-3">&#8220;${esc(c.quote)}&#8221;</blockquote>`:''}${c.id&&idOk(c.id)?`<a href="${esc(itemPath('credits',c.id,c.title))}" class="inline-block mt-4 bg-brand-800 text-white text-sm font-semibold px-4 py-2">View portfolio</a>`:''}</article>`;}).join('');
}
// Credits profile modal — mirrors the cabinet/leadership biography modal but
// shows the member's studies (semester, section), quote and their links with
// a brand icon (GitHub / LinkedIn / globe). i indexes the display-ordered list.
function openCredit(i){
 const c=content('credits').sort(byOrder)[i];
 if(c)openCreditModal(c);
}
function openCreditModal(c){
 const box=$('bioModalContent');if(!box)return;
 const link=safeLink(c.link);let host='',icon='fas fa-globe',brand='Portfolio';
 if(link)try{
  host=new URL(link).hostname.replace(/^www\./,'');
  const h=host.toLowerCase();
  if(h.includes('github.com')){icon='fab fa-github';brand='GitHub';}
  else if(h.includes('linkedin.com')){icon='fab fa-linkedin-in';brand='LinkedIn';}
 }catch{}
 const studies=[c.semester&&`Semester ${esc(c.semester)}`,c.section&&`Section ${esc(c.section)}`].filter(Boolean).join(' &#183; ');
 box.innerHTML=`
  <div class="flex flex-col items-center text-center gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
   <div class="w-36 h-36 sm:w-40 sm:h-40 rounded-full overflow-hidden shadow-xl">${avatar(c)}</div>
   <div>
    <h2 class="text-2xl font-extrabold text-slate-900 dark:text-white">${esc(c.title)}</h2>
    ${c.role?`<p class="text-sm text-brand-700 dark:text-brand-400 font-semibold mt-1">${esc(c.role)}</p>`:''}
    ${studies?`<p class="text-xs text-slate-500 dark:text-slate-400 mt-1">${studies}</p>`:''}
   </div>
  </div>
  ${c.quote?`<blockquote class="text-center text-base leading-relaxed text-slate-700 dark:text-slate-200 italic whitespace-pre-wrap pt-1">&#8220;${esc(c.quote)}&#8221;</blockquote>`:''}
  ${c.bio?`<div class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap${c.quote?' pt-2 border-t border-slate-200 dark:border-slate-800':''}">${esc(c.bio)}</div>`:''}
  ${link?`<div class="pt-4 border-t border-slate-200 dark:border-slate-800 text-center"><p class="text-xs text-slate-500 dark:text-slate-400 mb-2">Find ${esc(c.title)} on:</p><a href="${esc(link)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-100 dark:bg-slate-800 text-brand-700 dark:text-brand-300 text-sm font-semibold hover:bg-brand-700 hover:text-white dark:hover:bg-brand-600 dark:hover:text-white transition"><i class="${icon}" aria-hidden="true"></i>${esc(brand)} &#183; ${esc(host)}</a></div>`:''}
 `;
 openModal('bioModal');
}
// Click / keyboard wiring for the minimal credit cards: delegated listeners
// (like the event cards) so the handlers survive every re-render of the grid.
document.addEventListener('click',e=>{
 const card=e.target.closest('[data-credit-index]');
 if(card&&!e.target.closest('a'))openCredit(Number(card.dataset.creditIndex));
});
document.addEventListener('keydown',e=>{
 const card=e.target.closest?.('[data-credit-index]');
 if(card&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openCredit(Number(card.dataset.creditIndex));}
});
// Home > What people are saying. Only admin-approved, published feedback ever reaches this list;
// the section stays hidden while there is none. Text is escaped, never inserted as HTML.
function renderFeedback(){
 const sec=$('feedbackSection'),grid=$('feedbackGrid');if(!sec||!grid)return;
 const items=content('feedback').sort(byOrder).slice(0,6);
 sec.hidden=!items.length;
 grid.innerHTML=items.map(f=>{
  const r=Number(f.rating),stars=Number.isInteger(r)&&r>=1&&r<=5?`<div class="feedback-stars" role="img" aria-label="Rated ${r} out of 5">${'\u2605'.repeat(r)}${'\u2606'.repeat(5-r)}</div>`:'';
  return `<figure class="feedback-card rounded-2xl p-6 border border-slate-200 dark:border-slate-800">${stars}<blockquote class="text-sm leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-wrap">${esc(f.message)}</blockquote><figcaption><span class="font-bold text-slate-900 dark:text-white">${esc(f.title)}</span>${f.role?`<span class="text-slate-500 dark:text-slate-400">, ${esc(f.role)}</span>`:''}</figcaption></figure>`;}).join('');
}
let lastFocus;
function openModal(id){lastFocus=document.activeElement;const modal=$(id);modal.classList.remove('hidden');modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-label',id==='blogModal'?'Article':id==='lightboxModal'?'Photo preview':id==='bioModal'?'Member biography':'Alumni application');modal.querySelector('button,input')?.focus();}
function closeModal(id){$(id).classList.add('hidden');lastFocus?.focus();}
function showToast(message){$('toastMsg').textContent=message;$('toast').classList.remove('translate-y-20','opacity-0');setTimeout(()=>$('toast').classList.add('translate-y-20','opacity-0'),5000);}
// Biography modal for cabinet members and leadership. member = {title, role, bio, image, alt, link?}
function openBioModal(member){
 const content=$('bioModalContent');if(!content)return;
 const link=safeLink(member.link||'');
 content.innerHTML=`
  <div class="flex flex-col items-center text-center gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
   <div class="w-36 h-36 sm:w-40 sm:h-40 rounded-full overflow-hidden shadow-xl">${avatar(member)}</div>
   <div>
    <h2 class="text-2xl font-extrabold text-slate-900 dark:text-white">${esc(member.title)}</h2>
    <p class="text-sm text-brand-700 dark:text-brand-400 font-semibold mt-1">${esc(member.role)}</p>
    ${member.message?`<p class="text-sm italic text-slate-600 dark:text-slate-300 mt-2">\u201C${esc(member.message)}\u201D</p>`:''}
   </div>
  </div>
  <div class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">${member.bio?esc(member.bio):'No biography available yet for this member.'}</div>
  ${link?`<div class="pt-4 border-t border-slate-200 dark:border-slate-800 text-center"><p class="text-xs text-slate-500 dark:text-slate-400 mb-1">For more details, visit:</p><a href="${esc(link)}" target="_blank" rel="noopener noreferrer" class="text-brand-700 dark:text-brand-400 text-sm font-semibold hover:underline break-all">${esc(link)}</a></div>`:''}
 `;
 openModal('bioModal');
}
// The tabs this single page serves, and the clean URL path each one lives at. "home" is the root ("/");
// every other tab gets a real path (e.g. "/events") instead of a "/#tab" hash, so the address bar, bookmarks,
// shared links and back/forward all restore the right page. vercel.json rewrites these paths to index.html.
// Restore the address after the 404 page's safety-net redirect (see public/404.html): "/?redirect=/others/credits"
// becomes "/others/credits" again. Only a plain same-site path is accepted, never another site.
{const wanted=new URLSearchParams(window.location.search).get('redirect');if(wanted&&/^\/[a-z]+(\/[a-z]+)?\/?$/.test(wanted))window.history.replaceState(null,'',wanted);}
const tabPaths=['home','events','notices','cabinet','alumni','about','contact','others'];
// The Notices tab is called Updates on the site: its address is /updates (the old /notices address still opens it).
const tabSlugs={notices:'updates'};
// Others has two content pages (/others/projects, /others/credits); Suggestion, Feedback and Contact also live
// in the Others menu, so their addresses are /others/<name>.
const othersSubs=['projects','researches','credits'];
const othersTabs=['contact'];
// Suggestion and Feedback are two forms inside the Contact page. Old links to them still work and open Contact with that form showing.
const contactForms=['suggestion','feedback'];
function showContactForm(which){
 if(!contactForms.includes(which))which='suggestion';state.contactForm=which;
 for(const f of contactForms){const panel=$('contactPanel-'+f),btn=$('contactBtn-'+f);if(panel)panel.hidden=f!==which;if(btn)btn.setAttribute('aria-pressed',String(f===which));}
}
function pathForTab(tab,sub){return tab==='home'?'/':tabSlugs[tab]?'/'+tabSlugs[tab]:othersTabs.includes(tab)?'/others/'+tab:tab==='others'?'/others/'+(['credits','researches'].includes(sub)?sub:'projects'):'/'+tab;}
function applyOthers(sub){
 if(!othersSubs.includes(sub))sub='projects';state.othersSub=sub;
 const panels={projects:'othersProjects',researches:'othersResearches',credits:'othersCredits'};
 for(const [k,id] of Object.entries(panels))if($(id))$(id).hidden=sub!==k;
 const titles={projects:['Projects','What our members have built.'],researches:['Researches','Research by our faculty and members. Open any one for its full page and photos.'],credits:['Credits','The people who designed, built and maintain this website.']};
 if($('othersTitle'))$('othersTitle').textContent=titles[sub][0];
 if($('othersSubtitle'))$('othersSubtitle').textContent=titles[sub][1];
}
function applyTab(tab,sub){
 if(tab==='others')applyOthers(sub);
 document.querySelectorAll('.tab-content').forEach(e=>e.classList.toggle('active',e.id==='tab-'+tab));
 // The Others menu button stays lit for every page inside it (Projects, Credits, Suggestion, Feedback, Contact).
 const inOthers=tab==='others'||tab==='research'||othersTabs.includes(tab);
 document.querySelectorAll('.nav-btn').forEach(b=>{const on=b.dataset.target===tab||(tab==='event'&&b.dataset.target==='events')||(inOthers&&b.dataset.target==='others');b.classList.toggle('active',on);b.setAttribute('aria-current',on?'page':'false');});
 const current=tab==='others'?state.othersSub:tab;
 if(tab==='notices')markUpdatesSeen();
 document.querySelectorAll('#mobileMenu .mm-link[data-target]').forEach(b=>{const on=b.dataset.target===current;b.classList.toggle('active',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
 document.querySelectorAll('[data-others-item]').forEach(b=>{if(b.dataset.othersItem===current)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
}
function switchTab(tab,sub){
 if(contactForms.includes(tab)){showContactForm(tab);tab='contact';}
 document.title='SE Society NTU';applyTab(tab,sub);
 $('mobileMenu').classList.add('hidden');document.body.style.overflow='';$('menuToggle').setAttribute('aria-expanded','false');window.scrollTo({top:0,behavior:'smooth'});
 // Push tab changes to history so the phone's native back button (and our
 // floating Back FAB) can navigate between tabs the way users expect, and
 // so the URL itself always reflects the open tab.
 const path=pathForTab(tab,state.othersSub);
 if(window.location.pathname!==path)history.pushState({tab,sub:state.othersSub},'',path);
}
function toggleMobileMenu(){const menu=$('mobileMenu');menu.classList.toggle('hidden');const open=!menu.classList.contains('hidden');$('menuToggle').setAttribute('aria-expanded',String(open));document.body.style.overflow=open?'hidden':'';}
// Dark mode toggle removed per owner request — site always stays in light mode.
// Mobile floating-action buttons: Back (uses history), Top (scrolls up).
// Back falls back to Home tab if there's no tab history (e.g. deep-linked).
function goBack(){if(history.state?.tab&&history.state.tab!=='home'){window.history.back();}else{switchTab('home');}}
function scrollToTop(){window.scrollTo({top:0,behavior:'smooth'});}
// Work out which tab a URL path points at: "/events" -> "events", "/" (or
// anything we don't recognise, e.g. a stray trailing slash) -> "home".
function routeFromPath(pathname){const parts=pathname.replace(/^\/+|\/+$/g,'').split('/');
 const old=contactForms.includes(parts[0])?parts[0]:parts[0]==='others'&&contactForms.includes(parts[1])?parts[1]:'';
 if(old){showContactForm(old);return {tab:'contact',sub:'projects'};}
 if(parts[0]==='researches'&&parts[1])return {tab:'research',sub:'researches',researchId:decodeURIComponent(parts[1])};
 if(parts[0]==='events'&&parts[1])return {tab:'event',sub:'projects',eventId:decodeURIComponent(parts[1])};
 if(parts[0]==='others'&&othersTabs.includes(parts[1]))return {tab:parts[1],sub:'projects'};
 const tab=parts[0]==='updates'?'notices':tabPaths.includes(parts[0])?parts[0]:'home';return {tab,sub:tab==='others'&&['credits','researches'].includes(parts[1])?parts[1]:'projects'};}
// Switch between Projects and Credits without scrolling the page back to the top.
function switchOthers(sub){applyOthers(sub);const path=pathForTab('others',state.othersSub);if(window.location.pathname!==path)history.pushState({tab:'others',sub:state.othersSub},'',path);}
// Listen for popstate so when the user hits the phone's native Back button
// (or our floating Back button) we restore the previous tab instead of
// leaving the site entirely on the first back press. Reads the URL itself
// (not just history.state) so it also works after a manual address-bar edit.
window.addEventListener('popstate',()=>{const r=routeFromPath(window.location.pathname);if(r.tab==='event'){state.eventId=r.eventId;renderEventPage();}else if(r.tab==='research'){state.researchId=r.researchId;renderResearchPage();}else document.title='SE Society NTU';applyTab(r.tab,r.sub);window.scrollTo({top:0,behavior:'smooth'});});
// On first load, open directly on whichever tab the URL points at — so
// sharing, bookmarking or refreshing on e.g. /about lands on that page
// instead of always resetting to Home. replaceState seeds history.state
// so the first "back" press (and the floating Back FAB) behave correctly.
{const r=routeFromPath(window.location.pathname);if(r.tab==='event'){state.eventId=r.eventId;applyTab('event');}else if(r.tab==='research'){state.researchId=r.researchId;applyTab('research');}else{applyTab(r.tab,r.sub);history.replaceState({tab:r.tab,sub:r.sub},'',pathForTab(r.tab,r.sub));}}
// Show the "scroll to top" FAB only after the user has scrolled down.
window.addEventListener('scroll',()=>{const fab=document.querySelector('.fab-top');if(!fab)return;fab.classList.toggle('is-visible',window.scrollY>400);},{passive:true});
function filterEvents(type){state.eventFilter=type;renderEvents();for(const [id,name]of Object.entries({btnEvtAll:'all',btnEvtUpcoming:'upcoming',btnEvtPast:'past'})){const b=$(id);if(!b)continue;const on=type===name;b.setAttribute('aria-pressed',String(on));b.className='px-4 py-2 rounded-lg '+(on?'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow':'text-slate-600 dark:text-slate-400');}}
// Others dropdown: click toggles it (hover and keyboard focus also open it through CSS); clicking elsewhere or Escape closes it.
function toggleOthersMenu(e){e?.stopPropagation();const m=$('othersMenu');if(!m)return;const open=!m.classList.contains('open');m.classList.toggle('open',open);m.querySelector('[aria-haspopup]')?.setAttribute('aria-expanded',String(open));}
function closeOthersMenu(){const m=$('othersMenu');if(!m)return;m.classList.remove('open');m.querySelector('[aria-haspopup]')?.setAttribute('aria-expanded','false');}
document.addEventListener('click',e=>{if(!e.target.closest('#othersMenu')||e.target.closest('[data-others-item]'))closeOthersMenu();});
Object.assign(window,{filterEventCategory,showContactForm,openAlert,openResearch,copyResearchLink,switchTab,switchOthers,toggleOthersMenu,closeOthersMenu,toggleMobileMenu,filterEvents,searchNotices:renderNotices,loadCabinet,openModal,closeModal,showToast,goBack,scrollToTop,openBioModal,openLeader,openCredit,openEventPage,copyEventLink});
document.addEventListener('click',e=>{
 // Close any open modal when clicking on the dark overlay (not the card itself).
 const openModalEl=[...document.querySelectorAll('[aria-modal="true"]')].find(m=>!m.classList.contains('hidden'));
 if(openModalEl&&e.target===openModalEl){closeModal(openModalEl.id);return;}
 const blog=e.target.closest('[data-blog]'),photo=e.target.closest('[data-photo]');
 if(blog){const b=content('posts').find(b=>b.id===blog.dataset.blog);$('blogModalContent').innerHTML=`<h2 class="text-2xl font-bold pr-8">${esc(b.title)}</h2><p class="text-sm my-4">By ${esc(b.author)}</p><p class="whitespace-pre-wrap">${esc(b.body)}</p>`;openModal('blogModal');}
 if(photo&&photo.dataset.photo){$('lightboxImg').src=photo.dataset.photo;openModal('lightboxModal');}
});
document.addEventListener('keydown',e=>{const modal=[...document.querySelectorAll('[aria-modal="true"]')].find(m=>!m.classList.contains('hidden'));if(e.key==='Escape'){closeOthersMenu();if(modal)closeModal(modal.id);$('mobileMenu').classList.add('hidden');$('menuToggle').setAttribute('aria-expanded','false');}if(e.key==='Tab'&&modal){const elements=[...modal.querySelectorAll('button,a,input,select,textarea')].filter(n=>!n.disabled),first=elements[0],last=elements.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}});
const containers={events:'eventsGrid',posts:'blogGrid',notices:'noticeContainer',cabinet:'generalBodyGrid',gallery:'galleryGrid',alumni:'alumniGrid',featured:'featuredPanel',projects:'projectsGrid',credits:'creditsList',feedback:'feedbackGrid'};
for(const kind of kinds){const button=document.createElement('button');button.className='secondary-button load-more';button.textContent='Load more '+kind;button.hidden=true;button.id='more-'+kind;const fallback=$(containers[kind])||$('featuredPanel');if(fallback)fallback.after(button);button.onclick=async()=>{button.disabled=true;try{const page=await api('public',{kind,cursor:state.cursors[kind]});const known=new Set(state.content[kind].map(i=>i.id));state.content[kind].push(...page.items.filter(i=>!known.has(i.id)));state.cursors[kind]=page.nextCursor;button.hidden=!page.nextCursor;render();}catch(e){showToast(e.message);}finally{button.disabled=false;}};}
function wireForm(id,kind,body){const form=$(id);if(!form)return;/* form may be absent on this page — skip wiring instead of crashing */
let pending=false,key=null;form.addEventListener('input',()=>{if(!pending)key=null;});form.onsubmit=async e=>{e.preventDefault();if(pending||!state.live)return;pending=true;key||=crypto.randomUUID();const button=form.querySelector('button[type="submit"]'),status=form.querySelector('.form-status');if(button)button.disabled=true;if(status)status.textContent='Saving…';try{await api('submission',{kind,method:'POST',authenticated:false,body:body(form),key});form.reset();key=null;if(status)status.textContent=kind==='alumni'?'Application saved for review. Your profile is not public until approved.':kind==='feedback'?'Thank you. Your feedback is saved and will only appear on the website after the team approves it.':kind==='suggestion'?'Thanks! Your suggestion has been sent to the team. We will reply by email if we need more details.':'Saved to the society inbox. Thank you.';}catch(error){if(status)status.textContent=error.message;}finally{pending=false;if(button)button.disabled=false;}};}
wireForm('suggestionForm','suggestion',()=>{const cat=$('sugCategory');return {category:cat?cat.value:'general',name:$('sugName')?.value||'',email:$('sugEmail')?.value||'',message:$('sugMessage')?.value||'',website:$('sugWebsite')?.value||''};});
wireForm('contactForm','contact',form=>({name:form.querySelector('input[type="text"]').value,email:form.querySelector('input[type="email"]').value,message:form.querySelector('textarea').value,website:$('contactWebsite')?.value||''}));
wireForm('feedbackForm','feedback',()=>({name:$('fbName').value,role:$('fbRole').value,message:$('fbMessage').value,rating:$('fbRating').value,consent:$('fbConsent').checked,website:$('fbWebsite').value}));
wireForm('alumniForm','alumni',()=>({name:$('almName').value,batch:$('almBatch').value,role:$('almRole').value,linkedin:$('almLinkedIn').value,email:$('almEmail').value,website:$('almWebsite').value,consent:$('alumniConsent').checked}));
render();

// so a single failing endpoint doesn't block the others. IMPORTANT: if a
// request fails we keep the existing sample content for that kind instead of
// wiping it to an empty array — otherwise visitors see "Nothing published
// here yet." when the backend is just slow, not broken.
//
// Retry: each public read gets up to 2 attempts (initial + 1 retry). This
// covers transient cold-start timeouts on Vercel serverless + Firebase.
async function fetchPublic(kind){
 for(let attempt=0;attempt<2;attempt++){
  try{return await api('public',{kind,timeoutMs:12000});}
  catch(e){if(attempt===1)return null;/* keep sample content on 2nd failure */}
 }
 return null;
}
try{
 const settingsReq=fetchPublic('settings');
 const kindReqs=kinds.map(kind=>fetchPublic(kind));
 const [settingsResult,...kindResults]=await Promise.all([settingsReq,...kindReqs]);
 if(settingsResult){
  const settings=settingsResult.data;state.session=settings?.currentSession||'2026-2027';state.settings=settings;
  applySitePhotos(settings);applySiteTheme(settings?.texts);try{localStorage.setItem(PHOTO_CACHE,JSON.stringify(settings?.photos||{}));localStorage.setItem(THEME_CACHE,JSON.stringify({navColor:settings?.texts?.navColor||'',siteAnimations:settings?.texts?.siteAnimations||''}));}catch{}
  {const t=settings?.texts||{};const n=$('contactPersonName'),r=$('contactPersonRole');if(n)n.textContent=t.contactName||'';if(r)r.textContent=t.contactRole||'';}
  const grid=$('aboutInfraGrid');if(grid){grid.querySelectorAll('[data-extra-tile]').forEach(n=>n.remove());[4,5,6].forEach(n=>{const p=settings?.photos?.['campus'+n];const u=p?.url&&safeImage(p.url);if(!u)return;const d=document.createElement('div');d.dataset.extraTile='1';d.dataset.photoTile='';d.className='group relative rounded-2xl overflow-hidden shadow-md border border-slate-200 dark:border-slate-800';const im=document.createElement('img');im.src=u;im.alt=p.alt||'Campus photo';im.loading='lazy';im.className='w-full h-64 sm:h-72 object-cover group-hover:scale-105 transition duration-300';d.append(im);grid.append(d);});}
  const infra=$('aboutInfra');if(infra)infra.hidden=!infra.querySelector('[data-photo-tile]:not([hidden])');
 }
 kinds.forEach((kind,i)=>{const result=kindResults[i];if(result&&Array.isArray(result.items)){state.content[kind]=(result.items.length||!showSeedData||kind==='posts')?result.items:structuredClone(seedContent[kind]||[]);state.seeded[kind]=showSeedData&&kind!=='posts'&&!result.items.length&&(seedContent[kind]||[]).length>0;state.cursors[kind]=result.nextCursor;$('more-'+kind).hidden=!result.nextCursor;}});
 // Auto-load ALL cabinet pages so all 25+ members show at once (no "Load more" button).
 if(state.cursors['cabinet']){
  let cursor=state.cursors['cabinet'];
  while(cursor){
   try{
    const more=await api('public',{kind:'cabinet',cursor,timeoutMs:12000});
    const known=new Set(state.content['cabinet'].map(i=>i.id));
    state.content['cabinet'].push(...more.items.filter(i=>!known.has(i.id)));
    cursor=more.nextCursor;
   }catch{break;}
  }
  state.cursors['cabinet']=null;
  const mb=$('more-cabinet');if(mb)mb.hidden=true;
 }
 state.live=true;$('cabinetSessionSelect').value=state.session;render();initCabinetReveal();document.querySelectorAll('button[type="submit"]').forEach(b=>b.disabled=false);
 const ds=$('data-status');if(ds) ds.textContent='Society content is connected.';
}catch{
 const ds=$('data-status');if(ds) ds.textContent='Website preview — showing sample content while the database connection is being configured. Submissions are currently unavailable.';
 kinds.forEach(k=>{state.seeded[k]=showSeedData&&k!=='posts'&&(seedContent[k]||[]).length>0;});markSeeds();
}
hideBrandLoader();
