// Serves the faculty-research topic photos through this site, because some networks cannot reach Wikimedia.
import { photoFiles } from '../shared/starter-research.js';
export default async function handler(req, res) {
  const n = Number(req.query?.n), file = photoFiles[n - 1];
  const fallback = () => { res.statusCode = 302; res.setHeader('Location', `/assets/research/cover-${(n % 3) + 1}.webp`); res.setHeader('Cache-Control', 'no-store'); res.end(); };
  if (!file) return fallback();
  try {
    const r = await fetch(`https://commons.wikimedia.org/wiki/Special:FilePath/${file}?width=960`, { headers: { 'User-Agent': 'SESocietyNTU/1.0 (https://www.sose-ntu.page)' } });
    const type = r.headers.get('content-type') || '';
    if (!r.ok || !type.startsWith('image/')) return fallback();
    const body = Buffer.from(await r.arrayBuffer());
    if (body.length > 4_000_000) return fallback();
    res.statusCode = 200; res.setHeader('Content-Type', type); res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=31536000'); res.end(body);
  } catch { fallback(); }
}
