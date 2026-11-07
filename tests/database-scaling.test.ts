import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { applyLocalMigrations } from "../script/migrations";
import { XP_RULES } from "@/lib/xp/contracts";

vi.mock("server-only", () => ({}));
const directory=mkdtempSync(join(tmpdir(),"pylabs-scaling-"));
process.env.PYLABS_DB=join(directory,"test.db");
let sqlite:Database.Database;
let queries:typeof import("@/lib/queries");
let client:typeof import("@/db/client");
beforeAll(async()=>{
 sqlite=new Database(process.env.PYLABS_DB);applyLocalMigrations(sqlite);
 sqlite.prepare("INSERT INTO users(id,email,username,name,password_hash,created_at) VALUES(1,'scale@example.invalid','scale','Scale','',?)").run(Date.now());
 queries=await import("@/lib/queries");client=await import("@/db/client");
});
afterAll(()=>{client.closeLocalDb();sqlite.close();rmSync(directory,{recursive:true,force:true});});

describe("database scaling and notification integrity",()=>{
 it("awards a lesson transition exactly once under concurrent views and completions",async()=>{
  const completions=await Promise.all(Array.from({length:20},async()=>await queries.markLessonViewed(1,"what-is-python",true)));
  expect(completions.filter(Boolean)).toHaveLength(1);
  await Promise.all(Array.from({length:20},async()=>await queries.markLessonViewed(1,"what-is-python")));
  const xpService=await import("@/lib/xp/service");
  await Promise.all(Array.from({length:20},async()=>await xpService.recordLessonCompletionXp(1,"what-is-python")));
  expect(await queries.xpForUser(1)).toBe(XP_RULES.lesson);
  expect((await queries.progressSnapshot(1)).lessons["what-is-python"].completed).toBe(true);
  await expect(queries.markLessonViewed(1,"invented-lesson",true)).rejects.toThrow("Unknown curriculum");
 });
 it("does not grant mastery XP for old forged quizzes or browser practice flags",async()=>{
  sqlite.prepare("INSERT INTO quiz_attempts(user_id,scope,target_id,score,total,seconds,answers,created_at) VALUES(1,'final','invented',99999,1,0,'[]',?)").run(Date.now());
  sqlite.prepare("INSERT INTO exercise_attempts(user_id,lesson_id,passed,hints_used,code,created_at,practice_completed) VALUES(1,'what-is-python',1,0,'',?,1)").run(Date.now());
  expect(await queries.xpForUser(1)).toBe(XP_RULES.lesson);
  expect((await queries.progressSnapshot(1)).quizzes).toEqual({});
  expect((await queries.leaderboard())[0].exercisesPassed).toBe(0);
 });
 it("returns an exact rank beyond the old 1,000-row cutoff",async()=>{
  const add=sqlite.prepare("INSERT INTO users(id,email,username,name,password_hash,created_at) VALUES(?,?,?,?, '',0)");
  const complete=sqlite.prepare("INSERT INTO lesson_progress(user_id,lesson_id,module_id,completed,viewed_at,completed_at) VALUES(?,'what-is-python','basics',1,0,0)");
const award=sqlite.prepare("INSERT INTO xp_ledger(user_id,amount,source,target_id,idempotency_key,created_at) VALUES(?,5,'lesson','what-is-python',?,0)");
  sqlite.transaction(()=>{for(let id=10;id<1015;id+=1){add.run(id,`u${id}@example.invalid`,`user${id}`,id===1014?"ZZ Last Learner":`Learner ${String(id).padStart(5,"0")}`);complete.run(id);award.run(id,`lesson:${id}:what-is-python`);}})();
  expect(await queries.rankForUser(1014)).toBe(1006);
  expect(await queries.leaderboard(50)).toHaveLength(50);
  const plan=sqlite.prepare("EXPLAIN QUERY PLAN SELECT user_id FROM user_learning_stats WHERE eligible=1 AND xp>0 ORDER BY xp DESC,lessons_completed DESC,name COLLATE NOCASE,user_id LIMIT 50").all() as Array<{detail:string}>;
  expect(plan.some(row=>row.detail.includes("learning_rank"))).toBe(true);
  expect(plan.some(row=>row.detail.includes("TEMP B-TREE"))).toBe(false);
 });
 it("counts unread notifications beyond the returned page and returns actual insert IDs",async()=>{
  const ids:number[]=[];
  for(let index=0;index<25;index+=1) ids.push(await queries.createNotification({userId:1,title:`Notice ${index}`,message:"Message"}));
  expect(new Set(ids).size).toBe(25);
  const feed=await queries.getUserNotificationFeed(1,20);
  expect(feed.notifications).toHaveLength(20);expect(feed.unreadCount).toBe(25);
 });
 it("cannot mark or dismiss another learner's targeted notification",async()=>{
  const id=await queries.createNotification({userId:10,title:"Private",message:"Private message"});
  await queries.markNotificationAsRead(1,id);await queries.dismissNotification(1,id);
  expect(await client.rawGet("SELECT COUNT(*) count FROM notification_reads WHERE notification_id=? AND user_id=1",id)).toEqual({count:0});
  expect(await client.rawGet("SELECT COUNT(*) count FROM notification_dismissals WHERE notification_id=? AND user_id=1",id)).toEqual({count:0});
 });
 it("creates a version broadcast once under concurrent first requests",async()=>{
  const results=await Promise.all(Array.from({length:20},async()=>await queries.ensureVersionNotification({version:"v9.99.99",title:"Concurrent release",summary:"Exactly once"})));
  expect(results.filter(Boolean)).toHaveLength(1);
  expect(await client.rawGet("SELECT COUNT(*) count FROM notifications WHERE version='v9.99.99'")).toEqual({count:1});
 });
});
