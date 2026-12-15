/** Executes real SQL through a Worker and native D1 in Wrangler's locked workerd. */
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";

vi.mock("server-only", () => ({}));

type SqlStatement = { sql: string; params?: (string|number|null)[] };
type D1Result<T=Record<string,unknown>> = { success:boolean;results:T[];meta:{changes:number;rows_read:number;rows_written:number} };
type Runtime = { dispatchFetch(url:string,init?:RequestInit):Promise<Response>;dispose():Promise<void> };
const require=createRequire(import.meta.url);
const fromWrangler=createRequire(require.resolve("wrangler/package.json"));
const { Miniflare,convertV4MiniflareOptions }=fromWrangler("miniflare") as {
 Miniflare:new(options:unknown)=>Runtime;convertV4MiniflareOptions:(options:Record<string,unknown>)=>unknown;
};
const { unstable_splitSqlQuery:splitSql }=fromWrangler("wrangler") as {unstable_splitSqlQuery:(sql:string)=>string[]};
let runtime:Runtime;

async function batch(statements:SqlStatement[]):Promise<D1Result[]> {
 const response=await runtime.dispatchFetch("http://localhost/test",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(statements)});
 if(!response.ok) throw new Error(await response.text());
 return await response.json() as D1Result[];
}
async function query<T=Record<string,unknown>>(sql:string,...params:(string|number|null)[]):Promise<T[]> {
 return (await batch([{sql,params}]))[0].results as T[];
}
function applicationBinding(observe?: (sql:string,result:D1Result)=>void):import("@/db/client").D1Binding {
 type NativeStatement={sql:string;params:(string|number|null)[];bind:(...params:(string|number|null)[])=>NativeStatement;all:()=>Promise<D1Result>;run:()=>Promise<D1Result>};
 const binding={
  prepare(sql:string):NativeStatement {
   return {sql,params:[],bind(...params){this.params=params;return this;},
    async all(){const result=(await batch([{sql:this.sql,params:this.params}]))[0];observe?.(this.sql,result);return result;},
    async run(){return await this.all();}};
  },
  // Quiz finalization commits its attempt and ledger rows in one batch, so
  // observe batched statements too, not only single ones.
  async batch(statements:NativeStatement[]){const results=await batch(statements.map(({sql,params})=>({sql,params})));statements.forEach((statement,index)=>observe?.(statement.sql,results[index]));return results;},
 };
 // Only transport is bridged; every application SQL statement executes in workerd D1.
 return binding as unknown as import("@/db/client").D1Binding;
}

beforeAll(async()=>{
 runtime=new Miniflare(convertV4MiniflareOptions({
  modules:true,compatibilityDate:"2026-09-02",d1Databases:["DB"],cf:false,unsafeRegisterWorker:false,
  script:`export default {async fetch(request,env){try {const statements=await request.json();return Response.json(await env.DB.batch(statements.map(({sql,params=[]})=>env.DB.prepare(sql).bind(...params))));}catch(error){return new Response(String(error),{status:500});}}}`,
 }));
 for(const name of readdirSync("migrations").filter(name=>/^\d+_.+\.sql$/.test(name)).sort()) {
  const statements=splitSql(readFileSync(join("migrations",name),"utf8"));
  await batch(statements.map(sql=>({sql})));
 }
 await query("INSERT INTO users(id,email,username,name,password_hash,created_at) VALUES(1,'d1@example.invalid','d1user','D1 Learner','',0)");
},90000);
afterAll(async()=>{await runtime?.dispose();},30000);

describe("native D1 integration",()=>{
 it("applies every migration including SQL triggers and generated XP columns",async()=>{
  expect(await query("SELECT xp,eligible FROM user_learning_stats WHERE user_id=1")).toEqual([{xp:0,eligible:1}]);
  expect((await query<{name:string}>("SELECT name FROM sqlite_master WHERE type='table'")).map(row=>row.name)).toContain("storage_reservations");
 });
 it("rolls back native D1 batches and aggregate side effects on an FK failure",async()=>{
  await expect(batch([{sql:"UPDATE users SET name='wrong' WHERE id=1"},{sql:"INSERT INTO notes(user_id,lesson_id,body,updated_at) VALUES(999,'missing','',0)"}])).rejects.toThrow();
  expect(await query("SELECT name FROM users WHERE id=1")).toEqual([{name:"D1 Learner"}]);
  expect(await query("SELECT name FROM user_learning_stats WHERE user_id=1")).toEqual([{name:"D1 Learner"}]);
 });
 it("spends an administrator recovery grant once on native D1", async () => {
  const { runWithDatabaseBinding } = await import("@/db/client");
  const { resetPasswordWithAdminGrant } = await import("@/lib/auth-security");
  await query("INSERT INTO users(id,email,username,name,password_hash,created_at) VALUES(203,'recovery@example.invalid','recovery','Recovery','before',0)");
  try {
   const [grant] = await query<{ id: number }>(`INSERT INTO admin_recovery_requests
     (user_id,status,request_token_hash,created_at,expires_at)
     VALUES(203,'approved','fixture-grant',0,?) RETURNING id`, Date.now() + 60_000);
   await runWithDatabaseBinding(applicationBinding(), async () => {
    expect(await resetPasswordWithAdminGrant(203, grant.id, "different-grant", "discard")).toBe(false);
    expect(await resetPasswordWithAdminGrant(203, grant.id, "fixture-grant", "after")).toBe(true);
    expect(await resetPasswordWithAdminGrant(203, grant.id, "fixture-grant", "replay")).toBe(false);
   });
   expect(await query("SELECT password_hash FROM users WHERE id=203")).toEqual([{ password_hash: "after" }]);
   expect(await query("SELECT status, request_token_hash FROM admin_recovery_requests WHERE id=?", grant.id))
    .toEqual([{ status: "used", request_token_hash: null }]);
  } finally {
   await query("DELETE FROM users WHERE id=203");
  }
 });
 it("has one winner for simultaneous lesson-completion CAS requests",async()=>{
  const results=await Promise.all(Array.from({length:16},async()=>await query("INSERT INTO lesson_progress(user_id,lesson_id,module_id,completed,viewed_at,completed_at) VALUES(1,'what-is-python','basics',1,0,0) ON CONFLICT(user_id,lesson_id) DO UPDATE SET completed=1 WHERE lesson_progress.completed=0 RETURNING id")));
  expect(results.filter(rows=>rows.length===1)).toHaveLength(1);
  // Since 0031 the flag pays nothing; the completion request writes the +5
  // ledger award, keyed once per learner and lesson.
  expect(await query("SELECT xp FROM user_learning_stats WHERE user_id=1")).toEqual([{xp:0}]);
  const award="INSERT INTO xp_ledger(user_id,amount,source,target_id,idempotency_key,created_at) SELECT 1,5,'lesson','what-is-python','lesson:1:what-is-python',1788782400000 WHERE EXISTS(SELECT 1 FROM lesson_progress WHERE user_id=1 AND lesson_id='what-is-python' AND completed=1) ON CONFLICT(idempotency_key) DO NOTHING RETURNING amount";
  const paid=await Promise.all(Array.from({length:8},async()=>await query(award)));
  expect(paid.filter(rows=>rows.length===1)).toHaveLength(1);
  expect(await query("SELECT xp FROM user_learning_stats WHERE user_id=1")).toEqual([{xp:5}]);
 });
 it("counts only immutable verified assessments and rejects issuance replay",async()=>{
  await query("INSERT INTO quiz_attempts(user_id,scope,target_id,score,total,seconds,answers,created_at) VALUES(1,'final','forged',9999,1,0,'[]',0)");
  expect(await query("SELECT xp FROM user_learning_stats WHERE user_id=1")).toEqual([{xp:5}]);
  await query("INSERT INTO issued_assessment_attempts(id,user_id,scope,target_id,curriculum_revision,questions_json,created_at,expires_at) VALUES('issued-d1',1,'final','all','test-revision','[\"question-one\"]',0,9999999999999)");
  const result=await query("INSERT INTO quiz_attempts(user_id,scope,target_id,score,total,seconds,answers,created_at,verified,issued_attempt_id) VALUES(1,'final','all',1,1,1,'[]',1000,1,'issued-d1') RETURNING id");
  expect(result).toHaveLength(1);
  expect(await query("SELECT xp,quiz_points,perfect_quizzes FROM user_learning_stats WHERE user_id=1")).toEqual([{xp:5,quiz_points:1,perfect_quizzes:1}]);
  await expect(query("INSERT INTO quiz_attempts(user_id,scope,target_id,score,total,seconds,answers,created_at,verified,issued_attempt_id) VALUES(1,'final','all',1,1,1,'[]',1000,1,'issued-d1')")).rejects.toThrow();
  await expect(query("UPDATE quiz_attempts SET score=0 WHERE issued_attempt_id='issued-d1'")).rejects.toThrow();
 });
 it("uses the indexed summary for a bounded leaderboard read",async()=>{
  const plan=await query<{detail:string}>("EXPLAIN QUERY PLAN SELECT user_id FROM user_learning_stats WHERE eligible=1 AND xp>0 ORDER BY xp DESC,lessons_completed DESC,name COLLATE NOCASE,user_id LIMIT 50");
  expect(plan.some(row=>row.detail.includes("learning_rank"))).toBe(true);
  expect(plan.some(row=>row.detail.includes("TEMP B-TREE"))).toBe(false);
 });
 it("stores a leaderboard and keeps it clear of renamed and erased learners on native D1 (0040)",async()=>{
  const {runWithDatabaseBinding}=await import("@/db/client");
  const analytics=await import("@/db/queries/analytics");
  await query("INSERT INTO users(id,email,username,name,password_hash,created_at) VALUES(204,'board@example.invalid','board','Board Learner','',0)");
  await query("INSERT INTO lesson_progress(user_id,lesson_id,module_id,completed,viewed_at,completed_at) VALUES(204,'what-is-python','basics',1,0,0)");
  await query("INSERT INTO xp_ledger(user_id,amount,source,target_id,idempotency_key,created_at) VALUES(204,9,'lesson','what-is-python','lesson:204:what-is-python',1788782400000)");
  const now=Date.UTC(2030,0,1,10);
  await runWithDatabaseBinding(applicationBinding(),async()=>{
   expect((await analytics.leaderboardSnapshot(now)).rows.map(row=>row.userId)).toEqual([204,1]);
   expect(await analytics.rankForUser(1,now)).toBe(2);
  });
  await query("UPDATE users SET name='Renamed Board' WHERE id=204");
  expect(await query("SELECT json_extract(e.value,'$.name') AS name FROM board_snapshot, json_each(board_snapshot.entries) e WHERE board='all-time' AND json_extract(e.value,'$.userId')=204")).toEqual([{name:"Renamed Board"}]);
  await query("DELETE FROM users WHERE id=204");
  await runWithDatabaseBinding(applicationBinding(),async()=>{
   expect((await analytics.leaderboardSnapshot(now)).rows.map(row=>row.userId)).toEqual([1]);
   expect(await analytics.rankForUser(1,now)).toBe(1);
  });
 });
 it("reserves, completes and erases storage with durable cleanup and retained-byte accounting",async()=>{
  const stamp=Date.now();
  await query("INSERT INTO users(id,email,username,name,password_hash,created_at) VALUES(2,'storage@example.invalid','storeuser','Storage','',?)",stamp);
  await query("INSERT INTO storage_reservations(reservation_id,user_id,object_key,size_bytes,name,mime_type,kind,created_at,expires_at) VALUES('reservation-d1',2,'d1-object',32,'test.py','text/x-python','code',?,?)",stamp,stamp+300000);
  expect(await query("SELECT retained_bytes FROM storage_accounts WHERE scope='global'")).toEqual([{retained_bytes:32}]);
  expect(await query("UPDATE storage_reservations SET status='complete' WHERE reservation_id='reservation-d1' AND status='reserved' RETURNING reservation_id")).toEqual([{reservation_id:"reservation-d1"}]);
  expect(await query("SELECT storage_key FROM files WHERE user_id=2")).toEqual([{storage_key:"d1-object"}]);
  await query("DELETE FROM users WHERE id=2");
  expect(await query("SELECT COUNT(*) count FROM files WHERE user_id=2")).toEqual([{count:0}]);
  expect(await query("SELECT retained_bytes FROM storage_accounts WHERE scope='global'")).toEqual([{retained_bytes:32}]);
  expect(await query("SELECT reconciled FROM orphan_cleanup_queue WHERE object_key='d1-object'")).toEqual([{reconciled:0}]);
  expect(await query("SELECT user_id,operation_class FROM storage_usage_ledger WHERE object_key='d1-object' ORDER BY id")).toEqual([{user_id:null,operation_class:"A"},{user_id:null,operation_class:"FREE"}]);
 });
 it("maintains new practice/day summaries without trusting legacy scores", async()=>{
  await query("INSERT INTO exercise_attempts(user_id,lesson_id,passed,practice_completed,created_at) VALUES(1,'what-is-python',0,1,1788782400000)");
  await query("INSERT INTO exercise_attempts(user_id,lesson_id,passed,practice_completed,created_at) VALUES(1,'what-is-python',0,1,1788782400000)");
  expect(await query("SELECT completed_exercises,total_xp FROM user_learning_totals WHERE user_id=1")).toEqual([{completed_exercises:1,total_xp:5}]);
  expect(await query("SELECT attempts,completions FROM learning_exercise_summary WHERE user_id=1")).toEqual([{attempts:2,completions:2}]);
  expect(await query("SELECT attempts FROM learning_target_analytics WHERE kind='quiz'")).toEqual([{attempts:1}]);
  const plan=await query<{detail:string}>("EXPLAIN QUERY PLAN SELECT * FROM user_daily_activity WHERE user_id=1 AND day>='2026-08-01' ORDER BY day");
  expect(plan.some(row=>row.detail.includes("INDEX"))).toBe(true);
  expect(plan.some(row=>row.detail.includes("TEMP B-TREE"))).toBe(false);
 });
 it("grants a single native D1 summary lease under concurrent scheduler calls", async()=>{
  const results=await Promise.all(Array.from({length:16},(_,index)=>query("INSERT INTO summary_job_leases(name,holder,expires_at) VALUES('concurrent',?,2000) ON CONFLICT(name) DO UPDATE SET holder=excluded.holder,expires_at=excluded.expires_at WHERE summary_job_leases.expires_at<=1000 RETURNING holder",String(index))));
  expect(results.filter(rows=>rows.length===1)).toHaveLength(1);
 });

 it("runs the actual summary jobs over native D1 batches", async()=>{
  const {runWithDatabaseBinding}=await import("@/db/client");
  const jobs=await import("@/jobs/update-summaries");
  await runWithDatabaseBinding(applicationBinding(),async()=>{
   expect(await jobs.computeDailyStats("2026-09-07")).toEqual({status:"complete",rows:1});
  });
  expect(await query("SELECT active_users,exercises FROM daily_activity_stats WHERE date='2026-09-07'")).toEqual([{active_users:1,exercises:2}]);
  // 0038 dropped the unused leaderboard copy; exclusion must still work without it.
  expect(await query("SELECT name FROM sqlite_master WHERE name IN ('leaderboard_cache','summary_leaderboard_visibility')")).toEqual([]);
 });

 it("records the actual application's per-attempt awards atomically on native D1",async()=>{
  const {runWithDatabaseBinding}=await import("@/db/client");
  const {createQuizAttempt,finalizeQuizAttempt}=await import("@/lib/assessment");
  const {FULL_LESSONS:LESSONS}=await import("./helpers/lessons");
  const {selectionFor}=await import("./helpers/quiz");
  await query("INSERT INTO users(id,email,username,name,password_hash,created_at) VALUES(201,'awards@example.invalid','awards','Award Learner','',0)");
  const inserts:{rowsRead:number;changes:number}[]=[];
  const binding=applicationBinding((sql,result)=>{
   if(sql.startsWith("INSERT INTO quiz_attempts"))inserts.push({rowsRead:result.meta.rows_read,changes:result.meta.changes});
  });
  const lesson=LESSONS[0];
  const drawn=Math.min(lesson.quiz.length,12);
  const answers=(attempt:{questions:{id:string}[]},count:number)=>lesson.quiz.filter(q=>attempt.questions.some(a=>a.id===q.id)).map((q,i)=>selectionFor(q,i<count));
  await runWithDatabaseBinding(binding,async()=>{
   const initial=await createQuizAttempt(201,"lesson",lesson.id);
   const first=await finalizeQuizAttempt(201,{attemptId:initial.attemptId,selections:answers(initial,drawn)});
   // X2: perfect score → 2 per correct + 6 perfect bonus, through the ledger.
   expect(first.xpEarned).toBe(drawn*2+6);
   const issued=await Promise.all(Array.from({length:6},()=>createQuizAttempt(201,"lesson",lesson.id)));
   const results=await Promise.all(issued.map(a=>finalizeQuizAttempt(201,{attemptId:a.attemptId,selections:answers(a,2)})));
   // Lower retakes earn nothing and take nothing back.
   expect(results.every(r=>r.xpEarned===0)).toBe(true);
   expect(await finalizeQuizAttempt(201,{attemptId:initial.attemptId,selections:[]})).toEqual(first);
   const replayed=await Promise.all(Array.from({length:6},()=>finalizeQuizAttempt(201,{attemptId:issued[0].attemptId,selections:[]})));
   expect(replayed.every(r=>r.xpEarned===results[0].xpEarned)).toBe(true);
  });
  expect(inserts).toHaveLength(7); // Replays never write or grant again.
  // Native D1 includes trigger mutations in meta.changes; count committed
  // attempt rows separately instead of mistaking that metadata for insert count.
  expect(inserts.every(r=>r.changes>0&&r.rowsRead>0),JSON.stringify(inserts)).toBe(true);
  expect(await query("SELECT COUNT(*) AS attempts FROM quiz_attempts WHERE user_id=201")).toEqual([{attempts:7}]);
  expect(await query("SELECT COUNT(*) AS n FROM quiz_attempts WHERE user_id=201 AND xp_in_ledger=1 AND xp_earned IS NULL")).toEqual([{n:7}]);
  expect(await query("SELECT SUM(amount) AS awarded FROM xp_ledger WHERE user_id=201")).toEqual([{awarded:drawn*2+6}]);
  expect(await query("SELECT xp FROM user_learning_stats WHERE user_id=201")).toEqual([{xp:drawn*2+6}]);
  await expect(query("UPDATE quiz_attempts SET xp_earned=999 WHERE user_id=201")).rejects.toThrow("immutable");
  // The award's credit read is two indexed point lookups, never a history scan.
  const plan=await query<{detail:string}>(`EXPLAIN QUERY PLAN SELECT
   COALESCE((SELECT credit FROM xp_award_baseline WHERE user_id=? AND source='quiz' AND target_id=?),0)
   + COALESCE((SELECT SUM(amount) FROM xp_ledger WHERE user_id=? AND source='quiz' AND target_id=?),0)`,201,lesson.id,201,lesson.id);
  expect(plan.some(row=>row.detail.includes("xp_ledger_user_target"))).toBe(true);
  expect(plan.some(row=>/xp_award_baseline USING PRIMARY KEY/.test(row.detail))).toBe(true);
  expect(plan.some(row=>/SCAN xp_ledger\b/.test(row.detail))).toBe(false);
  // The FROM-less outer SELECT is SQLite's one-row "SCAN CONSTANT ROW"; no table is scanned.
  expect(plan.some(row=>row.detail.includes("SCAN")&&!row.detail.includes("CONSTANT ROW")),JSON.stringify(plan)).toBe(false);
 },30000);

});
