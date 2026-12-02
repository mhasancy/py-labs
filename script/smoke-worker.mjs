/** Real built OpenNext/Cloudflare Worker smoke; creates only disposable local state. */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { createHash, randomBytes } from "node:crypto";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const require=createRequire(import.meta.url);
const fromWrangler=createRequire(require.resolve("wrangler/package.json"));
const { Miniflare,convertV4MiniflareOptions }=fromWrangler("miniflare");
const { unstable_splitSqlQuery:splitSql }=fromWrangler("wrangler");
const bundle=resolve(process.argv[2]??".wrangler/security-smoke/custom-worker.js");
await readFile(bundle); // A missing build must fail before runtime startup.
const temporary=await mkdtemp(join(tmpdir(),"pylabs-worker-smoke-"));
const secret=randomBytes(32).toString("hex");
const evidence=[];
let runtime;
function passed(check,extra={}){evidence.push({check,status:"pass",...extra});console.log(`[worker smoke] PASS ${check}`);}
const requestId = response => {
 const id=response.headers.get("x-request-id");
 assert.match(id??"",/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i,"Private responses need a generated UUID");
 return id;
};
function publicHeaders(response){
 assert.equal(response.headers.get("x-request-id"),null,"Public cache entries cannot contain request IDs");
 assert.equal(response.headers.get("x-d1-bookmark"),null,"Public cache entries cannot contain database bookmarks");
 assert.equal(response.headers.get("set-cookie"),null,"Public catalog must never set cookies");
 assert.ok(!/cookie|authorization/i.test(response.headers.get("vary")??""),"Catalog cannot vary by identity");
}
function assertCatalog(body){
 const data=JSON.parse(body);
 assert.deepEqual(Object.keys(data).sort(),["modules","schemaVersion"]);
 assert.equal(data.schemaVersion,1);
 assert.ok(Array.isArray(data.modules)&&data.modules.length>0&&data.modules.length<=128);
 let lessons=0;
 for(const curriculumModule of data.modules){
  assert.deepEqual(Object.keys(curriculumModule).sort(),["blurb","id","lessons","title"]);
  for(const name of ["blurb","id","title"])assert.equal(typeof curriculumModule[name],"string");
  assert.ok(Array.isArray(curriculumModule.lessons));
  for(const lesson of curriculumModule.lessons){
   assert.deepEqual(Object.keys(lesson).sort(),["id","minutes","summary","title"]);
   for(const name of ["id","summary","title"])assert.equal(typeof lesson[name],"string");
   assert.ok(Number.isFinite(lesson.minutes)&&lesson.minutes>0);lessons++;
  }
 }
 assert.ok(lessons>0&&lessons<=2000);
 return {modules:data.modules.length,lessons};
}
try {
 const started=performance.now();
 runtime=new Miniflare(convertV4MiniflareOptions({
  cf:false,unsafeTriggerHandlers:true,resourcePersistencePath:temporary,logRequests:false,
  workers:[{
   name:"pylabs-smoke",modules:true,scriptPath:bundle,
   compatibilityDate:"2026-09-02",compatibilityFlags:["nodejs_compat","global_fetch_strictly_public"],
   unsafeRegisterWorker:false,d1Databases:{DB:"pylabs-smoke-db"},r2Buckets:{BUCKET:"pylabs-smoke-bucket"},
   assets:{directory:resolve(".open-next/assets"),binding:"ASSETS",routerConfig:{has_user_worker:true}},
   bindings:{
    NODE_ENV:"production",NEXT_PUBLIC_APP_URL:"https://mahadi.net",
    NEXT_PUBLIC_PYTHON_RUNNER_URL:"https://runner.mahadi.net/python-runner.html",
    ADMIN_EMAIL:"operator@example.invalid",CRON_SECRET:secret,HEALTH_CHECK_TOKEN:secret,
    RATE_LIMIT_SECRET:secret,RECOVERY_PEPPER:secret,STORAGE_PAUSED:"true",DB_LOG_SAMPLE_RATE:"0",
    PBKDF2_ITERATIONS:"100000",PBKDF2_VALIDATED_ITERATIONS:"100000",
   },
  },{
   // This separate fixture worker is created in memory only; it is never bundled
   // into the application or deployed and has no externally reachable listener.
   name:"pylabs-smoke-fixture",modules:true,compatibilityDate:"2026-09-02",unsafeRegisterWorker:false,
   d1Databases:{DB:"pylabs-smoke-db"},
   script:`export default {async fetch(request,env){const statements=await request.json();return Response.json(await env.DB.batch(statements.map(statement=>typeof statement==='string'?env.DB.prepare(statement):env.DB.prepare(statement.sql).bind(...(statement.params??[])))));}}`,
  }],
 }));
 const health=await runtime.dispatchFetch("https://mahadi.net/api/health");
 assert.equal(health.status,200,await health.clone().text());assert.deepEqual(await health.json(),{status:"ok"});
 passed("built Worker starts and liveness responds",{startupAndFirstRequestMs:Math.round(performance.now()-started)});
 // Deliberately before migrations: this public catalog must have no schema or
 // authorization dependency, including on a cold Worker cache miss.
 const manifest=await runtime.dispatchFetch("https://mahadi.net/api/curriculum/latest",{headers:{cookie:"untrusted=one","x-request-id":"caller-controlled","x-d1-bookmark":"invalid-untrusted-bookmark"}});
 assert.equal(manifest.status,200,await manifest.clone().text());publicHeaders(manifest);
 assert.match(manifest.headers.get("cache-control")??"",/^public, max-age=60(?:,|$)/);
 const manifestBody=await manifest.json();assert.deepEqual(Object.keys(manifestBody).sort(),["url","version"]);
 assert.match(manifestBody.version,/^sha256-[a-f0-9]{64}$/);assert.equal(manifestBody.url,`/api/curriculum/${manifestBody.version}`);
 const catalogUrl=new URL(manifestBody.url,"https://mahadi.net").href;
 const catalog=await runtime.dispatchFetch(catalogUrl);
 assert.equal(catalog.status,200,await catalog.clone().text());publicHeaders(catalog);
 assert.match(catalog.headers.get("cache-control")??"",/^public, max-age=31536000, immutable, stale-while-revalidate=86400$/);
 assert.equal(catalog.headers.get("etag"),`"${manifestBody.version}"`);
 assert.equal(catalog.headers.get("x-content-type-options"),"nosniff");
 const catalogBody=await catalog.text();assert.ok(Buffer.byteLength(catalogBody)<=1_048_576,"Public metadata response must stay bounded");
 assert.equal(manifestBody.version,`sha256-${createHash("sha256").update(catalogBody).digest("hex")}`);
 const catalogCounts=assertCatalog(catalogBody);
 passed("cold public curriculum works before migrations with sanitized content-addressed metadata",catalogCounts);
 const repeatedCatalog=await runtime.dispatchFetch(catalogUrl,{headers:{cookie:"untrusted=two","x-request-id":"another-caller","x-d1-bookmark":"another-invalid-bookmark"}});
 assert.equal(repeatedCatalog.status,200);publicHeaders(repeatedCatalog);assert.equal(await repeatedCatalog.text(),catalogBody);
 const conditionalCatalog=await runtime.dispatchFetch(catalogUrl,{headers:{"if-none-match":`"${manifestBody.version}"`}});
 assert.equal(conditionalCatalog.status,304);publicHeaders(conditionalCatalog);assert.equal(await conditionalCatalog.text(),"");
 assert.ok(conditionalCatalog.headers.get("cache-control")?.includes("immutable"));
 passed("public curriculum responses ignore identity headers and preserve immutable conditional caching");
 const unavailableCatalog=await runtime.dispatchFetch(`https://mahadi.net/api/curriculum/sha256-${"0".repeat(64)}`);
 assert.equal(unavailableCatalog.status,404);assert.ok(unavailableCatalog.headers.get("cache-control")?.includes("no-store"));await unavailableCatalog.text();
 const queriedManifest=await runtime.dispatchFetch("https://mahadi.net/api/curriculum/latest?private=one");
 assert.equal(queriedManifest.status,400);assert.ok(queriedManifest.headers.get("cache-control")?.includes("no-store"));await queriedManifest.text();
 passed("unavailable or parameterized curriculum requests cannot create public cache entries");
 const unauthorizedReady=await runtime.dispatchFetch("https://mahadi.net/api/health?ready=1");
 assert.equal(unauthorizedReady.status,401);passed("readiness rejects missing credentials");
 const missingSchema=await runtime.dispatchFetch("https://mahadi.net/api/health?ready=1",{headers:{authorization:`Bearer ${secret}`}});
 assert.equal(missingSchema.status,503);passed("readiness fails closed before migrations");
 const fixture=await runtime.getWorker("pylabs-smoke-fixture");
 const fixtureSql=async(sql,...params)=>{
  const response=await fixture.fetch("http://fixture.invalid/",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify([{sql,params}])});
  assert.equal(response.status,200,"Synthetic fixture SQL failed");
  const [result]=await response.json();assert.equal(result.success,true);return result.results;
 };
 let migrationCount=0;
 for(const name of (await readdir("migrations")).filter(name=>/^\d+_.+\.sql$/.test(name)).sort()){
  const statements=splitSql(await readFile(join("migrations",name),"utf8"));
  const response=await fixture.fetch("http://fixture.invalid/",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(statements)});
  assert.equal(response.status,200,`Migration ${name} failed`);await response.json();migrationCount++;
 }
 passed("all migrations run on native D1",{migrationCount});
 const ready=await runtime.dispatchFetch("https://mahadi.net/api/health?ready=1",{headers:{authorization:`Bearer ${secret}`}});
 if(ready.status!==200){
  evidence.push({check:"authenticated readiness validates native D1 and R2 bindings",status:"fail",httpStatus:ready.status});
  console.error(`[worker smoke] FAIL authenticated readiness returned ${ready.status}`);await ready.text();process.exitCode=1;
 } else { const data=await ready.json();assert.equal(data.status,"ok");assert.equal(data.ready,true);passed("authenticated readiness validates native D1 and R2 bindings"); }
 const readyId=requestId(ready);
 const bookmark=ready.headers.get("x-d1-bookmark");
 assert.ok(bookmark&&bookmark.length<=1024,"Built entrypoint and route module must share the request-scoped D1 session");
 assert.ok(ready.headers.get("cache-control")?.includes("no-store"));
 // Alternating overlapping authorized and unauthorized requests detects
 // accidental isolate-global context/bookmark reuse in the actual bundle.
 const concurrent=await Promise.all(Array.from({length:4},(_,index)=>runtime.dispatchFetch("https://mahadi.net/api/health?ready=1",{
  headers:index%2===0?{authorization:`Bearer ${secret}`,"x-d1-bookmark":bookmark,"x-request-id":"forged"}:{"x-request-id":"forged"},
 })));
 const ids=new Set([readyId]);
 for(const [index,response]of concurrent.entries()){
  const id=requestId(response);assert.ok(!ids.has(id),"Overlapping requests must not share a request ID");ids.add(id);
  assert.equal(response.status,index%2===0?200:401);
  if(index%2===0){assert.ok(response.headers.get("x-d1-bookmark"));assert.equal((await response.json()).ready,true);}
  else{assert.equal(response.headers.get("x-d1-bookmark"),null);assert.deepEqual(await response.json(),{status:"error"});}
 }
 const afterPrivate=await runtime.dispatchFetch("https://mahadi.net/api/health");
 assert.equal(afterPrivate.headers.get("x-d1-bookmark"),null);await afterPrivate.text();
 passed("native request contexts emit fresh private IDs/bookmarks without leaking across concurrent requests");
 const signIn=await runtime.dispatchFetch("https://mahadi.net/signin");
 assert.equal(signIn.status,200);const html=await signIn.text();
 const csp=signIn.headers.get("content-security-policy")??"";
 const nonce=csp.match(/'nonce-([^']+)'/)?.[1];assert.ok(nonce,"CSP must carry a fresh nonce");
 assert.ok(csp.includes("'strict-dynamic'"));assert.ok(!csp.includes("'unsafe-eval'"));
 const executable=[...html.matchAll(/<script\b[^>]*>/gi)].map(match=>match[0]).filter(tag=>!tag.includes('type="application/ld+json"'));
 assert.ok(executable.length>0,"Next must emit hydration scripts");
 assert.ok(executable.every(tag=>tag.includes(`nonce="${nonce}"`)),"Every Next script must use the response nonce");
 const second=await runtime.dispatchFetch("https://mahadi.net/signin");await second.text();
 assert.notEqual(second.headers.get("content-security-policy")?.match(/'nonce-([^']+)'/)?.[1],nonce);
 assert.equal(signIn.headers.get("strict-transport-security"),"max-age=31536000; includeSubDomains");
 passed("production HTML hydration scripts match fresh nonce CSP and HSTS",{scriptCount:executable.length});
 const staticPath=html.match(/<script[^>]+src="([^"?]+\.js)/)?.[1];assert.ok(staticPath);
 const asset=await runtime.dispatchFetch(new URL(staticPath,"https://mahadi.net").href);await asset.arrayBuffer();
 assert.equal(asset.status,200);
 assert.ok(asset.headers.get("cache-control")?.includes("max-age=31536000"));assert.ok(asset.headers.get("cache-control")?.includes("immutable"));
 if(asset.headers.get("access-control-allow-origin")!=="*"){
  evidence.push({check:"native ASSETS serves Next chunks with embed CORS",status:"fail"});
  console.error("[worker smoke] FAIL native ASSETS chunk is missing embed CORS");process.exitCode=1;
 } else passed("native ASSETS serves Next chunks with embed CORS");
 const unauthorizedCron=await runtime.dispatchFetch("https://mahadi.net/api/internal/maintenance",{method:"POST"});
 assert.equal(unauthorizedCron.status,401);passed("maintenance rejects missing credentials");
 const today=new Date().toISOString().slice(0,10);
 const todayStart=Date.parse(`${today}T00:00:00Z`);
 const yesterday=new Date(todayStart-86_400_000).toISOString().slice(0,10);
 // Synthetic learner events prove that jobs publish real summaries, not merely
 // a successful empty response. All fixture values remain in disposable D1.
 for(const [id,name,stamp]of [[101,"Smoke Alpha",todayStart-3_600_000],[102,"Smoke Beta",todayStart+1]]){
  await fixtureSql("INSERT INTO users(id,email,username,name,password_hash,created_at) VALUES(?,?,?,?,?,?)",id,`smoke${id}@example.invalid`,`smoke${id}`,name,"",stamp);
  await fixtureSql("INSERT INTO lesson_progress(user_id,lesson_id,module_id,completed,viewed_at,completed_at) VALUES(?,?,?,1,?,?)",id,"what-is-python","basics",stamp,stamp);
  // Since 0031 only the ledger pays XP; the app writes this row with the completion.
  await fixtureSql("INSERT INTO xp_ledger(user_id,amount,source,target_id,idempotency_key,created_at) VALUES(?,5,'lesson',?,?,?)",id,"what-is-python",`lesson:${id}:what-is-python`,stamp);
 }
 const maintenance=await runtime.dispatchFetch("https://mahadi.net/api/internal/maintenance",{method:"POST",headers:{authorization:`Bearer ${secret}`}});
 assert.equal(maintenance.status,200,await maintenance.clone().text());const maintenanceBody=await maintenance.json();
 assert.equal(maintenanceBody.leaderboard,undefined);assert.equal(maintenanceBody.daily.status,"complete");
 // The leaderboard_cache copy is rebuilt by the daily run only.
 assert.equal((await fixtureSql("SELECT COUNT(*) AS count FROM leaderboard_cache"))[0].count,0);
 const [currentStats]=await fixtureSql("SELECT active_users,lessons,completions FROM daily_activity_stats WHERE date=?",today);
 assert.deepEqual(currentStats,{active_users:1,lessons:1,completions:1});
 passed("authorized hourly maintenance publishes current-day summaries and leaves the leaderboard copy to the daily run");
 await fixtureSql("DELETE FROM leaderboard_cache");
 await fixtureSql("DELETE FROM daily_activity_stats WHERE date=?",today);
 const scheduled=await runtime.dispatchFetch("https://mahadi.net/cdn-cgi/local/scheduled?cron=0%20*%20*%20*%20*");
 assert.equal(scheduled.status,200,(await scheduled.clone().text()).slice(0,300));const scheduledBody=await scheduled.text();
 assert.ok(/ok|success|scheduled/i.test(scheduledBody),"Local scheduler must confirm invocation");
 assert.equal((await fixtureSql("SELECT COUNT(*) AS count FROM leaderboard_cache"))[0].count,0);
 assert.equal((await fixtureSql("SELECT lessons FROM daily_activity_stats WHERE date=?",today))[0].lessons,1);
 passed("custom Worker hourly Cron rebuilds current-day summaries");
 await fixtureSql("DELETE FROM daily_activity_stats WHERE date=?",yesterday);
 const scheduledDaily=await runtime.dispatchFetch("https://mahadi.net/cdn-cgi/local/scheduled?cron=0%200%20*%20*%20*");
 assert.equal(scheduledDaily.status,200,(await scheduledDaily.clone().text()).slice(0,300));await scheduledDaily.text();
 assert.deepEqual((await fixtureSql("SELECT active_users,new_users,lessons,completions FROM daily_activity_stats WHERE date=?",yesterday))[0],{active_users:1,new_users:1,lessons:1,completions:1});
 assert.deepEqual(await fixtureSql("SELECT rank,user_id,total_xp FROM leaderboard_cache ORDER BY rank"),[{rank:1,user_id:101,total_xp:5},{rank:2,user_id:102,total_xp:5}]);
 const [dailyLease]=await fixtureSql("SELECT completed_at,expires_at FROM summary_job_leases WHERE name=?",`daily:${yesterday}`);
 assert.ok(dailyLease.completed_at>0);assert.equal(dailyLease.expires_at,0);
 passed("custom Worker midnight Cron finalizes the previous UTC day's real learning aggregate");
 console.log(JSON.stringify({runtime:"locked Miniflare/workerd",hosted:false,bundle,migrations:migrationCount,checks:evidence},null,2));
} catch(error){
 console.error(`[worker smoke] FAIL ${error instanceof Error?error.message:"unknown failure"}`);
 process.exitCode=1;
} finally {
 await runtime?.dispose();await rm(temporary,{recursive:true,force:true});
}
