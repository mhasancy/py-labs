const fs=require('node:fs'),path=require('node:path'),{execFileSync,spawnSync}=require('node:child_process');
const root=process.cwd(),stage=path.resolve('.taste-skill/fixture');
if(!stage.startsWith(root+path.sep))throw Error('Fixture must stay inside workspace');
fs.mkdirSync(stage,{recursive:true});
const files=execFileSync('git.exe',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
for(const file of files){if(file.startsWith('.claude/')||file.startsWith('.github/')||file.startsWith('.agents/')||/\.(sqlite|db|wal)$/.test(file)||/^\.env(?!\.example$)/.test(file))continue;const dest=path.join(stage,file);if(fs.existsSync(file)&&fs.statSync(file).isFile()){fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(file,dest);}}
for(const dir of ['public/fonts','public/taste'])fs.cpSync(dir,path.join(stage,dir),{recursive:true});
if(!fs.existsSync(path.join(stage,'node_modules')))fs.symlinkSync(path.resolve('node_modules'),path.join(stage,'node_modules'),'junction');
const pnpm=path.resolve('.taste-skill/npm-cache/_npx/0d6554133962bf16/node_modules/pnpm/bin/pnpm.mjs');
const env={...process.env,PATH:path.resolve('.taste-skill/npm-cache/_npx/0d6554133962bf16/node_modules/.bin')+path.delimiter+process.env.PATH};
for(const task of ['test:a11y','test:runner','build:cf','verify:bundle','analyze:bundle','test:worker']){const r=spawnSync(process.execPath,[pnpm,task],{cwd:stage,encoding:'utf8',env,timeout:600000,maxBuffer:20*1024*1024});fs.writeFileSync('.taste-skill/verification/'+task.replaceAll(':','-')+'.txt',`Isolated source fixture: ${stage}\nExit: ${r.status}\n${r.stdout}\n${r.stderr}\n${r.error||''}`);console.log(task,r.status);}
