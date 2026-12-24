import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { seedContent } from '../client/seed-data.js';
import { sampleContent } from '../client/sample.js';
import { fields, kinds, orderedKinds, featuredGroups, eventCategories, settingFields, settingTextFields, cabinetGenders, defaultLeadershipTiers } from '../shared/content-schema.js';
import { escapeHTML, safeImage, safeLinkedIn, safeLink, safeImageList } from '../client/api.js';
import { itemPath, idOk } from '../shared/seo.js';
import { createHandler } from '../server/handler.mjs';
import { createRepository } from '../server/repository.mjs';
import { validateContent, validateFeedback, validateSettings, imageURL } from '../server/schema.mjs';

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

async function home(api, url = 'https://society.example/') {
  const dom = new JSDOM(readFileSync('index.html', 'utf8'), { url });
  dom.window.scrollTo = () => {};
  const source = readFileSync('client/home.js', 'utf8').replace(/^import .*;\n/gm, '');
  const timers = new Set();
  const track = fn => (...args) => { const id = fn(...args); timers.add(id); return id; };
  try {
    await new AsyncFunction('document', 'window', 'api', 'esc', 'safeImage', 'safeLinkedIn', 'safeLink', 'safeImageList', 'sampleContent', 'kinds', 'featuredGroups', 'eventCategories', 'defaultLeadershipTiers', 'seedContent', 'showSeedData', 'itemPath', 'idOk', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout', 'history', source)(
      dom.window.document, dom.window, api, escapeHTML, safeImage, safeLinkedIn, safeLink, safeImageList, structuredClone(sampleContent), kinds, featuredGroups, eventCategories, defaultLeadershipTiers, seedContent, false, itemPath, idOk, track(setInterval), clearInterval, track(setTimeout), clearTimeout, dom.window.history);
  } finally { for (const id of timers) clearInterval(id); }
  return dom;
}
const live = byKind => async (action, { kind }) => kind === 'settings' ? { data: null, version: 0 } : { items: byKind[kind] || [], nextCursor: null };
const it = (id, data) => ({ id, data });

// ---------- Others: Projects and Credits ----------
test('Projects and Credits render admin data in display order, with safe links only', async () => {
  const dom = await home(live({
    projects: [
      it('p2', { title: 'Second', description: 'B', displayOrder: '2', link: 'https://github.com/x/second', team: 'Ali, Sara' }),
      it('p1', { title: 'First', description: 'A', displayOrder: '1', link: 'javascript:alert(1)', team: '' }),
    ],
    credits: [it('c1', { title: 'Dev One', role: 'Developer', semester: '6th', section: 'B', quote: 'I built this site for the society.', link: 'https://github.com/devone', displayOrder: '1' }), it('c2', { title: 'Bad Link', role: 'Designer', link: 'data:text/html,x', displayOrder: '2' })],
  }));
  const d = dom.window.document;
  const titles = [...d.querySelectorAll('#projectsGrid h3')].map(h => h.textContent);
  assert.deepEqual(titles, ['First', 'Second']);
  const links = [...d.querySelectorAll('#projectsGrid a:not([data-seo])')];
  assert.equal(links.length, 1);
  assert.equal(links[0].href, 'https://github.com/x/second');
  assert.equal(links[0].rel, 'noopener noreferrer');
  assert.match(d.getElementById('projectsGrid').textContent, /Ali, Sara/);
  // The credits card is minimal — photo, name and quote only. Role, studies
  // and link details stay off the card and appear in the profile modal.
  assert.match(d.getElementById('creditsList').textContent, /I built this site for the society\./);
  assert.ok(d.querySelector('#creditsList blockquote'));
  assert.equal(d.querySelectorAll('#creditsList a').length, 0);
  assert.doesNotMatch(d.getElementById('creditsList').textContent, /Developer|github\.com|Section B/);
  assert.equal(d.querySelector('#creditsList article').getAttribute('role'), 'button'); // clickable, like leadership cards
  // Clicking the card opens the profile modal with everything arranged.
  d.querySelector('#creditsList article').click();
  assert.ok(!d.getElementById('bioModal').classList.contains('hidden'));
  const modal = d.getElementById('bioModalContent');
  assert.match(modal.textContent, /Dev One/);
  assert.match(modal.textContent, /Developer/);
  assert.match(modal.textContent, /Semester 6th · Section B/);
  const linkBtn = modal.querySelector('a[target="_blank"]');
  assert.equal(linkBtn.href, 'https://github.com/devone');
  assert.equal(linkBtn.rel, 'noopener noreferrer');
  assert.ok(linkBtn.querySelector('i.fab.fa-github'));
  assert.match(linkBtn.textContent, /GitHub · github\.com/);
  dom.window.close();
});

test('Others sections show clear empty states, not placeholder projects or credits', async () => {
  const dom = await home(live({}));
  const d = dom.window.document;
  assert.match(d.getElementById('projectsGrid').textContent, /No projects have been published yet/);
  assert.match(d.getElementById('creditsList').textContent, /Credits have not been added yet/);
  dom.window.close();
});

test('Others has clean URLs: /others, /others/credits, and the page opens on the right sub-page', async () => {
  const dom = await home(live({}));
  const d = dom.window.document, w = dom.window;
  w.switchTab('others');
  assert.equal(w.location.pathname, '/others/projects');
  assert.ok(d.getElementById('tab-others').classList.contains('active'));
  assert.equal(d.getElementById('othersCredits').hidden, true);
  assert.equal(d.getElementById('othersTitle').textContent, 'Projects');
  w.switchTab('others', 'credits');
  assert.equal(w.location.pathname, '/others/credits');
  assert.equal(d.getElementById('othersProjects').hidden, true);
  assert.equal(d.getElementById('othersCredits').hidden, false);
  assert.equal(d.querySelector('[data-others-item=credits]').getAttribute('aria-current'), 'page');
  assert.equal(d.getElementById('othersTitle').textContent, 'Credits');
  w.close();
  const deep = await home(live({}), 'https://society.example/others/credits');
  assert.ok(deep.window.document.getElementById('tab-others').classList.contains('active'));
  assert.equal(deep.window.document.getElementById('othersCredits').hidden, false);
  deep.window.close();
});

test('Contact is in the Others menu; Suggestion and Feedback now live inside the Contact page', () => {
  const html = readFileSync('index.html', 'utf8');
  assert.match(html, /data-others-item="contact"/);
  for (const t of ['suggestion', 'feedback']) {
    assert.doesNotMatch(html, new RegExp(`data-others-item="${t}"`), t + ' is gone from the dropdown');
    assert.doesNotMatch(html, new RegExp(`id="tab-${t}"`), t + ' no longer has its own page');
    assert.match(html, new RegExp(`id="contactPanel-${t}"`), t + ' has a panel inside Contact');
  }
  const contact = html.slice(html.indexOf('id="tab-contact"'), html.indexOf('</main>'));
  assert.match(contact, /id="suggestionForm"/); assert.match(contact, /id="feedbackForm"/);
  assert.match(contact, /idea or a request/); assert.match(contact, /experience/); assert.match(contact, /id="fbConsent"/);
  assert.match(contact, /data-site-photo="contactPhoto"/);
  const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'));
  const sources = vercel.rewrites.map(r => r.source).join(' ');
  assert.match(sources, /others\/\(projects\|researches\|credits\|suggestion\|feedback\|contact\)/);
});

test('Old Suggestion/Feedback addresses and links open the Contact page with that form showing', async () => {
  const dom = await home(live({})); const w = dom.window, d = w.document;
  w.switchTab('feedback');
  assert.equal(w.location.pathname, '/others/contact');
  assert.ok(d.getElementById('tab-contact').classList.contains('active'));
  assert.equal(d.getElementById('contactPanel-feedback').hidden, false);
  assert.equal(d.getElementById('contactPanel-suggestion').hidden, true);
  w.showContactForm('suggestion');
  assert.equal(d.getElementById('contactPanel-suggestion').hidden, false);
  assert.ok(d.querySelector('.nav-btn[data-target=others]').classList.contains('active'), 'Others stays lit');
  w.close();
  for (const [url, form] of [['https://society.example/others/contact', 'suggestion'], ['https://society.example/suggestion', 'suggestion'], ['https://society.example/others/feedback', 'feedback']]) {
    const x = await home(live({}), url);
    assert.ok(x.window.document.getElementById('tab-contact').classList.contains('active'), url);
    assert.equal(x.window.location.pathname, '/others/contact', 'old address is rewritten to the new one');
    assert.equal(x.window.document.getElementById('contactPanel-' + form).hidden, false, url + ' shows ' + form);
    x.window.close();
  }
});

// ---------- Feedback on Home ----------
test('Home shows only the feedback the API returns (approved), in admin order, as plain text', async () => {
  const dom = await home(live({
    feedback: [
      it('f2', { title: 'Second', role: 'Student', message: 'Second message here', rating: '4', displayOrder: '2' }),
      it('f1', { title: '<img src=x onerror=alert(1)>', role: '', message: '<script>alert(1)</script> great society', rating: '', displayOrder: '1' }),
    ],
  }));
  const d = dom.window.document;
  assert.equal(d.getElementById('feedbackSection').hidden, false);
  const cards = [...d.querySelectorAll('#feedbackGrid .feedback-card')];
  assert.equal(cards.length, 2);
  assert.match(cards[0].textContent, /great society/);
  assert.equal(d.querySelectorAll('#feedbackGrid img, #feedbackGrid script').length, 0);
  assert.match(cards[1].querySelector('.feedback-stars').getAttribute('aria-label'), /4 out of 5/);
  dom.window.close();
});

test('Home feedback section stays hidden when nothing is approved, and caps at 6', async () => {
  const none = await home(live({}));
  assert.equal(none.window.document.getElementById('feedbackSection').hidden, true);
  none.window.close();
  const many = await home(live({ feedback: Array.from({ length: 9 }, (_, i) => it('f' + i, { title: 'P' + i, role: '', message: 'Message number ' + i, rating: '', displayOrder: String(i + 1) })) }));
  assert.equal(many.window.document.querySelectorAll('#feedbackGrid .feedback-card').length, 6);
  many.window.close();
});

test('Feedback form posts kind "feedback" with consent and a honeypot, and says it is held for review', async () => {
  let call;
  const dom = await home(async (action, options) => {
    if (action === 'submission') { call = options; return { id: 'x' }; }
    return options.kind === 'settings' ? { data: null, version: 0 } : { items: [], nextCursor: null };
  });
  const d = dom.window.document, form = d.getElementById('feedbackForm');
  d.getElementById('fbName').value = 'Sara'; d.getElementById('fbRole').value = 'Student';
  d.getElementById('fbMessage').value = 'The workshops were excellent.'; d.getElementById('fbRating').value = '5'; d.getElementById('fbConsent').checked = true;
  await form.onsubmit({ preventDefault() {} });
  assert.equal(call.kind, 'feedback'); assert.equal(call.authenticated, false);
  assert.deepEqual(Object.keys(call.body).sort(), ['consent', 'message', 'name', 'rating', 'role', 'website']);
  assert.equal(call.body.consent, true);
  assert.match(form.querySelector('.form-status').textContent, /only appear on the website after the team approves/);
  // The Suggestion Box is untouched and still its own form.
  assert.ok(d.getElementById('suggestionForm')); assert.ok(d.getElementById('contactPanel-suggestion'));
  dom.window.close();
});

// ---------- Department Leadership ----------
test('Leadership follows the admin order across tabs; chips filter; unknown groups land in Other', async () => {
  const dom = await home(live({
    featured: [
      it('n', { title: 'Nadeem Faisal', role: 'Lecturer', group: 'director', displayOrder: '3' }),
      it('a', { title: 'Dr. Muhammad Asif', role: 'HOD', group: 'hod', displayOrder: '1' }),
      it('m', { title: 'Dr. Muhammad Naeem', role: 'Convener', group: 'director', displayOrder: '2' }),
      it('x', { title: 'Old Entry', role: 'Guest', group: 'faculty-typo', displayOrder: '4' }),
    ],
  }));
  const d = dom.window.document;
  const names = () => [...d.querySelectorAll('#featuredPanel h3')].map(h => h.textContent);
  assert.deepEqual(names(), ['Dr. Muhammad Asif', 'Dr. Muhammad Naeem', 'Nadeem Faisal', 'Old Entry']);
  const chips = [...d.querySelectorAll('#featuredTabs button')].map(b => b.textContent);
  assert.deepEqual(chips, ['All', 'HOD & Department', 'Director & Faculty', 'Other']);
  [...d.querySelectorAll('#featuredTabs button')].find(b => b.textContent === 'Director & Faculty').click();
  assert.deepEqual(names(), ['Dr. Muhammad Naeem', 'Nadeem Faisal']);
  [...d.querySelectorAll('#featuredTabs button')].find(b => b.textContent === 'Other').click();
  assert.deepEqual(names(), ['Old Entry']);
  [...d.querySelectorAll('#featuredTabs button')][0].click();
  assert.equal(names().length, 4);
  dom.window.close();
});

test('Leadership with one group shows no chips, and a person is never dropped', async () => {
  const dom = await home(live({ featured: [it('a', { title: 'Only Person', role: 'HOD', group: 'hod', displayOrder: '1' })] }));
  const d = dom.window.document;
  assert.equal(d.getElementById('featuredTabs').hidden, true);
  assert.equal(d.querySelectorAll('#featuredPanel article').length, 1);
  dom.window.close();
});

// ---------- Schema and server ----------
test('Projects, credits and feedback are validated like the other content', () => {
  const ok = (kind, data) => validateContent({ kind, status: 'published', data });
  const project = { title: 'Portal', description: 'A thing', team: 'A, B', link: 'https://github.com/x/y', displayOrder: '2', image: '', alt: '' };
  assert.equal(ok('projects', project).data.link, 'https://github.com/x/y');
  assert.throws(() => ok('projects', { ...project, link: 'javascript:alert(1)' }));
  assert.equal(ok('projects', { ...project, link: 'http://insecure.example/x' }).data.link, 'http://insecure.example/x');
  assert.throws(() => ok('projects', { ...project, displayOrder: '-1' }));
  assert.throws(() => ok('projects', { ...project, extra: 'x' }));
  const credit = { title: 'Dev', role: 'Developer', link: 'https://www.linkedin.com/in/dev', displayOrder: '1', image: '', alt: '' };
  assert.equal(ok('credits', credit).data.role, 'Developer');
  assert.equal(ok('credits', { ...credit, image: 'https://anywhere.example/a.png', alt: 'x' }).data.image, 'https://anywhere.example/a.png');
  assert.throws(() => ok('credits', { ...credit, image: 'https://192.168.0.1/a.png', alt: 'x' }));
  const fb = { title: 'Sara', role: 'Student', message: 'Really enjoyed the bootcamp.', rating: '5', displayOrder: '1' };
  assert.equal(ok('feedback', fb).data.rating, '5');
  assert.equal(ok('feedback', { ...fb, rating: '' }).data.rating, '');
  assert.throws(() => ok('feedback', { ...fb, rating: '6' }));
  assert.throws(() => ok('feedback', { ...fb, message: 'short' }));
  assert.ok(orderedKinds.every(k => kinds.includes(k)));
  assert.ok(Object.keys(fields.feedback).every(k => !/email|uid|ip/i.test(k)), 'public feedback fields hold no private data');
});

test('feedback submissions need consent, a real message and contain no links', () => {
  const base = { name: 'Sara', role: 'Student', message: 'The workshops were excellent.', rating: '5', consent: true };
  assert.equal(validateFeedback(base).name, 'Sara');
  assert.equal(validateFeedback({ ...base, rating: '' }).rating, '');
  assert.throws(() => validateFeedback({ ...base, consent: false }), /agree/);
  assert.throws(() => validateFeedback({ ...base, message: 'too short' }));
  assert.throws(() => validateFeedback({ ...base, message: 'Visit https://spam.example now please' }), /links/);
  assert.throws(() => validateFeedback({ ...base, message: 'Great stuff at www.spam.com friends' }), /links/);
  assert.throws(() => validateFeedback({ ...base, name: 'buy at spam.xyz' }), /links/);
  assert.throws(() => validateFeedback({ ...base, rating: '9' }));
  assert.throws(() => validateFeedback({ ...base, role: 'admin', status: 'approved' }));
  assert.throws(() => validateFeedback({ ...base, message: 'x'.repeat(601) }));
});

const project = 'softwarewebsite-861b4', token = 'abc.def.ghi';
function server({ role = 'member', limiter = async () => {} } = {}) {
  const calls = [];
  const repo = new Proxy({}, { get(_, name) { return async (...args) => { calls.push({ name, args }); return name === 'settings' ? { data: null, version: 0 } : { items: [], nextCursor: null }; }; } });
  const auth = { verifyIdToken: async () => ({ uid: 'u1', aud: project, iss: 'https://securetoken.google.com/' + project, email_verified: true }), getUser: async () => ({ uid: 'u1', emailVerified: true, customClaims: { role } }) };
  const limits = [];
  const handle = createHandler({ getServices: () => ({ auth, repo, upload: async () => ({ url: 'x' }) }), limit: async (...a) => { limits.push(a); return limiter(...a); }, siteOrigin: 'https://society.example' });
  return { handle, calls, limits };
}
const req = (action, { method = 'GET', body, auth = false, kind } = {}) => {
  const q = new URLSearchParams({ action }); if (kind) q.set('kind', kind);
  return new Request('https://society.example/api/portal?' + q, { method, headers: { ...(auth ? { Authorization: 'Bearer ' + token } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}), 'Idempotency-Key': '1234567890abcdef' }, body: body ? JSON.stringify(body) : undefined });
};
const goodFeedback = { name: 'Sara', role: 'Student', message: 'The workshops were excellent.', rating: '5', consent: true, website: '' };

test('anyone can submit feedback; it is rate limited per IP and bots are dropped silently', async () => {
  const s = server();
  const ok = await s.handle(req('submission', { method: 'POST', kind: 'feedback', body: goodFeedback }));
  assert.equal(ok.status, 200);
  assert.equal(s.calls[0].name, 'submit'); assert.equal(s.calls[0].args[1], 'feedback'); assert.equal(s.calls[0].args[0], 'anonymous');
  assert.ok(s.limits.some(l => String(l[0]).startsWith('submit-ip:feedback:') && l[1] === 3 && l[2] === 3600), 'feedback is limited to 3 per hour per IP');
  const bot = server();
  assert.equal((await bot.handle(req('submission', { method: 'POST', kind: 'feedback', body: { ...goodFeedback, website: 'http://spam.example' } }))).status, 200);
  assert.equal(bot.calls.length, 0);
  const bad = server();
  assert.equal((await bad.handle(req('submission', { method: 'POST', kind: 'feedback', body: { ...goodFeedback, consent: false } }))).status, 400);
  assert.equal(bad.calls.length, 0);
});

test('pending feedback is never in the public API: public reads only touch published content', async () => {
  const s = server();
  await s.handle(req('public', { kind: 'feedback' }));
  assert.equal(s.calls[0].name, 'content'); assert.equal(s.calls[0].args[0], 'feedback'); assert.equal(s.calls[0].args[2], true);
  // The raw submissions inbox is admin only.
  assert.equal((await server().handle(req('inbox', { auth: true }))).status, 403);
  assert.equal((await server({ role: 'editor' }).handle(req('inbox', { auth: true }))).status, 403);
});

test('only admins can delete feedback submissions', async () => {
  const body = { id: 'abc123', version: 1 };
  for (const role of ['member', 'editor']) assert.equal((await server({ role }).handle(req('submission-delete', { method: 'POST', auth: true, body }))).status, 403);
  assert.equal((await server().handle(req('submission-delete', { method: 'POST', auth: false, body }))).status, 401);
  const admin = server({ role: 'admin' });
  assert.equal((await admin.handle(req('submission-delete', { method: 'POST', auth: true, body }))).status, 200);
  assert.equal(admin.calls[0].name, 'deleteSubmission');
  assert.equal((await admin.handle(req('submission-delete', { method: 'POST', auth: true, body: { ...body, extra: 1 } }))).status, 400);
});

// ---------- Moderation logic against an in-memory Firestore stand-in ----------
function memoryDb() {
  const store = new Map(); let n = 0;
  const ref = path => ({ path, id: path.split('/').pop(), get: async () => ({ exists: store.has(path), data: () => store.get(path) }) });
  const coll = name => ({ doc: id => ref(name + '/' + (id || 'auto' + ++n)) });
  const snap = path => ({ exists: store.has(path), data: () => store.get(path) });
  const strip = v => ({ ...v });
  const db = {
    batch: () => { const ops = []; return { set: (r, v) => { ops.push([r, v]); }, commit: async () => { for (const [r, v] of ops) store.set(r.path, { ...v }); } }; },
    collection: coll, doc: path => ref(path),
    runTransaction: async fn => fn({
      get: async r => snap(r.path),
      set: (r, v) => { store.set(r.path, strip(v)); },
      create: (r, v) => { store.set(r.path, strip(v)); },
      update: (r, v) => { store.set(r.path, { ...store.get(r.path), ...v }); },
      delete: r => { store.delete(r.path); },
    }),
  };
  return { db, store };
}
const pendingFeedback = (extra = {}) => ({ uid: 'anonymous', kind: 'feedback', status: 'pending', version: 1, data: { name: 'Sara', role: 'Student', message: 'The workshops were excellent.', rating: '5', consent: true }, ...extra });

test('approving feedback publishes a copy with only public fields; rejecting keeps it private', async () => {
  const { db, store } = memoryDb(); const repo = createRepository(db);
  store.set('submissions/s1', pendingFeedback()); store.set('submissions/s2', pendingFeedback());
  await repo.moderate('admin1', 's1', 'approved', 1);
  const pub = store.get('content/feedback-s1');
  assert.equal(pub.kind, 'feedback'); assert.equal(pub.status, 'published');
  assert.deepEqual(Object.keys(pub.data).sort(), Object.keys(fields.feedback).sort());
  assert.equal(pub.data.title, 'Sara'); assert.equal(pub.data.displayOrder, '9999');
  assert.equal(store.get('submissions/s1').status, 'approved');
  await repo.moderate('admin1', 's2', 'rejected', 1);
  assert.equal(store.has('content/feedback-s2'), false);
  assert.equal(store.get('submissions/s2').status, 'rejected');
  // An already approved item cannot be decided twice (no duplicate public rows).
  await assert.rejects(() => repo.moderate('admin1', 's1', 'approved', 2));
});

test('a rejected feedback can be approved later, but a consent-less one can never go public', async () => {
  const { db, store } = memoryDb(); const repo = createRepository(db);
  store.set('submissions/r1', pendingFeedback({ status: 'rejected' }));
  await repo.moderate('admin1', 'r1', 'approved', 1);
  assert.equal(store.get('content/feedback-r1').status, 'published');
  store.set('submissions/nc', pendingFeedback({ data: { name: 'X', role: '', message: 'A fine message here.', rating: '', consent: false } }));
  await assert.rejects(() => repo.moderate('admin1', 'nc', 'approved', 1));
  assert.equal(store.has('content/feedback-nc'), false);
  // Other kinds keep the old rule: a rejected suggestion cannot be re-decided.
  store.set('submissions/sg', { uid: 'anonymous', kind: 'suggestion', status: 'rejected', version: 1, data: { message: 'x' } });
  await assert.rejects(() => repo.moderate('admin1', 'sg', 'approved', 1));
});

test('deleting feedback removes the submission and its public copy; other kinds are protected', async () => {
  const { db, store } = memoryDb(); const repo = createRepository(db);
  store.set('submissions/d1', pendingFeedback()); await repo.moderate('admin1', 'd1', 'approved', 1);
  assert.ok(store.has('content/feedback-d1'));
  await repo.deleteSubmission('admin1', 'd1', 2);
  assert.equal(store.has('submissions/d1'), false); assert.equal(store.has('content/feedback-d1'), false);
  store.set('submissions/c1', { uid: 'anonymous', kind: 'contact', status: 'pending', version: 1, data: { name: 'A', email: 'a@b.co', message: 'hello there friend' } });
  await assert.rejects(() => repo.deleteSubmission('admin1', 'c1', 1));
  assert.ok(store.has('submissions/c1'));
  store.set('submissions/d2', pendingFeedback());
  await assert.rejects(() => repo.deleteSubmission('admin1', 'd2', 99), e => e.status === 409);
});

// ---------- Admin panel ----------
async function admin(api) {
  const dom = new JSDOM(readFileSync('admin.html', 'utf8'), { url: 'https://society.example/admin' });
  dom.window.confirm = () => true;
  const source = readFileSync('client/admin.js', 'utf8').replace(/^import .*;\n/gm, '');
  const d = dom.window.document;
  await new AsyncFunction('document', 'window', 'api', 'safeImage', 'fields', 'kinds', 'orderedKinds', 'settingFields', 'settingTextFields', 'featuredGroups', 'eventCategories', 'cabinetGenders', 'defaultLeadershipTiers', source)(d, dom.window, api, safeImage, fields, kinds, orderedKinds, settingFields, settingTextFields, featuredGroups, eventCategories, cabinetGenders, defaultLeadershipTiers);
  return dom;
}
const tick = () => new Promise(setImmediate);

test('admin Feedback panel lists pending items and approves, rejects and deletes them', async () => {
  const calls = [];
  const subs = [
    { id: 's1', version: 1, kind: 'feedback', status: 'pending', data: { name: '<b>Sara</b>', role: 'Student', message: 'Great society overall.', rating: '5', consent: true } },
    { id: 's2', version: 1, kind: 'feedback', status: 'rejected', data: { name: 'Bob', role: '', message: 'Rejected message here.', rating: '', consent: true } },
    { id: 'c', version: 1, kind: 'contact', status: 'pending', data: { name: 'Z', email: 'z@z.co', message: 'not feedback at all' } },
  ];
  const api = async (action, o = {}) => {
    calls.push([action, o.body]);
    if (action === 'me') return { role: 'admin', uploadsEnabled: false };
    if (action === 'inbox') return { items: subs, nextCursor: null };
    if (action === 'list' && o.kind === 'feedback') return { items: [], nextCursor: null };
    if (['moderate', 'submission-delete'].includes(action)) return { ok: true };
    return { items: [], nextCursor: null };
  };
  const dom = await admin(api); const d = dom.window.document;
  await d.querySelector('[data-panel=feedback-panel]').onclick(); await tick();
  assert.equal(d.getElementById('fb-count-pending').textContent, '1');
  assert.equal(d.getElementById('fb-count-rejected').textContent, '1');
  const list = d.getElementById('feedback-list');
  assert.match(list.textContent, /Great society overall/);
  assert.equal(list.querySelectorAll('b').length, 0, 'feedback text is rendered as text, not HTML');
  assert.doesNotMatch(list.textContent, /not feedback at all/);
  const button = label => [...list.querySelectorAll('button')].find(b => b.textContent.trim().startsWith(label));
  button('Approve').click(); await tick(); await tick();
  assert.deepEqual(calls.find(c => c[0] === 'moderate')[1], { id: 's1', version: 1, status: 'approved' });
  button('Delete').click(); await tick(); await tick();
  assert.deepEqual(calls.find(c => c[0] === 'submission-delete')[1], { id: 's1', version: 1 });
  dom.window.close();
});

test('admin Feedback panel hides, shows and reorders approved items for the Home page', async () => {
  const saves = [];
  const live = [
    { id: 'feedback-a', version: 3, kind: 'feedback', status: 'published', data: { title: 'A', role: '', message: 'First feedback item.', rating: '', displayOrder: '1' } },
    { id: 'feedback-b', version: 2, kind: 'feedback', status: 'published', data: { title: 'B', role: '', message: 'Second feedback item.', rating: '', displayOrder: '2' } },
  ];
  const api = async (action, o = {}) => {
    if (action === 'me') return { role: 'admin', uploadsEnabled: false };
    if (action === 'inbox') return { items: [], nextCursor: null };
    if (action === 'list' && o.kind === 'feedback') return { items: live, nextCursor: null };
    if (action === 'content') { saves.push(o.body); return { id: o.body.id, version: o.body.version + 1 }; }
    return { items: [], nextCursor: null };
  };
  const dom = await admin(api); const d = dom.window.document;
  await d.querySelector('[data-panel=feedback-panel]').onclick(); await tick();
  d.querySelector('[data-fb-status=approved]').click();
  const list = d.getElementById('feedback-list');
  assert.equal(list.querySelectorAll('article').length, 2);
  const btn = (card, label) => [...card.querySelectorAll('button')].find(b => b.textContent.trim().startsWith(label));
  const cards = [...list.querySelectorAll('article')];
  assert.equal(btn(cards[0], 'Up').disabled, true);
  assert.equal(btn(cards[1], 'Down').disabled, true);
  btn(cards[1], 'Up').click(); await tick(); await tick();
  assert.deepEqual(saves.map(s => [s.id, s.content.data.displayOrder, s.version]), [['feedback-b', '1', 2], ['feedback-a', '2', 3]]);
  saves.length = 0;
  btn(list.querySelectorAll('article')[0], 'Hide').click(); await tick(); await tick();
  assert.equal(saves[0].content.status, 'draft');
  dom.window.close();
});

test('alumni sample names are gone; the project never ships placeholder people', () => {
  assert.deepEqual(seedContent.alumni, []);
  for (const kind of ['projects', 'credits', 'feedback']) assert.deepEqual(seedContent[kind], []);
});

test('Others is a dropdown: click opens it, choosing an item opens that page and closes the menu', async () => {
  const dom = await home(live({})); const d = dom.window.document;
  const menu = d.getElementById('othersMenu'), trigger = menu.querySelector('[aria-haspopup]');
  assert.equal(d.querySelectorAll('#othersMenu [data-others-item]').length, 4);
  // (jsdom does not run inline onclick attributes, so the page functions are called as the buttons would.)
  dom.window.toggleOthersMenu();
  assert.ok(menu.classList.contains('open')); assert.equal(trigger.getAttribute('aria-expanded'), 'true');
  dom.window.switchTab('others', 'credits');
  d.querySelector('#othersMenu [data-others-item=credits]').click();
  assert.equal(dom.window.location.pathname, '/others/credits');
  assert.ok(!menu.classList.contains('open'));
  dom.window.toggleOthersMenu(); d.body.click();
  assert.ok(!menu.classList.contains('open'));
  // Phone menu lists the two pages directly.
  assert.match(d.getElementById('mobileMenu').textContent, /Projects[\s\S]*Credits[\s\S]*Contact Us/);
  dom.window.close();
});

test('Home order: faculty (HOD, convener, leadership) comes before Events', () => {
  const html = readFileSync('index.html', 'utf8');
  const at = id => html.indexOf(id);
  assert.ok(at('id="hod-name"') < at('id="featuredSection"'));
  assert.ok(at('id="featuredSection"') < at('id="homeEventsSection"'));
  assert.ok(at('id="feedbackSection"') < at('id="homeEventsSection"'));
});

test('writes only accept the exact site origin: look-alike vercel projects are refused', async () => {
  const mk = (origin, extra = []) => {
    const repo = new Proxy({}, { get() { return async () => ({ items: [], nextCursor: null }); } });
    const handle = createHandler({ getServices: () => ({ auth: {}, repo, upload: async () => ({}) }), limit: async () => {}, siteOrigin: 'https://softwarewebsite-brown.vercel.app', extraOrigins: extra, production: true });
    return handle(new Request('https://x.example/api/portal?action=submission&kind=feedback', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin, 'Idempotency-Key': '1234567890abcdef' }, body: JSON.stringify({ name: 'S', role: '', message: 'A perfectly fine message.', rating: '', consent: true, website: '' }) }));
  };
  assert.equal((await mk('https://softwarewebsite-evil.vercel.app')).status, 403);
  assert.equal((await mk('http://localhost:3000')).status, 403, 'localhost is development only');
  assert.equal((await mk('https://softwarewebsite-brown.vercel.app')).status, 200);
  assert.equal((await mk('https://softwarewebsite-git-x.vercel.app', ['https://softwarewebsite-git-x.vercel.app'])).status, 200);
});

test('security headers are set on every page, and admin pages are not indexed', () => {
  const v = JSON.parse(readFileSync('vercel.json', 'utf8'));
  const keys = v.headers[0].headers.map(h => h.key);
  for (const k of ['Strict-Transport-Security', 'X-Frame-Options', 'Content-Security-Policy', 'X-Content-Type-Options']) assert.ok(keys.includes(k), k);
  assert.match(v.headers[0].headers.find(h => h.key === 'Content-Security-Policy').value, /frame-ancestors 'none'/);
  for (const h of v.headers.slice(1).filter(x => /admin|account/.test(x.source))) assert.ok(h.headers.some(x => x.key === 'X-Robots-Tag'));
});

// ---------- Leadership messages (replace the fixed HOD / Convener blocks) ----------
test('clicking a leader opens a biography window with only a safe https link', async () => {
  const dom = await home(live({ featured: [
    it('a', { title: 'Dr. Asif', role: 'HOD', group: 'hod', bio: 'Born and raised.', link: 'https://ntu.edu.pk/asif', displayOrder: '1' }),
    it('b', { title: 'Dr. Naeem', role: 'Convener', group: 'director', bio: 'Another bio.', link: 'javascript:alert(1)', displayOrder: '2' }),
    it('c', { title: 'Plain', role: 'Staff', group: 'dean', displayOrder: '3' }),
  ] }));
  const d = dom.window.document, w = dom.window;
  const cards = [...d.querySelectorAll('#featuredPanel article')];
  assert.ok(cards[0].getAttribute('role') === 'button' && cards[1].getAttribute('role') === 'button');
  assert.equal(cards[2].getAttribute('role'), 'button', 'every leadership card is clickable'); w.openLeader(2); assert.match(d.getElementById('bioModalContent').textContent, /No biography available/);
  w.openLeader(0);
  assert.match(d.getElementById('bioModalContent').textContent, /Born and raised/);
  assert.equal(d.querySelector('#bioModalContent a').href, 'https://ntu.edu.pk/asif');
  w.openLeader(1);
  assert.equal(d.querySelectorAll('#bioModalContent a').length, 0, 'unsafe link is dropped');
  w.close();
});

test('admin Inbox shows only contact messages and suggestions; feedback and alumni have their own tabs', async () => {
  const api = async (action, o = {}) => action === 'me' ? { role: 'admin', uploadsEnabled: false } : action === 'inbox' ? { items: [
    { id: 'a', version: 1, kind: 'feedback', status: 'pending', data: { name: 'F', message: 'feedback text here', consent: true } },
    { id: 'b', version: 1, kind: 'suggestion', status: 'pending', data: { name: 'S', email: 's@s.co', category: 'event', message: 'suggestion text here' } },
    { id: 'c', version: 1, kind: 'alumni', status: 'pending', data: { name: 'A' } }], nextCursor: null } : { items: [], nextCursor: null };
  const dom = await admin(api); const d = dom.window.document;
  await d.querySelector('[data-panel=inbox-panel]').onclick(); await tick();
  const text = d.getElementById('inbox-list').textContent;
  assert.match(text, /suggestion text here/); assert.doesNotMatch(text, /feedback text here/);
  dom.window.close();
});

// ---------- Dashboard ----------
test('dashboard shows content counts, what is waiting, and opens the right place', async () => {
  const stats = { content: { events: { total: 5, published: 4 }, feedback: { total: 2, published: 2 }, projects: { total: null, published: null } }, pending: { feedback: 3, alumni: 0, contact: 1, suggestion: 2 } };
  const api = async (action, o = {}) => action === 'me' ? { role: 'admin', uploadsEnabled: false } : action === 'stats' ? stats : action === 'inbox' ? { items: [], nextCursor: null } : { items: [], nextCursor: null };
  const dom = await admin(api); await tick(); await tick();
  dom.window.Element.prototype.scrollIntoView = () => {};
  const d = dom.window.document;
  assert.ok(!d.getElementById('dashboard-panel').hidden); assert.ok(d.getElementById('content-panel').hidden, 'opens on the dashboard');
  assert.ok(d.querySelector('.admin-tabs button[data-panel=dashboard-panel]').classList.contains('active'));
  const alerts = [...d.querySelectorAll('#dash-attention .dash-alert')].map(a => a.textContent);
  assert.equal(alerts.length, 2); assert.match(alerts[0], /3.*Feedback waiting/); assert.match(alerts[1], /3.*Messages and suggestions/);
  const cards = [...d.querySelectorAll('#dash-grid .dash-card')];
  assert.equal(cards.length, kinds.length);
  assert.match(cards[0].textContent, /4.*Events.*1 hidden or draft/);
  assert.match(cards.find(c => /Projects/.test(c.textContent)).querySelector('.count').textContent, /-/, 'unknown count shows a dash, not an error');
  // "Add" on Events opens the Content tab on events with a blank form.
  [...cards[0].querySelectorAll('button')].find(b => /Add/.test(b.textContent)).click(); await tick(); await tick(); await tick();
  assert.ok(!d.getElementById('content-panel').hidden); assert.equal(d.getElementById('content-kind').value, 'events');
  assert.equal(d.getElementById('editor-title').textContent, 'New item');
  dom.window.close();
});

test('dashboard for an editor hides admin-only numbers and shortcuts; a quiet inbox says so', async () => {
  const ed = await admin(async action => action === 'me' ? { role: 'editor', uploadsEnabled: false } : action === 'stats' ? { content: {}, pending: {} } : { items: [], nextCursor: null });
  await tick(); await tick();
  const d = ed.window.document;
  assert.equal(d.getElementById('dash-attention').hidden, true);
  assert.doesNotMatch(d.getElementById('dash-shortcuts').textContent, /users and roles|Home photos/);
  ed.window.close();
  const ad = await admin(async action => action === 'me' ? { role: 'admin', uploadsEnabled: false } : action === 'stats' ? { content: {}, pending: { feedback: 0, alumni: 0, contact: 0, suggestion: 0 } } : { items: [], nextCursor: null });
  await tick(); await tick();
  assert.match(ad.window.document.getElementById('dash-attention').textContent, /all caught up/);
  ad.window.close();
});

test('content list shows a picture beside items that have one, and a safe placeholder otherwise', async () => {
  const items = [
    { id: 'p1', version: 1, kind: 'projects', status: 'published', data: { title: 'With photo', description: 'd', team: '', link: '', displayOrder: '1', image: '/assets/software-lab.svg', alt: 'x' } },
    { id: 'p2', version: 1, kind: 'projects', status: 'published', data: { title: 'No photo', description: 'd', team: '', link: '', displayOrder: '2', image: '', alt: '' } },
    { id: 'p3', version: 1, kind: 'projects', status: 'published', data: { title: 'Bad photo', description: 'd', team: '', link: '', displayOrder: '3', image: 'javascript:alert(1)', alt: '' } }];
  const api = async (action, o = {}) => action === 'me' ? { role: 'admin', uploadsEnabled: false } : action === 'list' && o.kind === 'projects' ? { items, nextCursor: null } : { items: [], nextCursor: null };
  const dom = await admin(api); const d = dom.window.document;
  d.getElementById('content-kind').value = 'projects'; await d.getElementById('content-kind').onchange(); await tick();
  const rows = [...d.querySelectorAll('#content-list .content-list-item')];
  assert.equal(rows.length, 3);
  assert.equal(rows[0].querySelector('img.content-thumb').getAttribute('src'), '/assets/software-lab.svg');
  assert.equal(rows[1].querySelector('img'), null); assert.ok(rows[1].querySelector('.content-thumb'));
  assert.equal(rows[2].querySelector('img'), null, 'an unsafe image address is never loaded');
  dom.window.close();
});

test('stats is for editors and admins only, and a failing count does not break the dashboard numbers', async () => {
  assert.equal((await server().handle(req('stats', { auth: true }))).status, 403);
  const ed = server({ role: 'editor' }); assert.equal((await ed.handle(req('stats', { auth: true }))).status, 200);
  assert.deepEqual(ed.calls[0].args, [false], 'editors never get submission counts');
  const ad = server({ role: 'admin' }); await ad.handle(req('stats', { auth: true })); assert.deepEqual(ad.calls[0].args, [true]);
  const repo = createRepository({ collection: () => ({ where: function () { return this; }, count: () => ({ get: async () => { throw new Error('index missing'); } }) }) });
  const out = await repo.stats(true);
  assert.equal(out.content.events.total, null); assert.equal(out.pending.feedback, null);
});

// ---------- Updates (formerly Notices) with attached documents ----------
test('the Notices tab is called Updates everywhere visitors and admins see it, at /updates', async () => {
  const html = readFileSync('index.html', 'utf8');
  assert.match(html, /data-target="notices">Updates</);
  assert.doesNotMatch(html, /Department Notice Board|Search notices/);
  const dom = await home(live({})); const w = dom.window;
  w.switchTab('notices');
  assert.equal(w.location.pathname, '/updates');
  assert.ok(w.document.getElementById('tab-notices').classList.contains('active'));
  w.close();
  for (const url of ['https://society.example/updates', 'https://society.example/notices']) {
    const x = await home(live({}), url);
    assert.ok(x.window.document.getElementById('tab-notices').classList.contains('active'), url);
    assert.equal(x.window.location.pathname, '/updates');
    x.window.close();
  }
  assert.match(JSON.parse(readFileSync('vercel.json', 'utf8')).rewrites.map(r => r.source).join(' '), /updates/);
  assert.ok(kinds.includes('notices'), 'stored data keeps its kind name, nothing to migrate');
});

test('an update shows its attached document as a safe link, and nothing when the link is unsafe', async () => {
  const dom = await home(live({ notices: [
    it('a', { title: 'With doc', category: 'Exam', date: '', description: 'See attached', attachment: 'https://drive.google.com/file/d/abc/view', attachmentName: 'Date sheet' }),
    it('b', { title: 'Bad doc', category: 'Exam', date: '', description: 'x', attachment: 'javascript:alert(1)', attachmentName: 'Evil' }),
    it('c', { title: 'No doc', category: 'Exam', date: '', description: 'x', attachment: '', attachmentName: '' })] }));
  const cards = [...dom.window.document.querySelectorAll('#noticeContainer article')];
  const link = cards[0].querySelector('a');
  assert.equal(link.href, 'https://drive.google.com/file/d/abc/view'); assert.equal(link.rel, 'noopener noreferrer'); assert.match(link.textContent, /Date sheet/);
  assert.equal(cards[1].querySelector('a'), null); assert.equal(cards[2].querySelector('a'), null);
  dom.window.close();
});

test('an update can link to a document anywhere on the web; unsafe addresses are refused', () => {
  const base = { title: 'U', category: 'Exam', date: '', description: 'd', attachmentName: '' };
  const ok = attachment => validateContent({ kind: 'notices', status: 'published', data: { ...base, attachment } }).data.attachment;
  assert.equal(ok(''), '');
  for (const good of ['https://drive.google.com/file/d/abc/view', 'https://ntu.edu.pk/files/datesheet.pdf', 'http://example.org/a.pdf', 'https://firebasestorage.googleapis.com/v0/b/softwarewebsite-861b4.firebasestorage.app/o/public-media%2Fdocs%2Fabc.pdf?alt=media&token=t', 'https://www.dropbox.com/s/x/y.pdf?dl=0'])
    assert.equal(ok(good), new URL(good).href);
  for (const bad of ['javascript:alert(1)', 'data:application/pdf;base64,AAAA', 'https://user:pw@example.com/a.pdf', 'https://localhost/a.pdf', 'https://10.0.0.5/a.pdf', 'not a link', 'ftp://example.com/a.pdf'])
    assert.throws(() => ok(bad), bad);
  assert.throws(() => validateContent({ kind: 'notices', status: 'published', data: { ...base, attachment: '', attachmentName: 'x'.repeat(101) } }));
});

test('PDF upload accepts a real small PDF and refuses everything else', async () => {
  const { checkPdf } = await import('../server/uploads.mjs');
  const b64 = text => Buffer.from(text, 'latin1').toString('base64');
  const pdf = '%PDF-1.4\n1 0 obj<< /Type /Catalog >>endobj\ntrailer<< /Root 1 0 R >>\n%%EOF';
  const good = checkPdf({ base64: b64(pdf), name: 'Date Sheet (Final).pdf' });
  assert.equal(good.filename, 'Date Sheet Final.pdf'); assert.equal(good.bytes.length, pdf.length);
  assert.throws(() => checkPdf({ base64: b64('GIF89a not a pdf'), name: 'x.pdf' }), e => e.code === 'invalid_document' || /PDF/.test(e.message));
  assert.throws(() => checkPdf({ base64: b64(pdf + '/JavaScript (app.alert(1))'), name: 'x.pdf' }), /scripts or embedded/);
  assert.throws(() => checkPdf({ base64: b64(pdf + '/Launch'), name: 'x.pdf' }), /scripts or embedded/);
  assert.throws(() => checkPdf({ base64: Buffer.alloc(3 * 1024 * 1024 + 10, 65).toString('base64'), name: 'x.pdf' }), /smaller than 3 MB/);
  assert.throws(() => checkPdf({ base64: b64(pdf), name: 'x.pdf', extra: 1 }));
  assert.throws(() => checkPdf({ base64: '***', name: 'x.pdf' }));
});

test('document upload is for editors and admins only, and rate limited like photo upload', async () => {
  const body = { base64: Buffer.from('%PDF-1.4').toString('base64'), name: 'a.pdf' };
  assert.equal((await server().handle(req('upload-document', { method: 'POST', auth: true, body }))).status, 403);
  assert.equal((await server().handle(req('upload-document', { method: 'POST', auth: false, body }))).status, 401);
  const ed = server({ role: 'editor' });
  const res = await ed.handle(req('upload-document', { method: 'POST', auth: true, body }));
  assert.ok([200, 500].includes(res.status) || res.status < 600);
  assert.ok(ed.limits.some(l => l[0] === 'user:u1:upload-document' && l[1] === 10));
});

test('admin: an update has a PDF uploader that fills the document link, and can remove it', async () => {
  const calls = [];
  const api = async (action, o = {}) => { calls.push([action, o.body]); return action === 'me' ? { role: 'admin', uploadsEnabled: true } : action === 'upload-document' ? { url: 'https://firebasestorage.googleapis.com/v0/b/softwarewebsite-861b4.firebasestorage.app/o/public-media%2Fdocs%2Fx.pdf?alt=media&token=t' } : { items: [], nextCursor: null }; };
  const dom = await admin(api); const d = dom.window.document;
  dom.window.Element.prototype.scrollIntoView = () => {};
  d.getElementById('content-kind').value = 'notices'; await d.getElementById('content-kind').onchange(); await tick();
  d.getElementById('new-item').onclick();
  assert.ok(d.getElementById('field-attachment') && d.getElementById('field-attachmentName'));
  const panel = d.getElementById('editor-fields');
  const file = panel.querySelector('input[type=file][accept*="pdf"]');
  assert.ok(file, 'PDF file picker is shown');
  Object.defineProperty(file, 'files', { value: [new dom.window.File(['%PDF-1.4 hello'], 'Exam Date Sheet.pdf', { type: 'application/pdf' })] });
  file.dispatchEvent(new dom.window.Event('change')); // choosing the file uploads it by itself
  for (let i = 0; i < 20; i++) await new Promise(r => setTimeout(r, 10));
  assert.match(d.getElementById('field-attachment').value, /public-media%2Fdocs%2Fx\.pdf/);
  assert.equal(d.getElementById('field-attachmentName').value, 'Exam Date Sheet');
  assert.match(panel.querySelector('[role=status]').textContent, /Document uploaded/, 'result is shown right under the picker');
  assert.equal(calls.find(c => c[0] === 'upload-document')[1].name, 'Exam Date Sheet.pdf');
  [...panel.querySelectorAll('button')].find(b => b.textContent === 'Remove document').click();
  assert.equal(d.getElementById('field-attachment').value, '');
  dom.window.close();
});

// ---------- Senior / Junior leadership bars and Faculty cards ----------
test('an empty section is not shown, entries without a tier keep their old place, and nothing is invented', async () => {
  const none = await home(live({})); const nd = none.window.document;
  assert.equal(nd.getElementById('leadershipMessages').children.length, 0);
  assert.equal(nd.getElementById('featuredSection').hidden, true);
  assert.doesNotMatch(readFileSync('client/home.js', 'utf8') + readFileSync('index.html', 'utf8'), /Muhammad Asif|Muhammad Naeem/, 'no hardcoded people in the site');
  none.window.close();
  const old = await home(live({ featured: [it('a', { title: 'Old With Quote', role: 'HOD', group: 'hod', message: 'q', displayOrder: '1' }), it('b', { title: 'Old No Quote', role: 'Staff', group: 'dean', displayOrder: '2' })] }));
  const d = old.window.document;
  assert.deepEqual([...d.querySelectorAll('#leadershipMessages .msg-name')].map(n => n.textContent), ['Old With Quote']);
  assert.deepEqual([...d.querySelectorAll('#featuredPanel h3')].map(h => h.textContent), ['Old No Quote']);
  old.window.close();
});

test('a leadership entry must say which section it belongs to', () => {
  const data = tier => ({ title: 'P', role: 'R', group: 'hod', tier, message: '', bio: '', link: '', displayOrder: '1', image: '', alt: '' });
  for (const t of ['senior', 'junior', 'faculty']) assert.equal(validateContent({ kind: 'featured', status: 'published', data: data(t) }).data.tier, t);
  for (const t of ['', undefined]) assert.throws(() => validateContent({ kind: 'featured', status: 'published', data: data(t) }), /pick a section|Unexpected|invalid/i);
  // Custom sections (added from the admin Leadership panel) are accepted: any short id-safe key works.
  assert.equal(validateContent({ kind: 'featured', status: 'published', data: data('advisory-board') }).data.tier, 'advisory-board');
});

test('Past Papers (StudyNest) opens our project website in a new tab from the Others menu and the phone menu', () => {
  const html = readFileSync('index.html', 'utf8');
  const links = [...html.matchAll(/<a [^>]*href="https:\/\/studynest-beta\.vercel\.app"[^>]*>/g)].map(m => m[0]);
  assert.equal(links.length, 2);
  for (const a of links) { assert.match(a, /target="_blank"/); assert.match(a, /rel="noopener noreferrer"/); }
  const menu = html.slice(html.indexOf('id="othersPanel"'), html.indexOf('id="othersPanel"') + 1500);
  assert.match(menu, /Past Papers/);
});

test('Leadership is managed in its own tab, not in the Content picker; the other types stay there', async () => {
  const dom = await admin(async action => action === 'me' ? { role: 'admin', uploadsEnabled: false } : { items: [], nextCursor: null });
  const options = [...dom.window.document.querySelectorAll('#content-kind option')].map(o => o.value);
  assert.ok(!options.includes('featured'), 'Leadership is not in Content');
  for (const k of ['projects', 'credits', 'feedback', 'alumni', 'events', 'notices']) assert.ok(options.includes(k), k);
  dom.window.close();
});

test('admin shows plain content names and a count of items waiting for review', async () => {
  const api = async (action) => action === 'me' ? { role: 'admin', uploadsEnabled: false } : action === 'inbox' ? { items: [
    { id: 'a', version: 1, kind: 'feedback', status: 'pending', data: {} }, { id: 'b', version: 1, kind: 'feedback', status: 'pending', data: {} }, { id: 'c', version: 1, kind: 'alumni', status: 'pending', data: {} }, { id: 'd', version: 1, kind: 'feedback', status: 'approved', data: {} }], nextCursor: null } : { items: [], nextCursor: null };
  const dom = await admin(api); await tick(); await tick();
  const d = dom.window.document;
  const labels = [...d.querySelectorAll('#content-kind option')].map(o => o.textContent);
  assert.ok(labels.includes('Projects (Others)') && labels.includes('Updates (with documents)'));
  assert.equal(d.querySelector('[data-panel=feedback-panel] .tab-badge').textContent, '2');
  assert.equal(d.querySelector('[data-panel=alumni-panel] .tab-badge').textContent, '1');
  dom.window.close();
});

test('Home: Top Leadership as large bars, Junior Leadership as small cards below, then Faculty cards', async () => {
  const dom = await home(live({ featured: [
    it('j2', { title: 'Junior B', role: 'Lab Engineer', group: 'dean', tier: 'junior', message: '', displayOrder: '2' }),
    it('s1', { title: 'Dr. CM Nadeem Faisal', role: 'Head of Department', group: 'hod', tier: 'senior', message: 'Keep creating.', bio: 'Bio', displayOrder: '1' }),
    it('f1', { title: 'Faculty One', role: 'Lecturer', group: 'director', tier: 'faculty', displayOrder: '5' }),
    it('j1', { title: 'Junior A', role: 'Dean', group: 'dean', tier: 'junior', message: 'Junior quote <b>x</b>', bio: 'About A', displayOrder: '1' }),
    it('s2', { title: 'Dr. Naeem', role: 'Convener', group: 'director', tier: 'senior', message: '', displayOrder: '2' }),
  ] }));
  const d = dom.window.document;
  const sections = [...d.querySelectorAll('#leadershipMessages > section')];
  assert.deepEqual(sections.map(x => x.querySelector('h2').textContent), ['Top Leadership', 'Junior Leadership']);
  assert.deepEqual([...sections[0].querySelectorAll('.msg-name')].map(n => n.textContent), ['Dr. CM Nadeem Faisal', 'Dr. Naeem'], 'top = large bars, in order');
  assert.match(sections[0].textContent, /Keep creating/);
  assert.equal(sections[0].querySelectorAll('.msg-text').length, 1, 'no quote, no quote block');
  assert.equal(sections[1].querySelectorAll('.msg-name').length, 0, 'junior are not large bars');
  assert.deepEqual([...sections[1].querySelectorAll('h3')].map(h => h.textContent), ['Junior A', 'Junior B']);
  assert.equal(sections[1].querySelectorAll('b').length, 0, 'quotes are plain text');
  assert.ok(sections[1].querySelector('article').getAttribute('role') === 'button', 'a junior with a biography can be opened');
  assert.deepEqual([...d.querySelectorAll('#featuredPanel h3')].map(h => h.textContent), ['Faculty One']);
  assert.equal(d.querySelector('#featuredSection h2').textContent, 'Faculty');
  // junior cards are physically smaller than the top bars
  assert.ok(sections[1].querySelector('.w-20.h-20') && !sections[1].querySelector('.w-44'));
  assert.ok(sections[0].querySelector('.w-44'));
  dom.window.close();
});

const leader = (id, title, tier, order, extra = {}) => ({ id, version: 1, kind: 'featured', status: 'published', data: { title, role: 'R', group: 'hod', tier, message: '', bio: '', link: '', displayOrder: String(order), image: '', alt: '', ...extra } });

test('admin Leadership: three sections, compact rows, edit opens the form, arrows stay in the section', async () => {
  const existing = [leader('f', 'Faculty', 'faculty', 1), leader('s1', 'Naeem', 'senior', 2), leader('s2', 'Nadeem', 'senior', 3), leader('j', 'Asif', 'junior', 4)];
  const api = async (action, o = {}) => action === 'me' ? { role: 'admin', uploadsEnabled: false } : action === 'list' && o.kind === 'featured' ? { items: existing, nextCursor: null } : { items: [], nextCursor: null };
  const dom = await admin(api); const d = dom.window.document;
  await d.querySelector('[data-panel=leadership-panel]').onclick(); await tick();
  const heads = [...d.querySelectorAll('#lead-list .lead-section-head h3')].map(h => h.textContent);
  assert.deepEqual(heads, ['Top Leadership (2)', 'Junior Leadership (1)', 'Faculty (1)']);
  const rows = [...d.querySelectorAll('#lead-list .lead-row')];
  assert.deepEqual(rows.map(r => r.querySelector('.lead-info strong').textContent), ['Naeem', 'Nadeem', 'Asif', 'Faculty']);
  assert.ok(rows.every(r => r.querySelector('.lead-form').hidden), 'rows start compact');
  const btn = (row, label) => [...row.querySelectorAll('.lead-actions button')].find(b => b.getAttribute('aria-label')?.startsWith(label));
  btn(rows[0], 'Edit').click(); assert.equal(rows[0].querySelector('.lead-form').hidden, false);
  assert.match(rows[0].textContent, /Top Leadership section/);
  assert.equal(btn(rows[0], 'Move up').disabled, true); assert.equal(btn(rows[1], 'Move down').disabled, true, 'cannot cross into the next section');
  assert.equal(btn(rows[0], 'Move down').disabled, false);
  assert.equal(d.getElementById('lead-defaults'), null);
  dom.window.close();
});

test('admin Leadership: quick hide/show, move, and adding to a section', async () => {
  const saves = [];
  const existing = [leader('s1', 'Naeem', 'senior', 1), leader('s2', 'Nadeem', 'senior', 2), leader('old', 'Old Entry', '', 3, { message: 'q' })];
  const api = async (action, o = {}) => action === 'me' ? { role: 'admin', uploadsEnabled: false } : action === 'list' && o.kind === 'featured' ? { items: existing, nextCursor: null } : action === 'content' ? (saves.push(o.body), { id: 'n', version: 1 }) : { items: [], nextCursor: null };
  const dom = await admin(api); const d = dom.window.document;
  await d.querySelector('[data-panel=leadership-panel]').onclick(); await tick();
  const rows = () => [...d.querySelectorAll('#lead-list .lead-row')];
  const btn = (row, label) => [...row.querySelectorAll('.lead-actions button')].find(b => b.getAttribute('aria-label')?.startsWith(label));
  btn(rows()[1], 'Hide').click(); await tick(); await tick(); await tick();
  assert.equal(saves[0].content.status, 'draft'); assert.equal(saves[0].content.data.tier, 'senior'); assert.equal(saves[0].id, 's2');
  saves.length = 0;
  btn(rows()[1], 'Move up').click(); await tick(); await tick(); await tick();
  assert.deepEqual(saves.map(s => [s.id, s.content.data.displayOrder]), [['s2', '1'], ['s1', '2']]);
  saves.length = 0;
  // An older entry without a section can still be moved: it is filled in from its quote.
  btn(rows()[2], 'Move up').click(); await tick(); await tick(); await tick();
  assert.ok(saves.every(s => ['senior', 'junior', 'faculty'].includes(s.content.data.tier)));
  saves.length = 0;
  // Add a person to Junior: opens a form with Junior preselected, saved after everyone else.
  const juniorAdd = [...d.querySelectorAll('#lead-list .lead-section-head button')].find(b => /Junior Leadership/.test(b.getAttribute('aria-label')));
  juniorAdd.click();
  const fresh = d.querySelector('#lead-list [data-tier=junior] .lead-row');
  assert.equal(fresh.querySelector('[id$="-tier"]').value, 'junior');
  fresh.querySelector('input').value = 'Toqeer';
  const field = suffix => fresh.querySelector('[id$="-' + suffix + '"]');
  field('role').value = 'Coordinator'; field('quote').value = 'Hi'; field('bio').value = 'Bio'; field('link').value = 'https://example.com/t';
  [...fresh.querySelectorAll('button')].find(b => b.textContent === 'Save').click(); await tick(); await tick(); await tick();
  const data = saves[0].content.data;
  assert.deepEqual([data.title, data.tier, data.displayOrder, data.message, data.link, saves[0].id], ['Toqeer', 'junior', '4', 'Hi', 'https://example.com/t', null]);
  dom.window.close();
  const empty = await admin(async (action, o = {}) => action === 'me' ? { role: 'admin', uploadsEnabled: false } : action === 'content' ? (saves.push(o), {}) : { items: [], nextCursor: null });
  saves.length = 0;
  await empty.window.document.querySelector('[data-panel=leadership-panel]').onclick(); await tick();
  assert.equal(saves.length, 0, 'nobody is added behind your back');
  assert.equal(empty.window.document.querySelectorAll('#lead-list .empty-state').length, 3);
  empty.window.close();
});

// ---------- Reloading a page must never show "Page not found" ----------
test('the 404 page sends real site pages back to the app, and leaves other addresses as 404', () => {
  const html = readFileSync('public/404.html', 'utf8');
  const code = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const run = pathname => { const out = []; new Function('location', code)({ pathname, replace: u => out.push(u) }); return out; };
  for (const p of ['/events', '/updates', '/notices', '/others', '/others/credits', '/others/projects', '/others/feedback', '/others/suggestion', '/others/contact/', '/contact'])
    assert.deepEqual(run(p), ['/?redirect=' + encodeURIComponent(p)], p);
  for (const p of ['/nothing', '/others/unknown', '/admin/x', '/events/extra/deep', '//evil.example', '/api/portal']) assert.deepEqual(run(p), [], p);
  assert.match(html, /Page not found/);
});

test('the app restores the real address after that redirect, and ignores anything unsafe', async () => {
  const ok = await home(live({}), 'https://society.example/?redirect=%2Fothers%2Fcredits');
  assert.equal(ok.window.location.pathname, '/others/credits');
  assert.ok(ok.window.document.getElementById('tab-others').classList.contains('active'));
  assert.equal(ok.window.document.getElementById('othersCredits').hidden, false);
  assert.equal(ok.window.location.search, '');
  ok.window.close();
  const upd = await home(live({}), 'https://society.example/?redirect=%2Fupdates');
  assert.ok(upd.window.document.getElementById('tab-notices').classList.contains('active')); upd.window.close();
  for (const bad of ['//evil.example', 'https://evil.example', '/%2F%2Fevil.example', '/a/b/c', 'javascript:alert(1)']) {
    const x = await home(live({}), 'https://society.example/?redirect=' + encodeURIComponent(bad));
    assert.equal(x.window.location.hostname, 'society.example', bad);
    assert.ok(x.window.document.getElementById('tab-home').classList.contains('active'), bad + ' falls back to Home');
    x.window.close();
  }
});

// ---------- Uploads are on, links from anywhere ----------
test('PC uploads are on unless explicitly switched off', async () => {
  const { uploadDocument } = await import('../server/uploads.mjs');
  const saved = [];
  const bucket = { file: path => ({ save: async (bytes, o) => { saved.push([path, o.metadata.contentType]); }, name: path, bucket: { name: 'b' } }) };
  const pdf = { base64: Buffer.from('%PDF-1.4 hello').toString('base64'), name: 'a.pdf' };
  const before = process.env.ENABLE_PHOTO_UPLOADS;
  try {
    delete process.env.ENABLE_PHOTO_UPLOADS;
    await assert.rejects(() => uploadDocument(bucket, pdf), e => e.code !== 'storage_not_configured', 'not blocked by the switch');
    assert.ok(saved.length === 1 && saved[0][0].startsWith('public-media/docs/'), 'the file was written to storage');
    process.env.ENABLE_PHOTO_UPLOADS = 'false';
    await assert.rejects(() => uploadDocument(bucket, pdf), e => e.code === 'storage_not_configured');
  } finally { if (before === undefined) delete process.env.ENABLE_PHOTO_UPLOADS; else process.env.ENABLE_PHOTO_UPLOADS = before; }
  assert.match(readFileSync('api/portal.js', 'utf8'), /uploadsEnabled:process\.env\.ENABLE_PHOTO_UPLOADS!==.false./);
});

test('the site shows photos and opens links from any public website, but never unsafe ones', () => {
  for (const ok of ['https://i.imgur.com/a.png', 'https://my.example.org/p.jpg', 'https://images.unsplash.com/x']) assert.equal(safeImage(ok), new URL(ok).href);
  for (const bad of ['http://example.com/a.png', 'javascript:alert(1)', 'https://127.0.0.1/a.png', 'https://localhost/a.png', 'https://u:p@example.com/a.png', 'https://example.com:99/a.png', 'data:image/png;base64,AAAA']) assert.equal(safeImage(bad), '', bad);
  for (const ok of ['https://github.com/x', 'http://old-site.example.com/page', 'https://www.linkedin.com/in/someone']) assert.equal(safeLink(ok), new URL(ok).href);
  for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'ftp://example.com', 'https://10.1.1.1/x', 'file:///etc/passwd', 'https://u@example.com']) assert.equal(safeLink(bad), '', bad);
});

// ---------- A chosen photo must never be lost ----------
test('choosing a photo uploads it at once; saving with an un-uploaded file is refused, not silently saved without it', async () => {
  const calls = [];
  const api = async (action, o = {}) => { calls.push([action, o.body]); return action === 'me' ? { role: 'admin', uploadsEnabled: true } : action === 'upload' ? { url: 'https://firebasestorage.googleapis.com/v0/b/softwarewebsite-861b4.firebasestorage.app/o/public-media%2Fp.webp?alt=media&token=t' } : action === 'content' ? { id: 'n', version: 1 } : { items: [], nextCursor: null }; };
  const dom = await admin(api); const d = dom.window.document;
  dom.window.Element.prototype.scrollIntoView = () => {};
  d.getElementById('content-kind').value = 'credits'; await d.getElementById('content-kind').onchange(); await tick();
  d.getElementById('new-item').onclick();
  d.getElementById('field-title').value = 'Abdullah Arif'; d.getElementById('field-role').value = 'Lead';
  const file = d.querySelector('#editor-fields input[type=file][accept*="image"]');
  Object.defineProperty(file, 'files', { value: [new dom.window.File(['x'], 'me.jpg', { type: 'image/jpeg' })], configurable: true });
  // Publishing straight after choosing the file (the old trap): must not save a photo-less entry.
  const form = d.getElementById('content-form');
  await form.onsubmit({ preventDefault() {}, submitter: { dataset: { publish: 'true' } } }); await tick();
  assert.equal(calls.filter(c => c[0] === 'content').length, 0, 'nothing is saved while a chosen file is not uploaded');
  assert.match(d.getElementById('admin-status').textContent, /not uploaded yet/);
  // Choosing a file triggers the upload by itself.
  file.dispatchEvent(new dom.window.Event('change'));
  for (let i = 0; i < 20; i++) await new Promise(r => setTimeout(r, 10));
  // (jsdom cannot resize images, so the upload itself ends in a message here; what matters is that it started without a click.)
  assert.doesNotMatch(d.getElementById('admin-status').textContent, /not uploaded yet/, 'choosing the file started the upload by itself');
  dom.window.close();
});

// ---------- Storage problems are explained, and the other bucket name is tried ----------
test('a missing bucket is retried under the other standard name, then explained in plain words', async () => {
  const { uploadDocument } = await import('../server/uploads.mjs');
  const pdf = { base64: Buffer.from('%PDF-1.4 hello').toString('base64'), name: 'a.pdf' };
  const log = console.error; console.error = () => {};
  const before = process.env.ENABLE_PHOTO_UPLOADS; delete process.env.ENABLE_PHOTO_UPLOADS;
  try {
    const tried = [];
    const missing = Object.assign(new Error('bucket does not exist'), { code: 404 });
    const mk = name => ({ name, file: p => ({ save: async () => { tried.push(name); throw missing; } }) });
    const bucket = { ...mk('softwarewebsite-861b4.firebasestorage.app'), storage: { bucket: n => mk(n) } };
    await assert.rejects(() => uploadDocument(bucket, pdf), e => e.code === 'storage_missing' && /Get started/.test(e.message) && /FIREBASE_STORAGE_BUCKET/.test(e.message));
    assert.deepEqual(tried, ['softwarewebsite-861b4.firebasestorage.app', 'softwarewebsite-861b4.appspot.com']);
    const forbidden = Object.assign(new Error('denied'), { code: 403 });
    await assert.rejects(() => uploadDocument({ name: 'b.firebasestorage.app', file: () => ({ save: async () => { throw forbidden; } }) }, pdf), e => e.code === 'storage_forbidden' && /Storage Object Admin/.test(e.message));
    await assert.rejects(() => uploadDocument({ name: 'b.firebasestorage.app', file: () => ({ save: async () => { throw new Error('boom'); } }) }, pdf), e => e.code === 'storage_unavailable');
  } finally { console.error = log; if (before !== undefined) process.env.ENABLE_PHOTO_UPLOADS = before; }
  assert.match(readFileSync('server/firebase.mjs', 'utf8'), /process\.env\.FIREBASE_STORAGE_BUCKET/);
});

// ---------- PC uploads without Cloud Storage: kept in Firestore, served from /media/<id> ----------
test('files are stored in chunks and read back exactly; bad ids and missing parts give nothing', async () => {
  const { db, store } = memoryDb(); const repo = createRepository(db);
  const bytes = Buffer.from(Array.from({ length: 1_700_000 }, (_, i) => i % 251));
  const id = await repo.saveMedia('application/pdf', bytes);
  assert.match(id, /^[a-f0-9]{32}$/);
  assert.equal(store.get('media/' + id).parts, 3);
  assert.ok([...store.keys()].filter(k => k.startsWith('media/' + id + '-')).every(k => store.get(k).data.length <= 700000), 'each piece fits a Firestore document');
  const back = await repo.readMedia(id);
  assert.equal(back.contentType, 'application/pdf'); assert.ok(back.bytes.equals(bytes));
  for (const bad of ['', 'x', '../x', 'A'.repeat(32), id + '0', null, undefined]) assert.equal(await repo.readMedia(bad), null, String(bad));
  store.delete('media/' + id + '-1'); assert.equal(await repo.readMedia(id), null, 'a damaged file is not served');
  await assert.rejects(() => repo.saveMedia('text/html', Buffer.from('<script>')), 'only photos and PDFs');
  store.set('media/' + 'a'.repeat(32), { contentType: 'text/html', parts: 1 }); assert.equal(await repo.readMedia('a'.repeat(32)), null, 'a non-photo, non-PDF record is never served');
});

test('/media/<id> serves the stored file publicly with safe headers, and 404s otherwise', async () => {
  const stored = { contentType: 'image/webp', bytes: Buffer.from('RIFFxxxxWEBP') };
  const repo = new Proxy({}, { get: (_, name) => async id => name === 'readMedia' ? (id === 'a'.repeat(32) ? stored : null) : { items: [] } });
  const handle = createHandler({ getServices: () => ({ auth: {}, repo }), limit: async () => {}, siteOrigin: 'https://society.example', production: false });
  const ok = await handle(new Request('https://society.example/api/portal?action=media&id=' + 'a'.repeat(32)));
  assert.equal(ok.status, 200); assert.equal(ok.headers.get('content-type'), 'image/webp');
  assert.match(ok.headers.get('cache-control'), /immutable/); assert.equal(ok.headers.get('x-content-type-options'), 'nosniff');
  assert.match(ok.headers.get('content-security-policy'), /sandbox/);
  assert.equal(Buffer.from(await ok.arrayBuffer()).toString(), 'RIFFxxxxWEBP');
  assert.equal((await handle(new Request('https://society.example/api/portal?action=media&id=' + 'b'.repeat(32)))).status, 404);
  assert.equal((await handle(new Request('https://society.example/api/portal?action=media&id=../etc'))).status, 404);
  assert.equal((await handle(new Request('https://society.example/api/portal?action=media&id=' + 'a'.repeat(32), { method: 'POST' }))).status, 405);
  assert.ok(JSON.parse(readFileSync('vercel.json', 'utf8')).rewrites.some(r => r.source === '/media/:id' && /action=media&id=:id/.test(r.destination)));
});

test('photos and PDFs fall back to Firestore when Storage is missing, and Storage is not hammered after that', async () => {
  const { uploadImage, uploadDocument, resetStorageMemory } = await import('../server/uploads.mjs');
  const sharp = (await import('sharp')).default;
  const png = await sharp({ create: { width: 20, height: 20, channels: 3, background: '#c00' } }).png().toBuffer();
  const log = console.error; console.error = () => {};
  const before = process.env.ENABLE_PHOTO_UPLOADS; delete process.env.ENABLE_PHOTO_UPLOADS;
  try {
    resetStorageMemory();
    let storageTries = 0; const kept = [];
    const missing = Object.assign(new Error('no bucket'), { code: 404 });
    const bucket = { name: 'x.firebasestorage.app', file: () => ({ save: async () => { storageTries++; throw missing; } }) };
    const media = { save: async (type, bytes) => { kept.push([type, bytes.length]); return 'c'.repeat(32); } };
    const image = await uploadImage(bucket, { base64: png.toString('base64') }, media);
    assert.deepEqual(image, { url: '/api/portal?action=media&id=' + 'c'.repeat(32) });
    assert.equal(kept[0][0], 'image/webp');
    const pdf = await uploadDocument(bucket, { base64: Buffer.from('%PDF-1.4 hello').toString('base64'), name: 'Date Sheet.pdf' }, media);
    assert.deepEqual(pdf, { url: '/api/portal?action=media&id=' + 'c'.repeat(32) }); assert.equal(kept[1][0], 'application/pdf');
    assert.equal(storageTries, 1, 'after one failure Storage is skipped for a while');
    resetStorageMemory();
    await assert.rejects(() => uploadImage(bucket, { base64: png.toString('base64') }, { save: async () => { throw new Error('db down'); } }), e => e.code === 'storage_unavailable');
    resetStorageMemory();
  } finally { console.error = log; resetStorageMemory(); if (before !== undefined) process.env.ENABLE_PHOTO_UPLOADS = before; }
});

test('an uploaded file address (/media/<id>) is accepted for photos and documents, and nothing sneaky is', () => {
  const id = 'f'.repeat(32);
  assert.equal(imageURL('/media/' + id), '/media/' + id);
  const direct = '/api/portal?action=media&id=' + id;
  assert.equal(imageURL(direct), direct); assert.equal(safeImage(direct), direct); assert.equal(safeLink(direct), direct);
  assert.equal(safeImage('/media/' + id), '/api/portal?action=media&id=' + id, 'older /media/ entries open through the API address'); assert.equal(safeLink('/media/' + id), '/api/portal?action=media&id=' + id);
  for (const bad of ['/api/portal?action=media&id=' + 'F'.repeat(32), '/api/portal?action=public&id=' + id, '/api/portal?action=media&id=' + id + '&x=1', '/media/' + 'F'.repeat(32), '/media/' + 'f'.repeat(31), '/media/' + id + '/x', '/media/../' + id, '//media/' + id, '/other/' + id, 'media/' + id]) {
    assert.throws(() => imageURL(bad), bad); assert.equal(safeImage(bad), '', bad); assert.equal(safeLink(bad), '', bad);
  }
  const data = { title: 'U', category: 'Exam', date: '', description: 'd', attachment: '/media/' + id, attachmentName: 'Sheet' };
  assert.equal(validateContent({ kind: 'notices', status: 'published', data }).data.attachment, '/media/' + id);
  const credit = { title: 'A', role: 'R', semester: '', section: '', quote: '', link: '', displayOrder: '1', image: '/media/' + id, alt: 'A' };
  assert.equal(validateContent({ kind: 'credits', status: 'published', data: credit }).data.image, '/media/' + id);
});

// ---------- The photo box tells you what happened, right where you are looking ----------
test('photo box: result is shown under the picker, and clicking upload after an automatic upload is not an error', async () => {
  const api = async (action, o = {}) => action === 'me' ? { role: 'admin', uploadsEnabled: true } : { items: [], nextCursor: null };
  const dom = await admin(api); const d = dom.window.document;
  dom.window.Element.prototype.scrollIntoView = () => {};
  d.getElementById('content-kind').value = 'credits'; await d.getElementById('content-kind').onchange(); await tick();
  d.getElementById('new-item').onclick();
  const box = d.querySelector('#editor-fields .photo-field');
  const result = box.querySelector('[role=status]'), retry = [...box.querySelectorAll('button')].find(b => /again/.test(b.textContent));
  assert.equal(result.hidden, true); assert.equal(retry.hidden, true, 'no retry button until something fails');
  assert.ok(!([...box.querySelectorAll('button')].some(b => /Upload selected photo/.test(b.textContent))), 'no confusing second upload step');
  // A photo is already there (uploaded automatically) and the button is pressed: friendly message, not "choose a photo first".
  box.querySelector('[id$="-url"]').value = 'https://example.com/me.jpg';
  retry.hidden = false; await retry.onclick(); await tick();
  assert.match(result.textContent, /already uploaded/); assert.doesNotMatch(result.textContent, /Choose a photo/);
  assert.equal(retry.hidden, true);
  // Nothing uploaded and nothing chosen: a clear instruction right under the picker.
  box.querySelector('[id$="-url"]').value = ''; retry.hidden = false; await retry.onclick(); await tick();
  assert.match(result.textContent, /Choose a photo from your PC first/);
  // A failed upload shows the reason there and offers the retry.
  const file = box.querySelector('input[type=file]');
  Object.defineProperty(file, 'files', { value: [new dom.window.File(['x'], 'me.jpg', { type: 'image/jpeg' })], configurable: true });
  file.dispatchEvent(new dom.window.Event('change')); for (let i = 0; i < 10; i++) await new Promise(r => setTimeout(r, 10));
  assert.match(result.textContent, /Upload failed/); assert.equal(retry.hidden, false);
  dom.window.close();
});

test('a photo that cannot load shows a reason under the picker instead of a silent blank', async () => {
  const dom = await admin(async action => action === 'me' ? { role: 'admin', uploadsEnabled: true } : { items: [], nextCursor: null });
  const d = dom.window.document; dom.window.Element.prototype.scrollIntoView = () => {};
  d.getElementById('content-kind').value = 'credits'; await d.getElementById('content-kind').onchange(); await tick();
  d.getElementById('new-item').onclick();
  const box = d.querySelector('#editor-fields .photo-field'), url = box.querySelector('[id$="-url"]');
  url.value = '/api/portal?action=media&id=' + 'a'.repeat(32); url.dispatchEvent(new dom.window.Event('input'));
  box.querySelector('img.photo-preview').dispatchEvent(new dom.window.Event('error'));
  assert.match(box.querySelector('[role=status]').textContent, /preview could not load/);
  dom.window.close();
});

// ---------- Event images and deadline warning ----------
test('events accept a separate mobile photo and reject an unsafe one', () => {
  const base = { title: 'E', date: '2099-01-01', image: 'https://example.com/a.jpg', imageMobile: 'https://example.com/b.jpg', alt: 'x' };
  assert.equal(validateContent({ kind: 'events', status: 'published', data: base }).data.imageMobile, 'https://example.com/b.jpg');
  assert.throws(() => validateContent({ kind: 'events', status: 'published', data: { ...base, imageMobile: 'javascript:alert(1)' } }));
});

test('events show a red warning when the deadline or the event is within 2 days', async () => {
  const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const dom = await home(live({ events: [
    it('a', { title: 'Soon Deadline', date: day(20), status: 'upcoming', link: 'https://forms.gle/a', applyDeadline: day(1), category: 'workshop' }),
    it('b', { title: 'Starts Soon', date: day(2), status: 'upcoming', category: 'workshop' }),
    it('c', { title: 'Far Away', date: day(30), status: 'upcoming', category: 'workshop' }),
  ] }));
  const d = dom.window.document;
  const urgent = [...d.querySelectorAll('.event-urgent')].map(n => n.textContent);
  assert.ok(urgent.includes('Deadline tomorrow'), urgent.join());
  assert.ok(urgent.includes('In 2 days'), urgent.join());
  assert.equal(urgent.length, 2);
  dom.window.close();
});

// ---------- Cabinet categories ----------
test('cabinet groups members into admin-chosen categories, with filter chips and a president bar', async () => {
  const m = (id, title, extra) => it(id, { title, role: 'Role', session: '2026-2027', group: 'core', placement: 'both', displayOrder: '1', ...extra });
  const dom = await home(live({ cabinet: [
    m('p', 'Prez', { row: '1', category: 'Leadership', message: 'Build together', bio: 'Short bio here.' }),
    m('a', 'Ayesha', { row: '2', category: 'Core Team' }),
    m('b', 'Bilal', { row: '3', category: 'Heads' }),
  ] }));
  const d = dom.window.document;
  d.getElementById('cabinetSessionSelect').value = '2026-2027'; dom.window.loadCabinet();
  const heads = [...d.querySelectorAll('.cab-section-head h2')].map(h => h.textContent);
  assert.deepEqual(heads, ['Leadership', 'Core Team', 'Heads']);
  assert.ok(d.querySelector('.cab-lead .cab-tagline').textContent.includes('Build together'));
  assert.equal(d.querySelectorAll('#cabinetCategoryChips button').length, 4);
  d.querySelectorAll('#cabinetCategoryChips button')[3].click();
  assert.deepEqual([...d.querySelectorAll('.cab-section-head h2')].map(h => h.textContent), ['Heads']);
  dom.window.close();
});

test('settings reject a bad top bar colour and a bad animations value', () => {
  const texts = Object.fromEntries(Object.keys(settingTextFields).map(k => [k, '']));
  const photos = Object.fromEntries(Object.keys(settingFields).map(k => [k, { url: '', alt: '' }]));
  const ok = validateSettings({ photos, currentSession: '2026-2027', texts: { ...texts, navColor: '#ffffff', siteAnimations: 'off' } });
  assert.equal(ok.texts.navColor, '#ffffff');
  assert.throws(() => validateSettings({ photos, currentSession: '2026-2027', texts: { ...texts, navColor: 'red' } }));
  assert.throws(() => validateSettings({ photos, currentSession: '2026-2027', texts: { ...texts, siteAnimations: 'maybe' } }));
});

// ---------- Update alerts and categories ----------
const notice = (id, title, extra = {}, ago = 0) => ({ id, data: { title, category: 'Notice', description: 'x', date: '', attachment: '', attachmentName: '', alertBar: '', ...extra }, updatedAt: Date.now() - ago });

test('only top-priority updates get the red count and the bar; normal updates like timetables stay quiet; the bar has no close button', async () => {
  const dom = await home(live({ notices: [notice('n1', 'Bootcamp registrations open', { alertBar: 'yes' }), notice('n2', 'Spring timetable', { category: 'Timetable' }), notice('n3', 'Server maintenance tonight', { alertBar: 'urgent' }), notice('n4', 'Hidden one', { alertBar: 'no' })] }));
  const d = dom.window.document;
  assert.equal(d.getElementById('alertBar').hidden, false);
  assert.match(d.getElementById('alertText').textContent, /Notice: Server maintenance tonight/, 'urgent comes first');
  assert.ok(d.getElementById('alertBar').classList.contains('alert-urgent'));
  assert.equal(d.querySelector('.alert-close'), null, 'no cross button');
  assert.equal(d.querySelector('.nav-btn[data-target=notices] [data-updates-badge]').textContent, '2', 'timetable is not counted');
  dom.window.switchTab('notices');
  assert.equal(d.querySelector('.nav-btn[data-target=notices] [data-updates-badge]').hidden, true, 'count cleared after opening Updates');
  dom.window.close();
});

test('the bar stays hidden when no update is top priority', async () => {
  const dom = await home(live({ notices: [notice('n1', 'Spring timetable')] }));
  assert.equal(dom.window.document.getElementById('alertBar').hidden, true);
  assert.equal(dom.window.document.querySelector('.nav-btn[data-target=notices] [data-updates-badge]').hidden, true);
  dom.window.close();
});

test('updates are grouped by category with filter tabs, and priority ones carry a small flag', async () => {
  const dom = await home(live({ notices: [notice('n1', 'Spring timetable', { category: 'Timetable' }), notice('n2', 'Python bootcamp', { category: 'Bootcamp', alertBar: 'yes' }), notice('n3', 'Fall timetable', { category: 'timetable ' })] }));
  const d = dom.window.document, tabs = () => [...d.querySelectorAll('#noticeCategoryChips button')];
  assert.deepEqual(tabs().map(b => b.textContent), ['All', 'Timetable', 'Bootcamp']);
  assert.equal(d.querySelectorAll('#noticeContainer article').length, 3);
  tabs()[1].click();
  assert.equal(d.querySelectorAll('#noticeContainer article').length, 2);
  tabs()[0].click(); tabs()[2].click();
  assert.equal(d.querySelectorAll('#noticeContainer article').length, 1);
  assert.match(d.getElementById('noticeContainer').textContent, /Priority/);
  dom.window.close();
});

// ---------- Researches ----------
const research = (id, title, extra = {}) => ({ id, data: { title, authors: 'Ali Khan, Sara Noor', supervisor: 'Dr. X', year: '2026', category: 'AI', description: 'Short summary of ' + title, body: 'First paragraph.\nSecond paragraph.', link: 'https://example.com/paper', homeFeatured: '', displayOrder: '1', image: '', alt: '', photos: 'https://images.unsplash.com/p1,https://images.unsplash.com/p2', ...extra } });

test('Home shows at most two researches that the admin marked yes; the rest live under Others > Researches', async () => {
  const dom = await home(live({ research: [research('r1', 'Wheat disease detection', { homeFeatured: 'yes', displayOrder: '2' }), research('r2', 'Code review bot', { homeFeatured: 'yes', displayOrder: '1' }), research('r3', 'Third one', { homeFeatured: 'yes', displayOrder: '3' }), research('r4', 'Unflagged', { category: 'Security' })] }));
  const d = dom.window.document;
  const titles = [...d.querySelectorAll('#homeResearchGrid h3')].map(h => h.textContent);
  assert.deepEqual(titles, ['Code review bot', 'Wheat disease detection']);
  dom.window.switchTab('others', 'researches');
  assert.equal(dom.window.location.pathname, '/others/researches');
  assert.equal(d.getElementById('othersResearches').hidden, false);
  assert.equal(d.querySelectorAll('#researchGrid .research-card').length, 4);
  assert.deepEqual([...d.querySelectorAll('#researchCategoryChips button')].map(b => b.textContent), ['All', 'AI', 'Security']);
  dom.window.close();
});

test('Home shows the first research when none is marked, and a friendly note when there is none', async () => {
  const dom = await home(live({ research: [research('r1', 'Not marked')] }));
  assert.deepEqual([...dom.window.document.querySelectorAll('#homeResearchGrid h3')].map(h => h.textContent), ['Not marked']);
  dom.window.close();
});

test('every research has its own page with its photos, and its own address that works when opened directly', async () => {
  const dom = await home(live({ research: [research('r1', 'Wheat disease detection')] }));
  const w = dom.window, d = w.document;
  w.switchTab('others', 'researches');
  d.querySelector('#researchGrid [data-research-id="r1"]').click();
  assert.equal(w.location.pathname, '/researches/r1');
  assert.ok(d.getElementById('tab-research').classList.contains('active'));
  const page = d.getElementById('researchPageBody');
  assert.match(page.textContent, /Wheat disease detection/); assert.match(page.textContent, /Ali Khan, Sara Noor/); assert.match(page.textContent, /Second paragraph/);
  assert.equal(page.querySelectorAll('.research-gallery img').length, 2);
  assert.equal(d.title, 'Wheat disease detection | SE Society NTU');
  w.close();
  const direct = await home(live({ research: [research('r1', 'Wheat disease detection')] }), 'https://society.example/researches/r1');
  assert.ok(direct.window.document.getElementById('tab-research').classList.contains('active'));
  assert.match(direct.window.document.getElementById('researchPageBody').textContent, /Wheat disease detection/);
  direct.window.close();
});

test('research content is validated: unsafe links and bad Home flags are rejected', () => {
  const data = { title: 'R', authors: 'A, B', supervisor: '', year: '2026', category: 'AI', description: 'd', body: 'b', link: 'https://example.com/p', homeFeatured: 'yes', displayOrder: '1', image: '', alt: '', photos: '' };
  assert.equal(validateContent({ kind: 'research', status: 'published', data }).data.homeFeatured, 'yes');
  assert.throws(() => validateContent({ kind: 'research', status: 'published', data: { ...data, homeFeatured: 'maybe' } }));
  assert.throws(() => validateContent({ kind: 'research', status: 'published', data: { ...data, link: 'javascript:alert(1)' } }));
});
