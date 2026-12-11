import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { seedContent } from '../client/seed-data.js';
const seedFlag={on:false};
import { sampleContent } from '../client/sample.js';
import { fields,kinds,orderedKinds,settingFields,settingTextFields,featuredGroups,eventCategories,cabinetGenders } from '../shared/content-schema.js';
import { escapeHTML,safeImage,safeLinkedIn,safeLink,safeImageList } from '../client/api.js';
const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
// Event dates relative to today: +30 days is safely upcoming, −7 days safely past,
// so the tests never break as the calendar moves.
const inDays=n=>new Date(Date.now()+n*864e5).toISOString().slice(0,10);
async function home(api){
 const dom=new JSDOM(readFileSync('index.html','utf8'),{url:'https://society.example'});dom.window.scrollTo=()=>{};
 const source=readFileSync('client/home.js','utf8').replace(/^import .*;\n/gm,'');
 // Track timers created by the homepage module (brand-loader timeout, slideshow
 // auto-rotate interval…) and clear them after the run — otherwise an infinite
 // slideshow interval keeps the test process's event loop alive forever.
 const timers=new Set();
 const track=fn=>(...args)=>{const id=fn(...args);timers.add(id);return id;};
 try{
  await new AsyncFunction('document','window','api','esc','safeImage','safeLinkedIn','safeLink','safeImageList','sampleContent','kinds','featuredGroups','eventCategories','seedContent','showSeedData','setInterval','clearInterval','setTimeout','clearTimeout','history',source)(dom.window.document,dom.window,api,escapeHTML,safeImage,safeLinkedIn,safeLink,safeImageList,structuredClone(sampleContent),kinds,featuredGroups,eventCategories,seedContent,seedFlag.on,track(setInterval),clearInterval,track(setTimeout),clearTimeout,dom.window.history);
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
 assert.match(d.getElementById('eventsGrid').textContent,/Freelancing and AI Summit 2026/);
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
 await form.onsubmit({preventDefault(){}});assert.equal(write.kind,'contact');assert.equal(write.authenticated,false);assert.ok(write.key);assert.equal(form.querySelector('.form-status').textContent,'Service unavailable');assert.equal(form.querySelector('input[type=text]').value,'Member');dom.window.close();
});
test('admin photo editor saves all photo slots, HOD and Convener text, and server version',async()=>{
 const dom=new JSDOM(readFileSync('admin.html','utf8'));const d=dom.window.document;let save;
 const api=async(action,options)=>{if(action==='me')return {role:'admin'};if(action==='settings-read')return {data:null,version:3};if(action==='settings'){save=options.body;return {version:4};}return {items:[],nextCursor:null};};
 const source=readFileSync('client/admin.js','utf8').replace(/^import .*;\n/gm,'');
 await new AsyncFunction('document','api','safeImage','fields','kinds','orderedKinds','settingFields','settingTextFields','featuredGroups','eventCategories','cabinetGenders',source)(d,api,safeImage,fields,kinds,orderedKinds,settingFields,settingTextFields,featuredGroups,eventCategories,cabinetGenders);
 assert.equal(d.getElementById('admin-panel').hidden,false);await d.querySelector('[data-panel=photos-panel]').onclick();
 d.getElementById('site-hero-url').value='https://images.unsplash.com/actual';d.getElementById('site-hero-alt').value='Society team';
 // HOD + Convener text fields exist alongside the photos and must be filled before submit.
 d.getElementById('text-hodName').value='Dr. Test';d.getElementById('text-hodTitle').value='HOD';d.getElementById('text-hodMessage').value='Welcome';
 d.getElementById('text-convenierName').value='Mr. Conv';d.getElementById('text-convenierTitle').value='Convener';d.getElementById('text-convenierMessage').value='Hi all';
 d.getElementById('photos-form').onsubmit({preventDefault(){}});await new Promise(setImmediate);
 assert.equal(save.version,3);assert.equal(save.data.photos.hero.alt,'Society team');assert.equal(Object.keys(save.data.photos).length,Object.keys(settingFields).length);
 assert.equal(save.data.texts.hodName,'Dr. Test');assert.equal(save.data.texts.hodTitle,'HOD');
 assert.equal(save.data.texts.convenierName,'Mr. Conv');assert.equal(save.data.texts.convenierTitle,'Convener');
 assert.match(d.getElementById('admin-status').textContent,/saved/);dom.window.close();
});

test('admin date picker and explicit publish save public visibility with useful confirmation',async()=>{
 const dom=new JSDOM(readFileSync('admin.html','utf8'));const d=dom.window.document;let saved;
 const api=async(action,options)=>{if(action==='me')return {role:'admin',uploadsEnabled:false};if(action==='content'){saved=options.body;return {id:'saved',version:1};}return {items:[],nextCursor:null};};
 const source=readFileSync('client/admin.js','utf8').replace(/^import .*;\n/gm,'');
 await new AsyncFunction('document','api','safeImage','fields','kinds','orderedKinds','settingFields','eventCategories','cabinetGenders',source)(d,api,safeImage,fields,kinds,orderedKinds,settingFields,eventCategories,cabinetGenders);
 assert.equal(d.getElementById('field-date').type,'date');
 assert.equal(d.getElementById('field-applyDeadline').type,'date');
 d.getElementById('field-title').value='Society workshop';d.getElementById('field-date').value='2026-10-20';
 d.getElementById('field-applyDeadline').value='2026-10-18';
 d.getElementById('content-form').onsubmit({preventDefault(){},submitter:d.querySelector('[data-publish]')});await new Promise(setImmediate);
 assert.equal(saved.content.status,'published');assert.equal(saved.content.data.date,'2026-10-20');
 assert.equal(saved.content.data.applyDeadline,'2026-10-18');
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
  {id:'1',data:{title:'Cyberpulse',date:inDays(30),location:'MP Hall',description:'AI in Cybersecurity',image:'https://images.unsplash.com/photo-1',alt:'Event poster',link:'https://forms.gle/apply'}},
  {id:'2',data:{title:'Evil Event',date:inDays(30),location:'Lab',description:'x',image:'',alt:'',link:'javascript:alert(1)'}}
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

test('past events never show an Apply Now button (grid, slideshow or modal) and show a Done pill instead',async()=>{
 const items=[{id:'1',data:{title:'Bootcamp 2025',date:inDays(-7),location:'MP Hall',description:'A bootcamp that already happened',image:'https://images.unsplash.com/photo-1',alt:'Event photo',link:'https://forms.gle/old-apply'}}];
 const dom=await home(async(action,{kind})=>kind==='settings'?{data:null,version:0}:kind==='events'?{items,nextCursor:null}:{items:[],nextCursor:null});
 const d=dom.window.document;
 // Card grid: status chip flips to "Ended", the registration link is dropped
 // and a disabled "Done" pill takes its place.
 const card=d.querySelector('[data-event-id="1"]');
 assert.match(card.textContent,/Ended/);
 assert.equal(card.querySelectorAll('a[target="_blank"]').length,0);
 assert.match(card.textContent,/Done/);
 // Slideshow still shows the event (photos remain) — without an Apply button, with Done instead.
 const track=d.getElementById('slideshowTrack');
 assert.ok(track.querySelector('img.object-contain'));
 assert.equal(track.querySelectorAll('a[target="_blank"]').length,0);
 assert.match(track.textContent,/Done/);
 // Details modal: opens fine, shows no Apply link, shows Done instead.
 card.click();
 assert.ok(!d.getElementById('bioModal').classList.contains('hidden'));
 assert.equal(d.querySelectorAll('#bioModalContent a[target="_blank"]').length,0);
 assert.match(d.getElementById('bioModalContent').textContent,/Done/);
 dom.window.close();
});

test('an upcoming event stops showing Apply Now once its registration deadline passes',async()=>{
 const items=[
  {id:'1',data:{title:'Spring Bootcamp',date:inDays(20),location:'Lab 01',description:'Deadline still ahead',image:'',alt:'',link:'https://forms.gle/open',applyDeadline:inDays(10)}},
  {id:'2',data:{title:'Autumn Meetup',date:inDays(20),location:'MP Hall',description:'Deadline has passed',image:'',alt:'',link:'https://forms.gle/expired',applyDeadline:inDays(-1)}}
 ];
 const dom=await home(async(action,{kind})=>kind==='settings'?{data:null,version:0}:kind==='events'?{items,nextCursor:null}:{items:[],nextCursor:null});
 const d=dom.window.document;
 // Both events are still upcoming (their dates are ahead), but only the one
 // whose apply deadline has not passed keeps a working registration link.
 const grid=d.getElementById('eventsGrid');
 const links=[...grid.querySelectorAll('a[target="_blank"]')];
 assert.equal(links.length,1);
 assert.equal(links[0].href,'https://forms.gle/open');
 assert.match(d.querySelector('[data-event-id="2"]').textContent,/Upcoming/); // event itself is not "Ended"
 // Expired-deadline event: details modal opens fine but offers no Apply button.
 d.querySelector('[data-event-id="2"]').click();
 assert.ok(!d.getElementById('bioModal').classList.contains('hidden'));
 assert.equal(d.querySelectorAll('#bioModalContent a[target="_blank"]').length,0);
 dom.window.close();
});

test('event details modal shows the Apply Now button for events with a valid link',async()=>{
 const items=[{id:'1',data:{title:'Workshop',date:inDays(30),location:'Lab 03',description:'Details',image:'',alt:'',link:'https://www.eventbrite.com/e/test'}}];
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

test('event tabs: admin "past" wins, and an expired date always moves an event to Past',async()=>{
 const items=[
  {id:'1',data:{title:'Future but marked past',date:'2999-06-01',status:'past',category:'workshop'}},
  {id:'2',data:{title:'Expired but marked upcoming',date:'2024-01-01',status:'upcoming',category:'hackathon'}},
  {id:'3',data:{title:'Legacy event derives from date',date:'2024-01-01'}},
  {id:'4',data:{title:'Still to come',date:'2999-01-01',status:'upcoming',category:'workshop'}}
 ];
 const dom=await home(async(action,{kind})=>kind==='settings'?{data:null,version:0}:kind==='events'?{items,nextCursor:null}:{items:[],nextCursor:null});
 const d=dom.window.document;
 const grid=()=>d.getElementById('eventsGrid').textContent;
 const filter=t=>dom.window.filterEvents(t);
 filter('all');
 assert.ok(['Future but marked past','Expired but marked upcoming','Legacy event derives from date','Still to come'].every(t=>grid().includes(t)));
 assert.ok(grid().includes('Upcoming')&&grid().includes('Ended'));
 filter('upcoming');
 assert.ok(grid().includes('Still to come')&&!grid().includes('Future but marked past')&&!grid().includes('Expired but marked upcoming')&&!grid().includes('Legacy event derives from date'));
 assert.equal(d.getElementById('btnEvtUpcoming').getAttribute('aria-pressed'),'true');
 filter('past');
 assert.ok(['Future but marked past','Expired but marked upcoming','Legacy event derives from date'].every(t=>grid().includes(t))&&!grid().includes('Still to come'));
 // Category chips filter the grid on top of the tab.
 filter('all');
 const chips=[...d.querySelectorAll('#eventCategoryChips .event-chip')].map(b=>b.dataset.cat);
 assert.deepEqual(chips,['all','workshop','hackathon','other']);
 dom.window.filterEventCategory('workshop');
 assert.ok(grid().includes('Still to come')&&grid().includes('Future but marked past')&&!grid().includes('Expired but marked upcoming'));
 dom.window.close();
});

test('cabinet members without a photo get a gender-specific default avatar and a visible name',async()=>{
 const items=[
  {id:'m',data:{title:'Male Member',role:'President',session:'2026-2027',group:'core',gender:'male',row:1}},
  {id:'f',data:{title:'Female Member',role:'Vice President',session:'2026-2027',group:'core',gender:'female',row:2}}
 ];
 const dom=await home(async(action,{kind})=>kind==='settings'?{data:{currentSession:'2026-2027',photos:{},texts:{}},version:1}:kind==='cabinet'?{items,nextCursor:null}:{items:[],nextCursor:null});
 const d=dom.window.document;
 const rows=d.getElementById('cabinetRows');
 assert.equal(rows.querySelectorAll('svg[aria-label="Default photo"]').length,2);
 assert.notEqual(rows.querySelectorAll('svg')[0].innerHTML,rows.querySelectorAll('svg')[1].innerHTML);
 assert.match(rows.textContent,/Male Member/);assert.match(rows.textContent,/Female Member/);
 dom.window.close();
});

test('server accepts valid event category and cabinet gender, rejects invalid ones, defaults safely',async()=>{
 const { validateContent,validateAlumni }=await import('../server/schema.mjs');
 const ev=(data)=>({kind:'events',status:'published',data:{title:'T',date:'2026-09-22',...data}});
 assert.equal(validateContent(ev({category:'hackathon'})).data.category,'hackathon');
 assert.equal(validateContent(ev({})).data.category,'other');
 assert.throws(()=>validateContent(ev({category:'party'})),/category/);
 const cab=(g)=>({kind:'cabinet',status:'published',data:{title:'A',session:'2026-2027',group:'core',gender:g}});
 assert.equal(validateContent(cab('female')).data.gender,'female');
 assert.equal(validateContent(cab('')).data.gender,'');
 assert.throws(()=>validateContent(cab('other')),/gender/);
 const a={name:'Ali',batch:'2020-2024',role:'Engineer',linkedin:'https://www.linkedin.com/in/ali',email:'ali@example.com',consent:true};
 assert.equal(validateAlumni(a).email,'ali@example.com');
 assert.throws(()=>validateAlumni({...a,email:'nope'}));
 assert.throws(()=>validateAlumni({...a,consent:false}));
});

test('empty sections fall back to editable sample content, with local images only',async()=>{
 seedFlag.on=true;
 try{
  const dom=await home(async(action,{kind})=>kind==='settings'?{data:null,version:0}:{items:[],nextCursor:null});
  const d=dom.window.document;
  assert.match(d.getElementById('eventsGrid').textContent,/Freelancing and AI Summit 2026/);
  assert.match(d.getElementById('eventsGrid').textContent,/Collaborative Logo-Design Competition/);
  assert.match(d.getElementById('eventsGrid').textContent,/Hands-On Git & GitHub Workshop/);
  assert.match(d.getElementById('noticeContainer').textContent,/Membership & Cabinet Drive/);
  assert.match(d.getElementById('noticeContainer').textContent,/12|Dec 2026|Nov 2026/);
  // No placeholder alumni: the directory shows only real, approved people.
  assert.doesNotMatch(d.getElementById('alumniGrid').textContent,/Shahmir|Zoya|Hamza Rauf/);
  assert.match(d.getElementById('alumniGrid').textContent,/No alumni profiles yet/);
  assert.equal(d.getElementById('blogGrid').querySelectorAll('.blog-card').length,3);
  assert.match(d.getElementById('cabinetRows').textContent,/President/);
  assert.ok(d.querySelectorAll('.sample-note').length>=4);
  assert.equal([...d.querySelectorAll('img')].filter(i=>/images\.unsplash/.test(i.src)).length,0);
  assert.equal(d.querySelectorAll('[data-site-photo="campus4"],[data-site-photo="campus5"],[data-site-photo="campus6"]').length,0);
  dom.window.close();
 }finally{seedFlag.on=false;}
});

test('instagram handle and convener wording are corrected',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.doesNotMatch(html,/ntusose|Convenier/);
 assert.match(html,/href="https:\/\/www\.instagram\.com\/se_society_ntu\/"[^>]*target="_blank"/);
 assert.match(html,/@se_society_ntu/);
});

test('About logos (NTU, department, SE Society) stay visible after live settings load',async()=>{
 const dom=await home(async(action,{kind})=>kind==='settings'?{data:{currentSession:'2025-2026',photos:{},texts:{}},version:1}:{items:[],nextCursor:null});
 const box=dom.window.document.getElementById('aboutLogos');
 assert.equal(box.hidden,false);
 assert.equal(box.querySelectorAll('img').length,3);
 assert.ok([...box.querySelectorAll('img')].every(i=>/^\/assets\//.test(i.getAttribute('src'))&&!i.hidden));
 dom.window.close();
});

test('an article is shown once, even if the API repeats it or a sample has the same title',async()=>{
 seedFlag.on=true;
 try{
  const post={title:'Navigating Open Source: A GSoC Guide',author:'Hamza Malik',description:'Real article',body:'Body',image:'',alt:''};
  const items=[{id:'p1',data:post},{id:'p1',data:post},{id:'p2',data:post}];
  const dom=await home(async(action,{kind})=>kind==='settings'?{data:null,version:0}:kind==='posts'?{items,nextCursor:null}:{items:[],nextCursor:null});
  const cards=[...dom.window.document.querySelectorAll('#blogGrid .blog-card')].filter(c=>c.textContent.includes('Navigating Open Source'));
  assert.equal(cards.length,1);
  assert.doesNotMatch(dom.window.document.getElementById('blogGrid').textContent,/Building Scalable Web Apps/);
  dom.window.close();
 }finally{seedFlag.on=false;}
});
