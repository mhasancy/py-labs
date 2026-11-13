const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const pnpm=path.resolve('.taste-skill/npm-cache/_npx/0d6554133962bf16/node_modules/pnpm/bin/pnpm.mjs');
const env={...process.env,PATH:path.resolve('.taste-skill/npm-cache/_npx/0d6554133962bf16/node_modules/.bin')+path.delimiter+process.env.PATH};
fs.mkdirSync('.taste-skill/verification',{recursive:true});
const tasks=['typecheck','lint --max-warnings=0','test','test:security','test:integration','test:coverage:check','docs:validate','verify','test:runner:assets','test:runner:input','benchmark:database','audit:deps','sbom:generate','scan:secrets'];
for(const task of tasks){const r=spawnSync(process.execPath,[pnpm,...task.split(' ')],{encoding:'utf8',timeout:600000,env,maxBuffer:20*1024*1024});const name=task.split(' ')[0].replaceAll(':','-');fs.writeFileSync('.taste-skill/verification/'+name+'.txt',`Exit: ${r.status}\n${r.stdout}\n${r.stderr}\n${r.error||''}`);console.log(task,'EXIT',r.status);}
