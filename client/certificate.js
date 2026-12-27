import QRCode from 'qrcode';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const titles={participation:'Certificate of Participation',appreciation:'Certificate of Appreciation',winner:'Winner Certificate',organiser:'Organiser Certificate'};
const frames={
 classic:'<rect width="1123" height="794" fill="#fbf6ea"/><rect x="24" y="24" width="1075" height="746" fill="none" stroke="#8a2a2e" stroke-width="10"/><rect x="40" y="40" width="1043" height="714" fill="none" stroke="#8a2a2e"/>',
 modern:'<rect width="1123" height="794" fill="#ffffff"/><rect width="86" height="794" fill="#8a2a2e"/><rect x="86" width="8" height="794" fill="#d9b8b9"/>',
 formal:'<rect width="1123" height="794" fill="#ffffff"/><rect x="28" y="28" width="1067" height="738" fill="none" stroke="#1f1a17" stroke-width="2"/><rect x="36" y="36" width="1051" height="722" fill="none" stroke="#1f1a17"/>'
};
export const longDate=v=>new Date(v+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const units=text=>[...text].reduce((sum,c)=>sum+(/[MW@]/.test(c)?1:/[A-Z]/.test(c)?.75:.58),0);
export const fitSize=(text,width,max)=>Math.min(max,Math.floor(width/Math.max(1,units(text))));
const wrap=(text,max=82)=>text.split(/\s+/).reduce((lines,w)=>{const l=lines.at(-1);if(l&&(l+' '+w).length>max)lines.push(w);else lines[lines.length-1]=l?l+' '+w:w;return lines;},['']);
export function certificateSvg(c,{url,logos}){
 const t=(x,y,size,value,extra='')=>`<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" ${extra}>${esc(value)}</text>`;
 const img=(href,x,y,w,h)=>href?`<image href="${esc(href)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" style="mix-blend-mode:multiply"/>`:'';
 const lines=wrap(c.body.replaceAll('{name}',c.name).replaceAll('{position}',c.position||'')),step=Math.min(28,140/lines.length);
 const qr=QRCode.create(url,{errorCorrectionLevel:'M'}).modules;let path='';
 for(let y=0;y<qr.size;y++)for(let x=0;x<qr.size;x++)if(qr.get(y,x))path+=`M${x} ${y}h1v1h-1z`;
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1123 794" width="100%" role="img" aria-label="${esc(titles[c.type]+' for '+c.name)}" font-family="'${c.theme==='modern'?'Public Sans':'Source Serif 4'}',${c.theme==='modern'?'Arial,sans-serif':'Georgia,serif'}" fill="#1f1a17">
${frames[c.theme]||frames.classic}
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
