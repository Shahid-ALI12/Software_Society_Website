export const certificateTypes=['participation','appreciation','winner','organiser'];
export const certificateThemes=['classic','modern','formal'];
const key=r=>[r.name,r.position,r.email].map(v=>String(v||'').trim().replace(/\s+/g,' ').toLowerCase()).join('|');
export function parseCsv(text){
 const rows=[[]];let cell='',quoted=false;const s=String(text).replace(/^\uFEFF/,'');
 for(let i=0;i<s.length;i++){const c=s[i];
  if(quoted){if(c!=='"')cell+=c;else if(s[i+1]==='"'){cell+='"';i++;}else quoted=false;}
  else if(c==='"'&&!cell)quoted=true;
  else if(c===','){rows.at(-1).push(cell);cell='';}
  else if(c==='\n'){rows.at(-1).push(cell);cell='';rows.push([]);}
  else if(c!=='\r')cell+=c;}
 rows.at(-1).push(cell);
 const list=rows.filter(r=>r.some(v=>v.trim()));
 if(list[0]?.[0].trim().toLowerCase()==='name')list.shift();
 return list.map(([name='',position='',email=''])=>({name:name.trim(),position:position.trim(),email:email.trim()}));
}
export function checkRecipients(list){
 const seen=new Set();
 return list.map(r=>{const problem=!String(r.name||'').trim()?'empty_name':seen.has(key(r))?'duplicate':'';seen.add(key(r));return {...r,problem};});
}
