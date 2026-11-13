const fs=require('node:fs'), {execFileSync}=require('node:child_process'), {chromium}=require('@playwright/test');
const files=['src/app/globals.css','src/app/layout.tsx','src/app/page.tsx','src/components/typewriter-heading.tsx','src/components/terminal-typing.tsx','src/components/ui/button.tsx','src/components/ui/input.tsx'];
const saved=new Map(files.map(f=>[f,fs.readFileSync(f)]));
(async()=>{let browser;try{
 for(const f of files)fs.writeFileSync(f,execFileSync('git.exe',['show','HEAD:'+f]));
 browser=await chromium.launch({channel:'chrome',headless:true});const p=await browser.newPage();const results=[];
 for(const width of [1440,1024,820,768,390,320]){await p.setViewportSize({width,height:width<600?844:900});await p.goto('http://localhost:3000/',{waitUntil:'networkidle'});results.push(await p.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,cardBodyPx:getComputedStyle(document.querySelector('main section.grid p')).fontSize,heroHeadingPx:getComputedStyle(document.querySelector('h1')).fontSize,mainActionHeight:document.querySelector('[data-testid=button-start]').getBoundingClientRect().height})));}
 fs.writeFileSync('.taste-skill/before/measurements.json',JSON.stringify(results,null,2));
 }finally{for(const [f,b]of saved)fs.writeFileSync(f,b);await browser?.close();}})().catch(e=>{console.error(e);process.exitCode=1});
