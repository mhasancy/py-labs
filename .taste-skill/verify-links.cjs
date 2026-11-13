const fs=require('node:fs'),path=require('node:path');
const source=path.resolve('.taste-skill/clean-deps/.pnpm'),dest=path.resolve('node_modules/.pnpm');let repaired=0;
function scan(src,out){for(const name of fs.readdirSync(src)){const s=path.join(src,name),d=path.join(out,name),st=fs.lstatSync(s);if(st.isSymbolicLink()){
 const target=fs.readlinkSync(s),abs=path.resolve(path.dirname(s),target),rel=path.relative(source,abs);if(rel.startsWith('..')||path.isAbsolute(rel))continue;
 const wanted=path.resolve(dest,rel);let current;try{current=fs.readlinkSync(d);}catch{continue;}
 if(path.resolve(path.dirname(d),current)!==wanted){fs.unlinkSync(d);fs.symlinkSync(wanted,d,'junction');repaired++;}
 }else if(st.isDirectory())scan(s,d);}}
scan(source,dest);console.log('Verified internal dependency targets; repaired:',repaired);
