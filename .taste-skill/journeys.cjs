const { chromium }=require('@playwright/test');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:900}});
 const page=await context.newPage();page.setDefaultTimeout(10000);
 const results={links:[],menus:[],forms:[],metrics:[]};
 try {
 await page.goto('http://localhost:3000/');
 await page.waitForTimeout(1000);
 const before=fs.readFileSync('.taste-skill/before/page.html','utf8');
 results.beforeInventory=await page.evaluate(html=>{const d=new DOMParser().parseFromString(html,'text/html');return{links:[...new Set([...d.querySelectorAll('a[href]')].map(a=>a.getAttribute('href')))],forms:[...d.querySelectorAll('form')].map(f=>({action:f.getAttribute('action'),method:f.getAttribute('method')}))}},before);
 for(const label of ['Quizzes','Resources']){
  const trigger=page.getByRole('button',{name:label,exact:true});
  if(await trigger.count()){await trigger.click();results.menus.push({label,opened:await page.getByRole('menu').count()>0});await page.keyboard.press('Escape');}
 }
 const links=await page.locator('a[href]').evaluateAll(as=>[...new Set(as.map(a=>a.getAttribute('href')))]);
 results.afterLinks=links;results.removedLinks=results.beforeInventory.links.filter(h=>!links.includes(h));
 for(const href of links){
  if(!href.startsWith('/')||href.startsWith('//'))continue;
  await page.goto('http://localhost:3000/');
  let link=page.locator('a').filter({hasNot:page.locator('[data-never]')});
  const match=page.locator(`a[href=${JSON.stringify(href)}]`).first();
  try{
   if(await match.isVisible()){await match.click();await page.waitForURL(u => href === '/' || u.pathname !== '/', {timeout:15000});await page.waitForLoadState('domcontentloaded');}
   else {await page.goto('http://localhost:3000'+href);}
   const heading=(await page.locator('h1').first().textContent().catch(()=>''))?.slice(0,100);
   results.links.push({href,url:page.url(),heading,ok:!await page.getByText('Internal Server Error',{exact:true}).count()});
  }catch(e){results.links.push({href,error:e.message.split('\n')[0]});}
 }
 await page.setViewportSize({width:390,height:844});await page.goto('http://localhost:3000/');
 const menu=page.getByTestId('button-menu');await menu.click();results.menus.push({label:'mobile',opened:await page.getByTestId('menu-panel').isVisible()});
 const search=page.getByTestId('input-mobile-search');await search.fill('print');await search.press('Enter');await page.waitForURL(/\/search\?q=print/);results.forms.push({form:'mobile-search',url:page.url(),ok:true});
 await page.goto('http://localhost:3000/');await menu.click();await page.keyboard.press('Escape');results.menus.push({label:'mobile Escape',closed:!await page.getByTestId('menu-panel').isVisible()});
 for(const route of ['/signin','/signup','/forgot']){await page.goto('http://localhost:3000'+route);const forms=page.locator('main form');for(let i=0;i<await forms.count();i++){const form=forms.nth(i),submit=form.locator('[type=submit]').first();if(await submit.count()){await submit.click();results.forms.push({form:route,invalidFields:await form.locator(':invalid').count(),url:page.url()});}}}
 for(const width of [1440,1024,820,768,390,320]){await page.setViewportSize({width,height:width<600?844:900});await page.goto('http://localhost:3000/');await page.waitForTimeout(500);results.metrics.push(await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,cardBodyPx:getComputedStyle(document.querySelector('.home-page section.grid p')).fontSize,heroHeadingPx:getComputedStyle(document.querySelector('h1')).fontSize,mainActionHeight:document.querySelector('[data-testid=button-start]').getBoundingClientRect().height,fonts:[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family)})));}
 }finally{await browser.close();fs.writeFileSync('.taste-skill/after/journeys.json',JSON.stringify(results,null,2));}
})().catch(e=>{console.error(e);process.exitCode=1});

