// Runs after `vite build`: gives every public page its own HTML file with its own title, description,
// canonical address and structured data, so search engines do not see ten copies of the home page.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { routes, renderRoute, defaultOrigin } from '../shared/seo.js';
const origin = /vercel\.app/.test(process.env.SITE_ORIGIN || '') ? defaultOrigin : process.env.SITE_ORIGIN || defaultOrigin;
const dist = 'dist', base = readFileSync(join(dist, 'index.html'), 'utf8');
for (const route of routes) {
  const out = route.path === '/' ? join(dist, 'index.html') : join(dist, route.path.slice(1) + '.html');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, renderRoute(base, route, origin));
}
console.log(`Prerendered ${routes.length} pages for ${origin}`);
