const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const checks = [
 ['typecheck-app', 'node_modules/typescript/bin/tsc', '--noEmit'],
 ['typecheck-worker', 'node_modules/typescript/bin/tsc', '-p', 'tsconfig.worker.json'],
 ['changed-source-lint', 'node_modules/vite-plus/bin/vp', 'lint', 'src/app/page.tsx', 'src/app/layout.tsx', 'src/components/typewriter-heading.tsx', 'src/components/terminal-typing.tsx', 'src/components/ui/button.tsx', 'src/components/ui/input.tsx', '--max-warnings=0'],
 ['unit', 'node_modules/vite-plus/bin/vp', 'test', 'run'],
];
for(const [name,...args] of checks){
 const r=spawnSync(process.execPath,args,{encoding:'utf8',timeout:600000});
 fs.writeFileSync('.taste-skill/'+name+'.txt', `Exit: ${r.status}\n${r.stdout}\n${r.stderr}\n${r.error||''}`);
 console.log(name,r.status);
}
