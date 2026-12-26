import QRCode from 'qrcode';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const titles={participation:'Certificate of Participation',appreciation:'Certificate of Appreciation',winner:'Winner Certificate',organiser:'Organiser Certificate'};
export const longDate=v=>new Date(v+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
export const fitSize=(text,width,max)=>Math.min(max,Math.floor(width/(Math.max(1,text.length)*.62)));
const wrap=(text,max=82)=>text.split(/\s+/).reduce((lines,w)=>{const l=lines.at(-1);if(l&&(l+' '+w).length>max)lines.push(w);else lines[lines.length-1]=l?l+' '+w:w;return lines;},['']);
export function certificateSvg(c,{url,logos}){
 const t=(x,y,size,value,extra='')=>`<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" ${extra}>${esc(value)}</text>`;
 const img=(href,x,y,w,h)=>href?`<image href="${esc(href)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet"/>`:'';
 const lines=wrap(c.body.replaceAll('{name}',c.name).replaceAll('{position}',c.position||'')),step=Math.min(28,140/lines.length);
 const qr=QRCode.create(url,{errorCorrectionLevel:'M'}).modules;let path='';
 for(let y=0;y<qr.size;y++)for(let x=0;x<qr.size;x++)if(qr.get(y,x))path+=`M${x} ${y}h1v1h-1z`;
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1123 794" width="100%" role="img" aria-label="${esc(titles[c.type]+' for '+c.name)}" font-family="'Source Serif 4',Georgia,serif" fill="#1f1a17">
<rect width="1123" height="794" fill="#fbf6ea"/><rect x="24" y="24" width="1075" height="746" fill="none" stroke="#8a2a2e" stroke-width="10"/><rect x="40" y="40" width="1043" height="714" fill="none" stroke="#8a2a2e"/>
${logos.map((href,i)=>img(href,411+i*110,64,80,80)).join('')}
${t(561,205,38,titles[c.type],'fill="#8a2a2e" font-weight="700"')}${t(561,248,18,'This certificate is presented to')}
${t(561,318,fitSize(c.name,860,56),c.name,'font-weight="700"')}<path d="M201 338H922" stroke="#8a2a2e"/>
${lines.map((l,i)=>t(561,380+i*step,Math.min(19,step*.75),l)).join('')}
${t(561,535,16,`${c.eventName}, ${longDate(c.eventDate)}`)}${t(561,562,15,'Issued on '+longDate(c.issueDate))}
${c.signatories.map((s,i)=>{const x=i?800:322;return img(s.image,x-90,590,180,60)+`<path d="M${x-110} 655H${x+110}" stroke="#1f1a17"/>`+t(x,678,fitSize(s.name,220,17),s.name)+t(x,698,fitSize(s.title,220,14),s.title);}).join('')}
<g transform="translate(519 588) scale(${84/qr.size})"><path d="${path}"/></g>
${t(561,696,11,'Certificate ID')}${t(561,716,12,c.id,'font-family="monospace"')}
</svg>`;
}
