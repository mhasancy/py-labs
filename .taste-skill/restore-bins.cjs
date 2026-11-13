const fs=require('node:fs'),path=require('node:path');
const source=path.resolve('.taste-skill/clean-deps'),dest=path.resolve('node_modules');fs.mkdirSync(path.join(dest,'.bin'),{recursive:true});
for(const name of fs.readdirSync(path.join(source,'.bin'))){const from=path.join(source,'.bin',name),to=path.join(dest,'.bin',name);if(!fs.statSync(from).isFile())continue;const data=fs.readFileSync(from);if(data.includes(0)){fs.copyFileSync(from,to);}else{const text=data.toString().replaceAll(source,dest).replaceAll(source.replaceAll('\\','/'),dest.replaceAll('\\','/'));fs.writeFileSync(to,text);}}
console.log('Restored root package command shims');
