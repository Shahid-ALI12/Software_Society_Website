// Serves the sitemap and one plain, crawlable page for every published event, update, blog post,
// cabinet member, alumnus, leader and project.
import { getFirebase } from '../server/firebase.mjs';
import { withPhoto } from '../shared/starter-research.js';
import { renderItemPage, renderSitemap, kindMeta, segToKind, indexableKinds, parseId, idOk, itemPath, esc, defaultOrigin } from '../shared/seo.js';
import { renderPortfolio } from '../shared/portfolio.js';
const origin = () => /vercel\.app/.test(process.env.SITE_ORIGIN || '') ? defaultOrigin : process.env.SITE_ORIGIN || defaultOrigin;
const cache = 'public, max-age=0, s-maxage=600, stale-while-revalidate=86400';
const lastmod = ts => { try { return ts.toDate().toISOString().slice(0, 10); } catch { return ''; } };
function send(res, status, type, body, extra = {}) { res.statusCode = status; res.setHeader('Content-Type', type); for (const [k, v] of Object.entries(extra)) res.setHeader(k, v); res.end(body); }
const notFound = res => send(res, 404, 'text/html; charset=utf-8', '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Page not found | SE Society NTU</title></head><body style="font-family:system-ui;max-width:36rem;margin:3rem auto;padding:0 1rem"><h1>Page not found</h1><p>This page is no longer available. <a href="/">Go to the SE Society home page</a>.</p></body></html>', { 'Cache-Control': 'public, max-age=0, s-maxage=60' });
export default async function handler(req, res) {
  const q = req.query || {}, o = origin();
  try {
    if (q.type === 'sitemap') {
      let items = [];
      try { const { db } = getFirebase(); const snap = await db.collection('content').where('status', '==', 'published').get(); items = snap.docs.map(d => ({ id: d.id, kind: d.data().kind, data: d.data().data || {}, lastmod: lastmod(d.data().updatedAt) })); } catch { /* backend not reachable: still serve the fixed pages */ }
      return send(res, 200, 'application/xml; charset=utf-8', renderSitemap(o, items), { 'Cache-Control': cache });
    }
    const kind = segToKind[q.seg], id = parseId(q.slug);
    if (!kind || !idOk(id)) return notFound(res);
    const { db } = getFirebase();
    const doc = await db.collection('content').doc(id).get();
    const row = doc.exists ? doc.data() : null;
    if (!row || row.kind !== kind || row.status !== 'published' || !row.data?.title) return notFound(res);
    const want = itemPath(kind, id, row.data.title);
    if (`/${q.seg}/${q.slug}` !== want) return send(res, 301, 'text/plain', 'Moved', { Location: want, 'Cache-Control': cache });
    if (kind === 'credits') return send(res, 200, 'text/html; charset=utf-8', renderPortfolio({ origin: o, id, data: row.data }), { 'Cache-Control': cache });
    const snap = await db.collection('content').where('kind', '==', kind).where('status', '==', 'published').get();
    const related = snap.docs.filter(d => idOk(d.id) && d.data().data?.title).map(d => ({ id: d.id, data: d.data().data }));
    return send(res, 200, 'text/html; charset=utf-8', renderItemPage({ origin: o, kind, id, data: kind === 'research' ? withPhoto(row.data) : row.data, related }), { 'Cache-Control': cache });
  } catch { return send(res, 503, 'text/html; charset=utf-8', '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Temporarily unavailable</title></head><body style="font-family:system-ui;max-width:36rem;margin:3rem auto;padding:0 1rem"><h1>Temporarily unavailable</h1><p>Please try again in a minute or <a href="/">visit the home page</a>.</p></body></html>', { 'Retry-After': '120' }); }
}
