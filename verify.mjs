import fs from 'node:fs';
import path from 'node:path';
const files=[];function walk(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);e.isDirectory()?walk(p):files.push(p)}}walk('dist');
let errors=[];for(const p of files.filter(p=>p.endsWith('.html'))){const html=fs.readFileSync(p,'utf8');if((html.match(/<h1[ >]/g)||[]).length!==1)errors.push(`${p}: expected one H1`);for(const m of html.matchAll(/(?:href|src)="(\/[^"#?]*)/g)){let dest=path.join('dist',m[1]);if(m[1].endsWith('/'))dest=path.join(dest,'index.html');if(!fs.existsSync(dest))errors.push(`${p}: missing ${dest}`)}}
if(errors.length){console.error(errors.join('\n'));process.exit(1)}console.log(`Verified ${files.filter(p=>p.endsWith('.html')).length} HTML files, page headings and all local links/assets.`);
