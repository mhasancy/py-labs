const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const file='node_modules/.pnpm-workspace-state-v1.json',state=JSON.parse(fs.readFileSync(file,'utf8'));
function fix(obj){for(const k of Object.keys(obj)){if(k==='virtualStoreDir')obj[k]=path.resolve('node_modules/.pnpm');else if(obj[k]&&typeof obj[k]==='object')fix(obj[k]);}}
fix(state);fs.writeFileSync(file,JSON.stringify(state,null,2));
const p=path.resolve('.taste-skill/npm-cache/_npx/0d6554133962bf16/node_modules/pnpm/bin/pnpm.mjs');const r=spawnSync(process.execPath,[p,'lint','--max-warnings=0'],{encoding:'utf8',env:{...process.env,npm_config_offline:'true'},timeout:60000});
fs.writeFileSync('.taste-skill/verification/lint.txt',`Exit: ${r.status}\n${r.stdout}\n${r.stderr}`);console.log('Root pnpm lint',r.status);console.log(r.stdout.slice(0,200),r.stderr.slice(0,200));
