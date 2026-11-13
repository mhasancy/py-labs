const fs=require('node:fs'),path=require('node:path');
const base=path.resolve('node_modules');let fixed=0;
const inspect=dir=>{for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const file=path.join(dir,entry.name);if(entry.isSymbolicLink()){const target=fs.readlinkSync(file);const marker='.taste-skill\\fixture\\node_modules\\';const normalized=target.replaceAll('/','\\');const i=normalized.indexOf(marker);if(i>=0){const dest=path.resolve(base,normalized.slice(i+marker.length));if(!dest.startsWith(base+path.sep)||!fs.existsSync(dest)){console.log('Missing locked package',dest);continue;};fs.unlinkSync(file);fs.symlinkSync(dest,file,'junction');fixed++;}}else if(entry.isDirectory()&&entry.name.startsWith('@'))inspect(file);}};
inspect(base);console.log('Repaired dependency links:',fixed);
for(const name of ['next','@playwright/test','vite-plus','typescript'])console.log(name,require.resolve(name+'/package.json'));

