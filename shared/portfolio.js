import { esc, clip, itemPath } from './seo.js';
const link=v=>/^https:\/\//i.test(v||'')?v:'';
const lines=v=>String(v||'').split(/\n+/).map(l=>l.trim()).filter(Boolean);
export function renderPortfolio({origin,id,data:d}){
 const url=origin+itemPath('credits',id,d.title),photo=/^(https:\/\/|\/(api|assets|media)\/)/.test(d.image||'')?d.image:'';
 const desc=clip(d.bio||d.quote||`${d.title}, ${d.role||'contributor'} of the SE Society NTU website.`,155);
 const block=(title,value)=>lines(value).length?`<section><h2>${title}</h2>${lines(value).map(l=>`<p>${esc(l)}</p>`).join('')}</section>`:'';
 const skills=String(d.skills||'').split(',').map(s=>s.trim()).filter(Boolean);
 const contacts=[['GitHub',link(d.github)],['LinkedIn',link(d.linkedin)],['Portfolio or website',link(d.link)],['Email',/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email||'')?'mailto:'+d.email:'']].filter(c=>c[1]);
 return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(d.title)} | SE Society NTU</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(url)}">
<meta property="og:title" content="${esc(d.title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}">${photo?`<meta property="og:image" content="${esc(new URL(photo,origin).href)}">`:''}
<link rel="icon" href="/favicon.ico"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Public+Sans:wght@400..700&family=Source+Serif+4:wght@600..800&display=swap">
<style>*{box-sizing:border-box}body{margin:0;background:#faf9f6;color:#1f1a17;font:17px/1.65 'Public Sans',Arial,sans-serif;overflow-wrap:anywhere}a{color:#8a2a2e;font-weight:600}
header{background:#8a2a2e;color:#fff;padding:24px 20px 48px}header a{color:#fff}.wrap{max-width:920px;margin:auto}
.top{display:flex;flex-wrap:wrap;gap:28px;align-items:center;margin-top:36px}.top img{width:180px;height:180px;object-fit:cover;border:5px solid #fff}
h1,h2{font-family:'Source Serif 4',Georgia,serif;line-height:1.2;margin:0}h1{font-size:clamp(30px,6vw,48px)}h2{font-size:22px;color:#8a2a2e}
main{padding:12px 20px 56px}section{display:grid;grid-template-columns:200px 1fr;gap:8px 32px;padding:28px 0;border-bottom:1px solid #ddd5ca}section p{grid-column:2;margin:0}section h2{grid-row:1/span 40}
ul{grid-column:2;display:flex;flex-wrap:wrap;gap:8px;list-style:none;margin:0;padding:0}li{border:1px solid #8a2a2e;padding:4px 12px}
.links{display:flex;flex-wrap:wrap;gap:12px;margin-top:28px}.links a{border:2px solid #8a2a2e;padding:10px 18px;text-decoration:none}
@media(max-width:640px){section{grid-template-columns:1fr}section p,ul{grid-column:1}section h2{grid-row:auto}}</style></head>
<body><header><div class="wrap"><a href="/others/credits">All website credits</a><div class="top">${photo?`<img src="${esc(photo)}" alt="${esc(d.alt||d.title)}">`:''}
<div><h1>${esc(d.title)}</h1><div>${esc(d.role||'')}</div>${d.semester?`<div>Semester ${esc(d.semester)}${d.section?', section '+esc(d.section):''}</div>`:''}</div></div></div></header>
<main class="wrap">${d.quote?`<section><h2>In their words</h2><p>${esc(d.quote)}</p></section>`:''}${block('About',d.bio)}${skills.length?`<section><h2>Skills</h2><ul>${skills.map(s=>`<li>${esc(s)}</li>`).join('')}</ul></section>`:''}${block('Work on this website',d.contributions)}${block('Projects and experience',d.experience)}${block('Education',d.education)}${block('Achievements',d.achievements)}
<section><h2>The website they helped build</h2><p>The official website of the Software Engineering Society at National Textile University, Faisalabad.</p><ul>${['Events','Updates','Researches','Cabinet and leadership','Alumni','Certificates with QR verification','Admin portal'].map(f=>`<li>${f}</li>`).join('')}</ul><p>Built with JavaScript, Vite, Tailwind CSS and Firebase, hosted on Vercel.</p></section>
${contacts.length?`<div class="links">${contacts.map(([n,h])=>`<a href="${esc(h)}" rel="noopener">${n}</a>`).join('')}</div>`:''}</main></body></html>`;
}
