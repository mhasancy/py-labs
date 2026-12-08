import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { applyLocalMigrations } from "../script/migrations";
import { payLessonXp } from "./helpers/xp";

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

describe("database scaling and one-time message integrity",()=>{
 it("records a lesson transition exactly once under concurrent views and completions",async()=>{
  const completions=await Promise.all(Array.from({length:20},async()=>await queries.markLessonViewed(1,"what-is-python",true)));
  expect(completions.filter(Boolean)).toHaveLength(1);
  await Promise.all(Array.from({length:20},async()=>await queries.markLessonViewed(1,"what-is-python")));
  // Since 0031 the completion flag pays nothing by itself: the +5 award is a
  // ledger write in recordLessonProgress (tests/lesson-xp.test.ts).
  expect(await queries.xpForUser(1)).toBe(0);
  expect((await queries.progressSnapshot(1)).lessons["what-is-python"].completed).toBe(true);
  await expect(queries.markLessonViewed(1,"invented-lesson",true)).rejects.toThrow("Unknown curriculum");
 });
 it("does not grant mastery XP for old forged quizzes or browser practice flags",async()=>{
  sqlite.prepare("INSERT INTO quiz_attempts(user_id,scope,target_id,score,total,seconds,answers,created_at) VALUES(1,'final','invented',99999,1,0,'[]',?)").run(Date.now());
  sqlite.prepare("INSERT INTO exercise_attempts(user_id,lesson_id,passed,hints_used,code,created_at,practice_completed) VALUES(1,'what-is-python',1,0,'',?,1)").run(Date.now());
  expect(await queries.xpForUser(1)).toBe(0);
  expect((await queries.progressSnapshot(1)).quizzes).toEqual({});
  // Ledger XP for the completed lesson puts the learner on the board.
  payLessonXp(sqlite,1,"what-is-python");
  expect((await queries.leaderboard())[0].exercisesPassed).toBe(0);
 });
 it("tells a learner below the stored top 100 how far they are, without counting everyone ahead",async()=>{
  const add=sqlite.prepare("INSERT INTO users(id,email,username,name,password_hash,created_at) VALUES(?,?,?,?, '',0)");
  const complete=sqlite.prepare("INSERT INTO lesson_progress(user_id,lesson_id,module_id,completed,viewed_at,completed_at) VALUES(?,'what-is-python','basics',1,0,0)");
  sqlite.transaction(()=>{for(let id=10;id<1015;id+=1){add.run(id,`u${id}@example.invalid`,`user${id}`,id===1014?"ZZ Last Learner":`Learner ${String(id).padStart(5,"0")}`);complete.run(id);payLessonXp(sqlite,id,"what-is-python",{at:1});}})();
  // 1,006th of 1,006: below BOARD_DEPTH there is no rank number, only the gap to the last stored place.
  expect(await queries.rankForUser(1014)).toBeNull();
  const {boardStanding,BOARD_DEPTH}=await import("@/db/queries/analytics");
  expect(BOARD_DEPTH).toBe(100);
  expect(await boardStanding(1014,"all-time")).toMatchObject({rank:null,toTop:1});
  expect(await queries.rankForUser(10)).not.toBeNull();
  expect(await queries.leaderboard(50)).toHaveLength(50);
  const plan=sqlite.prepare("EXPLAIN QUERY PLAN SELECT user_id FROM user_learning_stats WHERE eligible=1 AND xp>0 ORDER BY xp DESC,lessons_completed DESC,name COLLATE NOCASE,user_id LIMIT 50").all() as Array<{detail:string}>;
  expect(plan.some(row=>row.detail.includes("learning_rank"))).toBe(true);
  expect(plan.some(row=>row.detail.includes("TEMP B-TREE"))).toBe(false);
 });
 it("shows each one-time message once under concurrent claims, five at a time",async()=>{
  for(let index=0;index<7;index+=1) expect(await queries.sendMessage({userId:1,body:`Message ${index}`})).toBe(true);
  const claims=await Promise.all(Array.from({length:10},async()=>await queries.claimMessages(1)));
  const shown=claims.flat().map(message=>message.id);
  expect(new Set(shown).size).toBe(shown.length);
  expect(shown).toHaveLength(7);
  expect(Math.max(...claims.map(claim=>claim.length))).toBeLessThanOrEqual(5);
  expect(await client.rawGet("SELECT pending_messages FROM users WHERE id=1")).toEqual({pending_messages:0});
 });
});
