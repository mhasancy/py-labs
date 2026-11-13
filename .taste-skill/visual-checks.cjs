const fs=require('node:fs'),{spawnSync}=require('node:child_process');
const commands=[
 ['shot-1024',['.agents/skills/design-taste-frontend/scripts/shoot.mjs','--url','http://localhost:3000/','--w','1024','--out','.taste-skill/after/1024.png','--profile','.taste-skill/chrome-final','--no-tiles']],
 ['shot-820',['.agents/skills/design-taste-frontend/scripts/shoot.mjs','--url','http://localhost:3000/','--w','820','--out','.taste-skill/after/820.png','--profile','.taste-skill/chrome-final','--no-tiles']],
 ['shot-768',['.agents/skills/design-taste-frontend/scripts/shoot.mjs','--url','http://localhost:3000/','--w','768','--out','.taste-skill/after/768.png','--profile','.taste-skill/chrome-final','--no-tiles']],
 ['layout',['.agents/skills/design-taste-frontend/assets/layout/check.mjs','--url','http://localhost:3000/','--profile','.taste-skill/chrome-layout','--sizes','1440x900,1024x768,820x1180,768x1024,390x844','--shots','.taste-skill/after/layout']],
 ['perf',['.agents/skills/design-taste-frontend/scripts/perf.mjs','http://localhost:3000/','--profile','.taste-skill/chrome-perf','--runs','1','--json','.taste-skill/after/perf.json']],
 ['gate',['.agents/skills/design-taste-frontend/scripts/gate.mjs','http://localhost:3000/','--profile','.taste-skill/chrome-gate']],
];
for(const [name,args]of commands){const r=spawnSync(process.execPath,args,{encoding:'utf8',timeout:600000,maxBuffer:20*1024*1024});fs.writeFileSync('.taste-skill/after/'+name+'.txt',`Exit: ${r.status}\n${r.stdout}\n${r.stderr}\n${r.error||''}`);console.log(name,r.status);}
