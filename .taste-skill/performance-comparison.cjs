const fs=require('node:fs'),cp=require('node:child_process');
const files=['src/app/globals.css','src/app/layout.tsx','src/app/page.tsx','src/components/typewriter-heading.tsx','src/components/terminal-typing.tsx','src/components/ui/button.tsx','src/components/ui/input.tsx'];
const saved=new Map(files.map(f=>[f,fs.readFileSync(f)]));
function perf(kind){const r=cp.spawnSync(process.execPath,['.agents/skills/design-taste-frontend/scripts/perf.mjs','http://localhost:3000/','--profile','.taste-skill/chrome-perf','--runs','1','--json',`.taste-skill/${kind}/perf.json`],{encoding:'utf8',timeout:180000,maxBuffer:10*1024*1024});fs.writeFileSync(`.taste-skill/${kind}/perf.txt`,`Exit: ${r.status}\n${r.stdout}\n${r.stderr}`);console.log(kind,'performance',r.status);}
try{for(const f of files)fs.writeFileSync(f,cp.execFileSync('git.exe',['show','HEAD:'+f]));perf('before');}finally{for(const [f,b]of saved)fs.writeFileSync(f,b);}
perf('after');
