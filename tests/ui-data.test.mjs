import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { sampleContent } from '../client/sample.js';
import { fields,kinds,settingFields,settingTextFields,featuredGroups } from '../shared/content-schema.js';
import { escapeHTML,safeImage,safeLinkedIn,safeLink,safeImageList } from '../client/api.js';
const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
async function home(api){
 const dom=new JSDOM(readFileSync('index.html','utf8'),{url:'https://society.example'});dom.window.scrollTo=()=>{};
 const source=readFileSync('client/home.js','utf8').replace(/^import .*;\n/gm,'');
 // Track timers created by the homepage module (brand-loader timeout, slideshow
 // auto-rotate interval…) and clear them after the run — otherwise an infinite
 // slideshow interval keeps the test process's event loop alive forever.
 const timers=new Set();
 const track=fn=>(...args)=>{const id=fn(...args);timers.add(id);return id;};
 try{
  await new AsyncFunction('document','window','api','esc','safeImage','safeLinkedIn','safeLink','safeImageList','sampleContent','kinds','featuredGroups','setInterval','clearInterval','setTimeout','clearTimeout','history',source)(dom.window.document,dom.window,api,escapeHTML,safeImage,safeLinkedIn,safeLink,safeImageList,structuredClone(sampleContent),kinds,featuredGroups,track(setInterval),clearInterval,track(setTimeout),clearTimeout,dom.window.history);
 }finally{
  for(const id of timers)clearInterval(id);
 }
 return dom;
}
test('homepage loads API data, enables forms and updates photo slots',async()=>{
 const dom=await home(async(action,{kind})=>kind==='settings'?{data:{currentSession:'2026-2027',photos:{hero:{url:'https://images.unsplash.com/test',alt:'Actual society photo'}}},version:1}:{items:[],nextCursor:null});
 const d=dom.window.document;
 // Connection feedback now lives in the brand loader (fades out once live data is ready).
 assert.ok(d.getElementById('brand-loader').classList.contains('hidden-loader'));
 assert.equal(d.querySelector('[data-site-photo=hero]').alt,'Actual society photo');assert.equal(d.querySelector('#contactForm button[type=submit]').disabled,false);assert.match(d.getElementById('eventsGrid').textContent,/Nothing published/);
 dom.window.toggleMobileMenu();assert.equal(d.getElementById('menuToggle').getAttribute('aria-expanded'),'true');dom.window.switchTab('events');assert.equal(d.getElementById('menuToggle').getAttribute('aria-expanded'),'false');assert.ok(d.getElementById('tab-events').classList.contains('active'));dom.window.close();
});
test('backend failure keeps sample content visible and reports submission failures accurately',async()=>{
 const dom=await home(async()=>{throw new Error('outage');});const d=dom.window.document;
 // The brand loader clears even on outage and the sample events stay on screen.
 assert.ok(d.getElementById('brand-loader').classList.contains('hidden-loader'));
 assert.match(d.getElementById('eventsGrid').textContent,/NTU Annual Hackathon 2026/);
 // Forms stay usable; the server remains the authority, so a submit surfaces the API failure.
 const form=d.getElementById('contactForm');form.querySelector('input[type=text]').value='Member';form.querySelector('input[type=email]').value='member@example.com';form.querySelector('textarea').value='Please share the event details.';
 await form.onsubmit({preventDefault(){}});assert.equal(form.querySelector('.form-status').textContent,'outage');
 dom.window.close();
});
test('stored content cannot create HTML elements or executable hyperlinks',async()=>{
 const dom=await home(async(action,{kind})=>kind==='settings'?{data:null,version:0}:{items:kind==='notices'?[{id:'x',data:{title:'<img src=x onerror=alert(1)>',category:'News',description:'<script>alert(1)</script>'}}]:kind==='alumni'?[{id:'a',data:{title:'Member',linkedin:'javascript:alert(1)'}}]:[],nextCursor:null});
 const d=dom.window.document;assert.equal(d.querySelectorAll('#noticeContainer img, #noticeContainer script, #alumniGrid a').length,0);assert.match(d.getElementById('noticeContainer').textContent,/<img/);dom.window.close();
});
test('contact form waits for API success and reports persistence failure accurately',async()=>{
 let write;const dom=await home(async(action,options)=>{if(action==='submission'){write=options;throw Error('Service unavailable');}return options.kind==='settings'?{data:null,version:0}:{items:[],nextCursor:null};});
 const d=dom.window.document,form=d.getElementById('contactForm');form.querySelector('input[type=text]').value='Member';form.querySelector('input[type=email]').value='member@example.com';form.querySelector('textarea').value='Please share the event details.';
 await form.onsubmit({preventDefault(){}});assert.equal(write.kind,'contact');assert.equal(write.authenticated,true);assert.ok(write.key);assert.equal(form.querySelector('.form-status').textContent,'Service unavailable');assert.equal(form.querySelector('input[type=text]').value,'Member');dom.window.close();
});
test('admin photo editor saves all photo slots, HOD and Convenier text, and server version',async()=>{
 const dom=new JSDOM(readFileSync('admin.html','utf8'));const d=dom.window.document;let save;
 const api=async(action,options)=>{if(action==='me')return {role:'admin'};if(action==='settings-read')return {data:null,version:3};if(action==='settings'){save=options.body;return {version:4};}return {items:[],nextCursor:null};};
 const source=readFileSync('client/admin.js','utf8').replace(/^import .*;\n/gm,'');
 await new AsyncFunction('document','api','safeImage','fields','kinds','settingFields','settingTextFields','featuredGroups',source)(d,api,safeImage,fields,kinds,settingFields,settingTextFields,featuredGroups);
 assert.equal(d.getElementById('admin-panel').hidden,false);await d.querySelector('[data-panel=photos-panel]').onclick();
 d.getElementById('site-hero-url').value='https://images.unsplash.com/actual';d.getElementById('site-hero-alt').value='Society team';
 // HOD + Convenier text fields exist alongside the photos and must be filled before submit.
 d.getElementById('text-hodName').value='Dr. Test';d.getElementById('text-hodTitle').value='HOD';d.getElementById('text-hodMessage').value='Welcome';
 d.getElementById('text-convenierName').value='Mr. Conv';d.getElementById('text-convenierTitle').value='Convenier';d.getElementById('text-convenierMessage').value='Hi all';
 d.getElementById('photos-form').onsubmit({preventDefault(){}});await new Promise(setImmediate);
 assert.equal(save.version,3);assert.equal(save.data.photos.hero.alt,'Society team');assert.equal(Object.keys(save.data.photos).length,6);
 assert.equal(save.data.texts.hodName,'Dr. Test');assert.equal(save.data.texts.hodTitle,'HOD');
 assert.equal(save.data.texts.convenierName,'Mr. Conv');assert.equal(save.data.texts.convenierTitle,'Convenier');
 assert.match(d.getElementById('admin-status').textContent,/saved/);dom.window.close();
});

test('admin date picker and explicit publish save public visibility with useful confirmation',async()=>{
 const dom=new JSDOM(readFileSync('admin.html','utf8'));const d=dom.window.document;let saved;
 const api=async(action,options)=>{if(action==='me')return {role:'admin',uploadsEnabled:false};if(action==='content'){saved=options.body;return {id:'saved',version:1};}return {items:[],nextCursor:null};};
 const source=readFileSync('client/admin.js','utf8').replace(/^import .*;\n/gm,'');
 await new AsyncFunction('document','api','safeImage','fields','kinds','settingFields',source)(d,api,safeImage,fields,kinds,settingFields);
 assert.equal(d.getElementById('field-date').type,'date');
 d.getElementById('field-title').value='Society workshop';d.getElementById('field-date').value='2026-10-20';
 d.getElementById('content-form').onsubmit({preventDefault(){},submitter:d.querySelector('[data-publish]')});await new Promise(setImmediate);
 assert.equal(saved.content.status,'published');assert.equal(saved.content.data.date,'2026-10-20');
 assert.match(d.getElementById('admin-status').textContent,/Published and saved/);
 assert.equal(d.querySelector('input[type=file]').disabled,true);dom.window.close();
});

test('event dates normalize day-first input and reject impossible dates with a clear error',async()=>{
 const {validateContent}=await import('../server/schema.mjs');
 const event={kind:'events',status:'published',data:{title:'Workshop',date:'22-09-2026'}};
 assert.equal(validateContent(event).data.date,'2026-09-22');
 assert.throws(()=>validateContent({...event,data:{...event.data,date:'31-02-2026'}}),/valid event date/);
});

test('events with a registration link render safe Apply buttons and full (uncropped) slideshow photos',async()=>{
 const items=[
  {id:'1',data:{title:'Cyberpulse',date:'2026-11-30',location:'MP Hall',description:'AI in Cybersecurity',image:'https://images.unsplash.com/photo-1',alt:'Event poster',link:'https://forms.gle/apply'}},
  {id:'2',data:{title:'Evil Event',date:'2026-11-30',location:'Lab',description:'x',image:'',alt:'',link:'javascript:alert(1)'}}
 ];
 const dom=await home(async(action,{kind})=>kind==='settings'?{data:null,version:0}:kind==='events'?{items,nextCursor:null}:{items:[],nextCursor:null});
 const d=dom.window.document;
 // Card grid: exactly one Apply link (the javascript: one is dropped), clicking it must not open the modal.
 const grid=d.getElementById('eventsGrid');
 const applyLinks=grid.querySelectorAll('a[target="_blank"]');
 assert.equal(applyLinks.length,1);
 assert.equal(applyLinks[0].href,'https://forms.gle/apply');
 applyLinks[0].click();
 assert.ok(d.getElementById('bioModal').classList.contains('hidden'));
 // Slideshow: photo rendered in full with object-contain (no giant crop) plus its Apply link.
 const track=d.getElementById('slideshowTrack');
 assert.ok(track.querySelector('img.object-contain'));
 assert.equal(track.querySelectorAll('a[target="_blank"]').length,1);
 assert.equal(track.querySelector('a[target="_blank"]').href,'https://forms.gle/apply');
 // Every slide must clip its own scaled blurred backdrop: without per-slide
 // overflow-hidden the 1.15x backdrop bleeds into the neighbouring slide and
 // paints another event's colors at the band edges.
 for(const slide of track.children)assert.ok(slide.className.includes('overflow-hidden'));
 dom.window.close();
});

test('event details modal shows the Apply Now button for events with a valid link',async()=>{
 const items=[{id:'1',data:{title:'Workshop',date:'2026-11-30',location:'Lab 03',description:'Details',image:'',alt:'',link:'https://www.eventbrite.com/e/test'}}];
 const dom=await home(async(action,{kind})=>kind==='settings'?{data:null,version:0}:kind==='events'?{items,nextCursor:null}:{items:[],nextCursor:null});
 const d=dom.window.document;
 d.querySelector('[data-event-id="1"]').click();
 assert.ok(!d.getElementById('bioModal').classList.contains('hidden'));
 const apply=d.querySelector('#bioModalContent a[target="_blank"]');
 assert.ok(apply);
 assert.equal(apply.href,'https://www.eventbrite.com/e/test');
 dom.window.close();
});

test('event photos render as card thumbnails and a modal gallery; unsafe URLs are dropped',async()=>{
 const items=[{id:'1',data:{title:'Cyberpulse',date:'2026-12-01',location:'MP Hall',description:'AI in Cybersecurity',image:'https://images.unsplash.com/poster',alt:'Event poster',
  photos:'https://images.unsplash.com/p1, javascript:alert(1), https://images.unsplash.com/p2, https://images.unsplash.com/p3, https://images.unsplash.com/p4, https://images.unsplash.com/p5'}}];
 const dom=await home(async(action,{kind})=>kind==='settings'?{data:null,version:0}:kind==='events'?{items,nextCursor:null}:{items:[],nextCursor:null});
 const d=dom.window.document;
 // Card: 4 thumbnails (+N chip) from 6 URLs — the javascript: one is dropped (5 safe).
 const card=d.querySelector('[data-event-id="1"]');
 const thumbs=card.querySelectorAll('[data-photo]');
 assert.equal(thumbs.length,4);
 assert.match(card.textContent,/\+1/); // 5 safe photos − 4 shown
 // Thumbnail click opens the lightbox, NOT the details modal.
 thumbs[0].click();
 assert.ok(!d.getElementById('lightboxModal').classList.contains('hidden'));
 assert.ok(d.getElementById('bioModal').classList.contains('hidden'));
 assert.equal(d.getElementById('lightboxImg').src,'https://images.unsplash.com/p1');
 // Details modal: full gallery with every safe photo.
 d.getElementById('lightboxModal').querySelector('button').click(); // close lightbox
 card.click();
 const gallery=d.querySelectorAll('#bioModalContent [data-photo]');
 assert.equal(gallery.length,5);
 assert.ok(d.querySelector('#bioModalContent p')?.textContent.match(/Event Photos/)||d.getElementById('bioModalContent').textContent.includes('Event Photos'));
 // Stacking: the lightbox must paint ABOVE the details modal (both fixed), so a
 // photo tapped inside the modal gallery opens on top — z-[60] vs z-50.
 gallery[0].click();
 assert.ok(!d.getElementById('lightboxModal').classList.contains('hidden'));
 assert.ok(!d.getElementById('bioModal').classList.contains('hidden'));
 assert.ok(d.getElementById('lightboxModal').className.includes('z-[60]'));
 assert.ok(d.getElementById('bioModal').className.includes('z-50'));
 dom.window.close();
});

test('admin-set event status drives the Upcoming / Past Highlights tabs and card badges',async()=>{
 const items=[
  {id:'1',data:{title:'Future but marked past',date:'2027-06-01',status:'past'}},
  {id:'2',data:{title:'Old but marked upcoming',date:'2024-01-01',status:'upcoming'}},
  {id:'3',data:{title:'Legacy event derives from date',date:'2024-01-01'}}
 ];
 const dom=await home(async(action,{kind})=>kind==='settings'?{data:null,version:0}:kind==='events'?{items,nextCursor:null}:{items:[],nextCursor:null});
 const d=dom.window.document;
 const grid=()=>d.getElementById('eventsGrid').textContent;
 const filter=t=>dom.window.filterEvents(t);
 // All tab: every event visible, each with its status badge.
 filter('all');
 assert.ok(grid().includes('Future but marked past')&&grid().includes('Old but marked upcoming')&&grid().includes('Legacy event derives from date'));
 assert.ok(grid().includes('Upcoming')&&grid().includes('Past'));
 // Admin-set status wins over the date on both tabs; events without a status
 // (saved before the field existed) still derive it from their date.
 filter('upcoming');
 assert.ok(grid().includes('Old but marked upcoming')&&!grid().includes('Future but marked past')&&!grid().includes('Legacy event derives from date'));
 filter('past');
 assert.ok(grid().includes('Future but marked past')&&grid().includes('Legacy event derives from date')&&!grid().includes('Old but marked upcoming'));
 dom.window.close();
});
