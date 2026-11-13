const fs=require('node:fs'),path=require('node:path');let copied=0;
function restore(src,dest){const stat=fs.lstatSync(src);let exists;try{exists=fs.lstatSync(dest);}catch{}
 if(stat.isSymbolicLink()){if(!exists){fs.symlinkSync(fs.readlinkSync(src),dest,'junction');copied++;}return;}
 if(stat.isDirectory()){if(!exists)fs.mkdirSync(dest,{recursive:true});for(const name of fs.readdirSync(src))restore(path.join(src,name),path.join(dest,name));return;}
 if(!exists){fs.copyFileSync(src,dest);copied++;}}
restore(path.resolve('.taste-skill/clean-deps/.pnpm'),path.resolve('node_modules/.pnpm'));
const meta=JSON.parse(fs.readFileSync('.taste-skill/clean-deps/.modules.yaml','utf8'));meta.virtualStoreDir=path.resolve('node_modules/.pnpm');fs.writeFileSync('node_modules/.modules.yaml',JSON.stringify(meta,null,2));
console.log('Restored missing dependency files:',copied);
fetch('http://localhost:3000/').then(async r=>{const t=await r.text();console.log('Homepage',r.status);console.log([...t.matchAll(/"message":"([^"]+)/g)].map(m=>m[1]).slice(0,4));});
