import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { routes, faq, renderRoute, renderItemPage, renderSitemap, itemPath, parseId, slugify, indexableKinds } from '../shared/seo.js';
const origin = 'https://www.sose-ntu.page';

test('every public page gets its own title, description, canonical and structured data', () => {
  const base = '<html><head><meta charset="utf-8"><title>old</title></head><body class="x"><main></main></body></html>';
  const titles = new Set();
  for (const r of routes) {
    const html = renderRoute(base, r, origin);
    titles.add(html.match(/<title>(.*?)<\/title>/)[1]);
    assert.match(html, new RegExp(`<link rel="canonical" href="${origin}${r.path === '/' ? '/' : r.path}">`));
    assert.match(html, /application\/ld\+json/); assert.equal(html.match(/<title>/g).length, 1);
    assert.ok(r.desc.length >= 80 && r.desc.length <= 200, r.path + ' description length ' + r.desc.length);
  }
  assert.equal(titles.size, routes.length, 'no two pages share a title');
});

test('item pages carry the content, a canonical address, structured data and links to similar items', () => {
  const data = { title: 'DevFest Lahore 2026', date: '2026-12-20', location: 'Lahore', description: 'A full day of <code>, talks and community.', link: 'https://forms.gle/x', image: '/media/abc123' };
  const html = renderItemPage({ origin, kind: 'events', id: 'AbC123xyz', data, related: [{ id: 'Other1', data: { title: 'Workshop' } }] });
  assert.match(html, /<title>DevFest Lahore 2026 \| Event \| SE Society NTU<\/title>/);
  assert.match(html, /href="https:\/\/www\.sose-ntu\.page\/event\/devfest-lahore-2026-AbC123xyz"/);
  assert.match(html, /"@type":"Event"/); assert.match(html, /"startDate":"2026-12-20"/);
  assert.match(html, /&lt;code&gt;/, 'content is escaped'); assert.doesNotMatch(html, /<code>/);
  assert.match(html, /href="\/event\/workshop-Other1"/);
  assert.match(html, /og:image" content="https:\/\/www\.sose-ntu\.page\/media\/abc123"/);
});

test('person pages without a biography still get a useful description', () => {
  const html = renderItemPage({ origin, kind: 'cabinet', id: 'Mem1', data: { title: 'Eemaan Fatima', role: 'Vice President', session: '2026-2027' } });
  assert.match(html, /Eemaan Fatima, Vice President of the Software Engineering Society/);
  assert.match(html, /"@type":"Person"/);
});

test('sitemap lists the fixed pages plus one address per published item, and skips unsafe ids', () => {
  const items = [{ id: 'A1', kind: 'events', data: { title: 'Hack Night' }, lastmod: '2026-12-01' }, { id: 'B2', kind: 'cabinet', data: { title: 'Ali Khan' } }, { id: 'bad id!', kind: 'events', data: { title: 'x' } }, { id: 'F1', kind: 'feedback', data: { title: 'private' } }];
  const xml = renderSitemap(origin, items);
  assert.equal((xml.match(/<url>/g) || []).length, routes.length + 2);
  assert.match(xml, /event\/hack-night-A1<\/loc><lastmod>2026-12-01/);
  assert.doesNotMatch(xml, /private|bad/);
  assert.ok(!indexableKinds.includes('feedback'));
});

test('addresses round-trip and server config is wired', () => {
  assert.equal(parseId(itemPath('events', 'XyZ9', 'My Event!')), 'XyZ9'); assert.equal(slugify('  Hello,   World!! '), 'hello-world');
  const v = JSON.parse(readFileSync('vercel.json', 'utf8'));
  assert.ok(v.rewrites.some(r => r.source === '/sitemap.xml'));
  assert.ok(v.rewrites.some(r => /event\|update\|blog\|member/.test(r.source)));
  assert.match(readFileSync('public/robots.txt', 'utf8'), /Sitemap: https:\/\/www\.sose-ntu\.page\/sitemap\.xml/);
});

test('every FAQ question is visible on the About page, titles fit the search result, and each route shows its own section first', () => {
  const html = readFileSync('index.html', 'utf8');
  for (const f of faq) { assert.ok(html.includes(f.q), f.q); assert.ok(html.includes(f.a.replace(/&/g, '&amp;')) || html.includes(f.a), f.q + ' answer'); }
  for (const r of routes) assert.ok(r.title.length <= 62, r.path + ' title is ' + r.title.length);
  const about = renderRoute(html, routes.find(r => r.path === '/about'), origin);
  assert.match(about, /id="tab-about" class="tab-content active/); assert.doesNotMatch(about, /id="tab-home" class="tab-content active/);
  assert.match(about, /"@type":"FAQPage"/);
  assert.match(renderRoute(html, routes[0], origin), /id="tab-home" class="tab-content active/);
});
