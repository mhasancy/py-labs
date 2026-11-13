const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const p=path.resolve('.taste-skill/npm-cache/_npx/0d6554133962bf16/node_modules/pnpm/bin/pnpm.mjs');
const env={...process.env,PATH:path.resolve('.taste-skill/npm-cache/_npx/0d6554133962bf16/node_modules/.bin')+path.delimiter+process.env.PATH};
for(const task of ['typecheck','lint --max-warnings=0','test','test:security','test:integration','test:coverage:check']){const r=spawnSync(process.execPath,[p,...task.split(' ')],{encoding:'utf8',env,timeout:600000,maxBuffer:20*1024*1024});fs.writeFileSync('.taste-skill/verification/'+task.split(' ')[0].replaceAll(':','-')+'.txt',`Exit: ${r.status}\n${r.stdout}\n${r.stderr}\n${r.error||''}`);console.log(task,r.status);}
