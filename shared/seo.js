// Everything the search engines see: page titles, descriptions, structured data, item pages and the sitemap.
// Used by the build step (scripts/prerender.mjs), the server function (api/seo.js) and the tests.
export const defaultOrigin = 'https://www.sose-ntu.page';
export const brand = 'SE Society NTU';
export const fullName = 'Software Engineering Society, National Textile University, Faisalabad';

// The pages a visitor can open. Each one is written out as its own HTML file at build time.
export const routes = [
  { path: '/', tab: 'tab-home', title: 'SE Society NTU | Software Engineering Society, NTU Faisalabad', desc: 'Official site of the Software Engineering Society (SE Society) at NTU Faisalabad: events, hackathons, workshops, bootcamps, research, updates, cabinet and alumni.', priority: '1.0' },
  { path: '/events', tab: 'tab-events', title: 'Events, Workshops and Hackathons | SE Society NTU', desc: 'Upcoming and past SE Society events at NTU Faisalabad: hackathons, tech workshops, bootcamps, seminars and competitions, with dates, venues and sign-up links.', priority: '0.9' },
  { path: '/updates', tab: 'tab-notices', title: 'Updates and Announcements | SE Society NTU Faisalabad', desc: 'Latest notices, timetables, membership calls and announcements from the Software Engineering Society at NTU Faisalabad, sorted by category.', priority: '0.8' },
  { path: '/cabinet', tab: 'tab-cabinet', title: 'Cabinet and Team | SE Society NTU Faisalabad', desc: 'Meet the president, core team and heads of the Software Engineering Society at National Textile University, Faisalabad, session by session.', priority: '0.8' },
  { path: '/alumni', tab: 'tab-alumni', title: 'Alumni Directory | SE Society NTU Faisalabad', desc: 'Alumni of the Software Engineering Society at NTU Faisalabad: their batch, where they work now, and how to connect with them.', priority: '0.7' },
  { path: '/about', tab: 'tab-about', title: 'About the Society and FAQ | SE Society NTU', desc: 'What the Software Engineering Society (SE Society) at NTU Faisalabad is, what it organises, who runs it, and how to contact the team. Answers to common questions.', priority: '0.7' },
  { path: '/others/projects', tab: 'tab-others', title: 'Student Projects | SE Society NTU Faisalabad', desc: 'Software projects built by members of the SE Society at NTU Faisalabad, with the teams behind them and links to the code or demo.', priority: '0.7' },
  { path: '/others/researches', tab: 'tab-others', title: 'Research | SE Society NTU Faisalabad', desc: 'Research by faculty and members connected to the SE Society at NTU Faisalabad in AI, software engineering and more. Every research has its own page, authors and photos.', priority: '0.8' },
  { path: '/others/credits', tab: 'tab-others', title: 'Website Credits | SE Society NTU Faisalabad', desc: 'The students who designed, built and maintain the Software Engineering Society website at NTU Faisalabad.', priority: '0.3' },
  { path: '/others/contact', tab: 'tab-contact', title: 'Contact, Suggestions and Feedback | SE Society NTU', desc: 'Contact the SE Society at NTU Faisalabad: address, email, phone and forms to send a suggestion or feedback to the team.', priority: '0.6' },
];

// Questions shown on the About page. The same list feeds the FAQ structured data, so keep both in step (a test checks it).
export const faq = [
  { q: 'What is the SE Society at NTU Faisalabad?', a: 'The Software Engineering Society (SE Society) is the student society for software engineering at National Textile University (NTU), Faisalabad, Pakistan. A cabinet of students runs it, together with the Department of Computer Sciences and the Department of Artificial Intelligence.' },
  { q: 'What does the SE Society organise?', a: 'Workshops, hackathons, bootcamps, seminars, competitions, freelancing and industry sessions, and meetups. The Events page lists what is coming up and what has already happened.' },
  { q: 'Where can I find the latest announcements?', a: 'On the Updates page, sorted by category. Top-priority announcements also appear in the bar under the main menu.' },
  { q: 'Who is on the current cabinet?', a: 'The Cabinet page lists the president, core team and heads for every session.' },
  { q: 'How can I contact the SE Society or send a suggestion?', a: 'Use the Contact page. It has the address (Sheikhupura Road, Faisalabad - 37610, Pakistan), the email se.society.ntu@gmail.com, the phone +92-41-9230081-82 Ext: 237, and forms for suggestions and feedback.' },
  { q: 'Where is National Textile University?', a: 'National Textile University is on Sheikhupura Road, Faisalabad, Pakistan.' },
];

// Content that gets its own page. `seg` is the first part of the address.
export const kindMeta = {
  events: { seg: 'event', label: 'Event', tab: '/events', tabName: 'Events' },
  notices: { seg: 'update', label: 'Update', tab: '/updates', tabName: 'Updates' },
  posts: { seg: 'blog', label: 'Blog', tab: '/', tabName: 'Home' },
  cabinet: { seg: 'member', label: 'Cabinet', tab: '/cabinet', tabName: 'Cabinet' },
  alumni: { seg: 'alumnus', label: 'Alumni', tab: '/alumni', tabName: 'Alumni' },
  featured: { seg: 'leader', label: 'Leadership', tab: '/about', tabName: 'About' },
  credits: { seg: 'credits', label: 'Credits', tab: '/others/credits', tabName: 'Credits' },
  research: { seg: 'research', label: 'Research', tab: '/others/researches', tabName: 'Researches' },
  projects: { seg: 'project', label: 'Project', tab: '/others/projects', tabName: 'Projects' },
};
export const indexableKinds = Object.keys(kindMeta);
export const segToKind = Object.fromEntries(Object.entries(kindMeta).map(([k, v]) => [v.seg, k]));

export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const clip = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, '') + '\u2026' : t; };
export function slugify(t) { return String(t || '').toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 60).replace(/^-+|-+$/g, '') || 'item'; }
export const idOk = id => /^[A-Za-z0-9]+$/.test(String(id || ''));
export const itemPath = (kind, id, title) => `/${kindMeta[kind].seg}/${slugify(title)}-${id}`;
export const parseId = seg => { const s = String(seg || ''); return s.slice(s.lastIndexOf('-') + 1); };
const safeImg = (origin, v) => { v = String(v || ''); return v.startsWith('/media/') ? origin + v : /^https:\/\//.test(v) ? v : ''; };

export function headTags({ origin, path, title, desc, image, type = 'website', extra = '' }) {
  const url = origin + (path === '/' ? '/' : path), img = image || origin + '/assets/og-default.png';
  return `<title>${esc(title)}</title>
    <meta name="description" content="${esc(desc)}">
    <meta name="robots" content="index, follow, max-image-preview:large">
    <link rel="canonical" href="${esc(url)}">
    <meta property="og:site_name" content="${esc(fullName)}">
    <meta property="og:type" content="${type}">
    <meta property="og:title" content="${esc(title)}">
    <meta property="og:description" content="${esc(desc)}">
    <meta property="og:url" content="${esc(url)}">
    <meta property="og:image" content="${esc(img)}">${image ? '' : '\n    <meta property="og:image:width" content="1200">\n    <meta property="og:image:height" content="630">'}
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${esc(title)}">
    <meta name="twitter:description" content="${esc(desc)}">
    <meta name="twitter:image" content="${esc(img)}">${extra}`;
}
export const orgLd = origin => ({ '@type': 'Organization', '@id': origin + '/#org', name: 'Software Engineering Society (SE Society), NTU Faisalabad', alternateName: ['SE Society', 'SOSE NTU', 'SE Society NTU'], url: origin + '/', logo: origin + '/assets/society-logo.webp', parentOrganization: { '@type': 'CollegeOrUniversity', name: 'National Textile University', address: { '@type': 'PostalAddress', streetAddress: 'Sheikhupura Road', addressLocality: 'Faisalabad', postalCode: '37610', addressCountry: 'PK' } }, sameAs: ['https://www.instagram.com/se_society_ntu/', 'https://www.linkedin.com/company/society-of-software-engineering-ntu/'] });
export const ld = obj => `\n    <script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;

// Writes the page-specific head into the built index.html for one route.
export function renderRoute(html, route, origin) {
  const crumbs = route.path === '/' ? [] : [{ '@type': 'ListItem', position: 1, name: 'Home', item: origin + '/' }, { '@type': 'ListItem', position: 2, name: route.title.split(' | ')[0], item: origin + route.path }];
  const faqLd = route.path === '/about' ? [{ '@type': 'FAQPage', mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }] : [];
  const graph = [orgLd(origin), { '@type': 'WebSite', '@id': origin + '/#site', url: origin + '/', name: 'SE Society NTU', publisher: { '@id': origin + '/#org' }, inLanguage: 'en' }, ...(crumbs.length ? [{ '@type': 'BreadcrumbList', itemListElement: crumbs }] : []), ...faqLd];
  const head = headTags({ origin, path: route.path, title: route.title, desc: route.desc, extra: ld({ '@context': 'https://schema.org', '@graph': graph }) });
  const links = routes.filter(r => r.path !== route.path).map(r => `<a href="${r.path}">${esc(r.title.split(' | ')[0])}</a>`).join(' ');
  const noscript = `<noscript><main style="max-width:48rem;margin:2rem auto;padding:0 1rem;font-family:system-ui,sans-serif"><h1>${esc(route.title.split(' | ')[0])} - ${esc(brand)}</h1><p>${esc(route.desc)}</p><p>${links}</p></main></noscript>`;
  html = html.replace(/<title>[\s\S]*?<\/title>/, '<!--seo-->').replace(/\s*<meta name="description"[^>]*>/g, '').replace(/\s*<link rel="canonical"[^>]*>/g, '');
  html = html.replace('<!--seo-->', head);
  // Show this page's own section in the very first HTML, so crawlers read its text without running scripts.
  if (route.tab && route.tab !== 'tab-home') {
    html = html.replace('id="tab-home" class="tab-content active', 'id="tab-home" class="tab-content').replace(`id="${route.tab}" class="tab-content`, `id="${route.tab}" class="tab-content active`);
  }
  return html.replace(/<body([^>]*)>/, `<body$1>\n    ${noscript}`);
}

const dateText = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '') ? new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '';
function describe(kind, d) {
  const lead = clip(d.description || d.bio || d.message || d.body, 155);
  if (lead) return lead;
  if (kind === 'cabinet' || kind === 'featured') return `${d.title}, ${d.role || 'member'} of the Software Engineering Society at NTU Faisalabad${d.session ? ' (' + d.session + ')' : ''}.`;
  if (kind === 'alumni') return `${d.title}${d.batch ? ', batch ' + d.batch : ''}${d.role ? ', ' + d.role : ''}. Alumnus of the Software Engineering Society, NTU Faisalabad.`;
  return `${d.title}: ${kindMeta[kind].label.toLowerCase()} by the Software Engineering Society, NTU Faisalabad.`;
}
function itemLd(origin, kind, d, url, image, desc) {
  const org = { '@id': origin + '/#org' };
  if (kind === 'events') return { '@type': 'Event', name: d.title, description: desc, ...(/^\d{4}-\d{2}-\d{2}$/.test(d.date || '') ? { startDate: d.date } : {}), eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', location: { '@type': 'Place', name: d.location || 'National Textile University, Faisalabad', address: 'Faisalabad, Pakistan' }, organizer: org, url, ...(image ? { image } : {}) };
  if (kind === 'posts') return { '@type': 'Article', headline: clip(d.title, 110), description: desc, author: { '@type': 'Person', name: d.author || 'SE Society' }, publisher: org, mainEntityOfPage: url, ...(image ? { image } : {}) };
  if (kind === 'cabinet' || kind === 'featured' || kind === 'alumni') return { '@type': 'Person', name: d.title, jobTitle: d.role || undefined, description: desc, affiliation: org, url, ...(image ? { image } : {}), ...(kind === 'alumni' && /^https:\/\//.test(d.linkedin || '') ? { sameAs: [d.linkedin] } : {}) };
  if (kind === 'research') return { '@type': 'ScholarlyArticle', headline: clip(d.title, 110), description: desc, author: String(d.authors || '').split(',').map(n => n.trim()).filter(Boolean).map(name => ({ '@type': 'Person', name })), publisher: org, url, ...(d.year ? { datePublished: String(d.year) } : {}), ...(image ? { image } : {}) };
  if (kind === 'projects') return { '@type': 'CreativeWork', name: d.title, description: desc, creator: org, url, ...(image ? { image } : {}) };
  return { '@type': 'WebPage', name: d.title, description: desc, url, publisher: org };
}

export function renderItemPage({ origin, kind, id, data, related = [] }) {
  const m = kindMeta[kind], path = itemPath(kind, id, data.title), url = origin + path;
  const image = safeImg(origin, data.image) || safeImg(origin, data.imageMobile), desc = describe(kind, data);
  const title = `${clip(data.title, 52)} | ${m.label} | ${brand}`;
  const crumbs = { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: origin + '/' }, { '@type': 'ListItem', position: 2, name: m.tabName, item: origin + m.tab }, { '@type': 'ListItem', position: 3, name: data.title, item: url }] };
  const meta = [data.authors && 'By ' + data.authors, data.supervisor && 'Supervisor: ' + data.supervisor, data.year, data.role, data.batch && 'Batch ' + data.batch, data.session, data.category, dateText(data.date), data.location, data.author && 'By ' + data.author].filter(Boolean);
  const paras = s => String(s || '').split(/\n{1,}/).map(x => x.trim()).filter(Boolean).map(x => `<p>${esc(x)}</p>`).join('');
  const body = [data.message && `<blockquote>${esc(data.message)}</blockquote>`, paras(data.description), paras(data.bio), paras(data.body), data.team && `<p><strong>Team:</strong> ${esc(data.team)}</p>`].filter(Boolean).join('\n');
  const gallery = String(data.photos || '').split(',').map(x => x.trim()).filter(u => u.startsWith('/media/') || /^https:\/\//.test(u)).slice(0, 20).map(u => `<a href="${esc(u.startsWith('/') ? origin + u : u)}"><img src="${esc(u)}" alt="${esc(data.title)} photo" loading="lazy"></a>`).join('');
  const outLink = /^https:\/\//.test(data.link || '') ? `<p><a class="btn" href="${esc(data.link)}" rel="noopener noreferrer">${kind === 'events' ? 'Register or learn more' : 'Open link'}</a></p>` : '';
  const rel = related.filter(r => r.id !== id).slice(0, 8).map(r => `<li><a href="${esc(itemPath(kind, r.id, r.data.title))}">${esc(r.data.title)}</a></li>`).join('');
  const head = headTags({ origin, path, title, desc, image, type: kind === 'posts' ? 'article' : 'website', extra: ld({ '@context': 'https://schema.org', '@graph': [orgLd(origin), itemLd(origin, kind, data, url, image, desc), crumbs] }) });
  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    ${head}
    <link rel="icon" href="/favicon.ico" sizes="48x48">
    <link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon-32.png">
    <link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
    <style>
      *{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#1c1917;background:#faf9f6;line-height:1.65}
      a{color:#8a2a2e}header{background:#fff;border-bottom:3px solid #8a2a2e}.bar{max-width:60rem;margin:0 auto;padding:12px 20px;display:flex;align-items:center;gap:12px;justify-content:space-between;flex-wrap:wrap}
      .brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:#1c1917;font-weight:800}.brand img{width:42px;height:42px;object-fit:contain}
      nav a{margin-left:14px;text-decoration:none;font-weight:600;font-size:15px}main{max-width:60rem;margin:0 auto;padding:28px 20px 40px}
      .crumbs{font-size:14px;color:#78716c;margin-bottom:12px}h1{font-family:Georgia,'Times New Roman',serif;font-size:clamp(1.6rem,4vw,2.3rem);line-height:1.2;margin:.2em 0 .4em}
      .meta{color:#57534e;font-size:15px;margin:0 0 18px}.hero{width:100%;max-height:420px;object-fit:cover;border-radius:3px 24px 3px 3px;border:1px solid #e7e5e4;margin:0 0 20px}
      blockquote{margin:0 0 18px;padding:4px 16px;border-left:3px solid #8a2a2e;font-style:italic;color:#44403c}.btn{display:inline-block;background:#8a2a2e;color:#fff;padding:10px 18px;border-radius:3px 10px 3px 3px;text-decoration:none;font-weight:700}
      .gal{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:10px;margin:18px 0}.gal img{width:100%;height:150px;object-fit:cover;border-radius:3px 12px 3px 3px;border:1px solid #e7e5e4}
      .more{margin-top:32px;padding-top:18px;border-top:1px solid #e7e5e4}.more h2{font-family:Georgia,serif;font-size:1.15rem}.more ul{padding-left:1.1rem}
      footer{background:#7a2327;color:#fff;text-align:center;padding:18px;font-size:14px}footer a{color:#fff}
    </style>
</head>
<body>
    <header><div class="bar"><a class="brand" href="/"><img src="/assets/society-logo.webp" alt="SE Society logo" width="42" height="42"><span>SE Society NTU</span></a><nav aria-label="Main"><a href="/events">Events</a><a href="/updates">Updates</a><a href="/cabinet">Cabinet</a><a href="/alumni">Alumni</a><a href="/about">About</a></nav></div></header>
    <main>
      <p class="crumbs"><a href="/">Home</a> / <a href="${esc(m.tab)}">${esc(m.tabName)}</a> / ${esc(clip(data.title, 60))}</p>
      <article>
        <h1>${esc(data.title)}</h1>
        ${meta.length ? `<p class="meta">${meta.map(esc).join(' &bull; ')}</p>` : ''}
        ${image ? `<img class="hero" src="${esc(image)}" alt="${esc(data.alt || data.title)}" loading="eager">` : ''}
        ${body || `<p>${esc(desc)}</p>`}
        ${gallery ? `<div class="gal">${gallery}</div>` : ''}
        ${outLink}
        <p><a class="btn" href="${esc(m.tab)}">See all on the SE Society website</a></p>
      </article>
      ${rel ? `<section class="more"><h2>More from the ${esc(m.tabName)} section</h2><ul>${rel}</ul></section>` : ''}
    </main>
    <footer>${esc(fullName)} &middot; <a href="/others/contact">Contact us</a></footer>
</body>
</html>`;
}

export function renderSitemap(origin, items) {
  const u = (loc, last, pr) => `  <url><loc>${esc(origin + loc)}</loc>${last ? `<lastmod>${last}</lastmod>` : ''}${pr ? `<priority>${pr}</priority>` : ''}</url>`;
  const lines = routes.map(r => u(r.path, '', r.priority));
  for (const it of items) if (indexableKinds.includes(it.kind) && idOk(it.id) && it.data?.title) lines.push(u(itemPath(it.kind, it.id, it.data.title), it.lastmod || '', '0.6'));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${lines.join('\n')}\n</urlset>\n`;
}
