import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { beforeAll, afterAll, describe, expect, it, vi } from "vite-plus/test";
import { applyLocalMigrations } from "../script/migrations";
import { MODULES, MODULE_EXAM_SIZE, isChoiceQuestion } from "../src/content";
import { FULL_LESSONS as LESSONS } from "./helpers/lessons";
import { optionId } from "../src/lib/assessment-contract";
import type { QuizQuestion } from "../src/content";
import { selectionsFor } from "./helpers/quiz-selection";
vi.mock("server-only",()=>({}));
process.env.PYLABS_DB=join(mkdtempSync(join(tmpdir(),"pylabs-assessment-")),"test.db");
let db:Database.Database;
let assessment:typeof import("../src/lib/assessment");
let certificates:typeof import("../src/lib/certificates");
let closeDb:()=>void;
const first=LESSONS[0];
const LEGACY="python-from-scratch-v1";
beforeAll(async()=>{
 db=new Database(process.env.PYLABS_DB);db.pragma("foreign_keys = ON");applyLocalMigrations(db);
 assessment=await import("../src/lib/assessment");certificates=await import("../src/lib/certificates");closeDb=(await import("../src/db/client")).closeLocalDb;
 for(let id=1;id<=20;id++)db.prepare("INSERT INTO users(id,email,username,name,password_hash,active,created_at) VALUES(?,?,?,?,?,1,?)").run(id,`learner${id}@example.test`,`learner${id}`,`Learner ${id}`,"synthetic-test-hash",Date.now());
});
afterAll(()=>{closeDb();db.close();});
function keys(attemptId:string):QuizQuestion[]{return (db.prepare(`SELECT s.question_json FROM issued_assessment_attempts a,json_each(a.questions_json) q
 JOIN assessment_question_snapshots s ON s.curriculum_revision=a.curriculum_revision AND s.question_id=q.value WHERE a.id=? ORDER BY CAST(q.key AS INTEGER)`).all(attemptId) as {question_json:string}[]).map(row=>JSON.parse(row.question_json) as QuizQuestion);}
function selections(attemptId:string,correctCount=100){return selectionsFor(keys(attemptId),correctCount);}
function completeLessons(userId:number){for(const lesson of LESSONS)db.prepare("INSERT INTO lesson_progress(user_id,lesson_id,module_id,viewed_at,completed,completed_at) VALUES(?,?,?, ?,1,?)").run(userId,lesson.id,"test",Date.now(),Date.now());}

describe("server-issued assessment integrity",()=>{
 it("rejects the old score/correct payload and unknown curricula",async()=>{
  await expect(assessment.finalizeQuizAttempt(1,{scope:"final",targetId:"all",score:99999,total:1})).rejects.toThrow("Invalid assessment");
  await expect(assessment.createQuizAttempt(1,"lesson","invented-target")).rejects.toThrow("Unknown assessment");
 });
 it("issues no answer keys or explanations to the client",async()=>{
  const issued=await assessment.createQuizAttempt(1,"lesson",first.id);
  expect(issued.questions[0]).not.toHaveProperty("answer");expect(issued.questions[0]).not.toHaveProperty("explain");
 });
 it("validates ownership, expiry, duplicates, unknown questions and option membership",async()=>{
  const issued=await assessment.createQuizAttempt(2,"lesson",first.id);const good=selections(issued.attemptId);
  await expect(assessment.finalizeQuizAttempt(3,{attemptId:issued.attemptId,selections:good})).rejects.toThrow("not found");
  await expect(assessment.finalizeQuizAttempt(2,{attemptId:issued.attemptId,selections:[good[0],good[0]]})).rejects.toThrow("match");
  await expect(assessment.finalizeQuizAttempt(2,{attemptId:issued.attemptId,selections:[{questionId:"unknown",chosenOptionId:"unknown:0"}]})).rejects.toThrow("match");
  await expect(assessment.finalizeQuizAttempt(2,{attemptId:issued.attemptId,selections:[{questionId:good[0].questionId,chosenOptionId:"forged"}]})).rejects.toThrow("Invalid answer");
  db.prepare("UPDATE issued_assessment_attempts SET created_at=?,expires_at=? WHERE id=?").run(Date.now()-20_000,Date.now()-1,issued.attemptId);
  await expect(assessment.finalizeQuizAttempt(2,{attemptId:issued.attemptId,selections:good})).rejects.toThrow("expired");
 });
 it("computes scores from stored keys and treats unanswered questions as wrong",async()=>{
  const issued=await assessment.createQuizAttempt(3,"lesson",first.id);
  const result=await assessment.finalizeQuizAttempt(3,{attemptId:issued.attemptId,selections:selections(issued.attemptId).slice(0,2)});
  expect(result.score).toBe(2);expect(result.total).toBe(first.quiz.length);expect(result.answers.filter(a=>a.chosen===-1)).toHaveLength(first.quiz.length-2);
  // Lesson quizzes pay 2 XP per correct answer above the previous best: 2 correct pay 4.
  expect(result.xpEarned).toBe(4);
 });
 it("finalizes once under concurrent replay and returns the original committed result",async()=>{
  const issued=await assessment.createQuizAttempt(4,"lesson",first.id);const input={attemptId:issued.attemptId,selections:selections(issued.attemptId)};
  const results=await Promise.all(Array.from({length:8},()=>assessment.finalizeQuizAttempt(4,input)));
  expect(results.every(r=>r.score===first.quiz.length)).toBe(true);
  expect(results.every(r=>r.xpEarned===first.quiz.length*2+6)).toBe(true);
  expect(db.prepare("SELECT COUNT(*) AS c FROM quiz_attempts WHERE issued_attempt_id=?").get(issued.attemptId)).toEqual({c:1});
  const replay=await assessment.finalizeQuizAttempt(4,{attemptId:issued.attemptId,selections:[]});expect(replay.score).toBe(first.quiz.length);
  expect(db.prepare("SELECT finalized_at FROM issued_assessment_attempts WHERE id=?").get(issued.attemptId)).toMatchObject({finalized_at:expect.any(Number)});
 });
 it("bounds issuance even when many tabs issue simultaneously",async()=>{
  const results=await Promise.allSettled(Array.from({length:35},()=>assessment.createQuizAttempt(5,"lesson",first.id)));
  expect(results.filter(r=>r.status==="fulfilled")).toHaveLength(30);
 });
});
describe("immutable per-attempt XP awards",()=>{
 async function finish(userId:number,correctCount:number,targetId=first.id){
  const issued=await assessment.createQuizAttempt(userId,"lesson",targetId);
  return await assessment.finalizeQuizAttempt(userId,{attemptId:issued.attemptId,selections:selections(issued.attemptId,correctCount)});
 }
 it("pays 2 XP per correct on the first attempt plus 6 for a first perfect, and nothing for repeats",async()=>{
  const n=first.quiz.length;
  const perfectFirst=await finish(13,n);
  const repeated=await finish(13,2);
  const lower=await finish(13,1);
  const improved=await finish(13,4);
  const perfectAgain=await finish(13,n);
  expect([perfectFirst,repeated,lower,improved,perfectAgain].map(r=>r.xpEarned)).toEqual([n*2+6,0,0,0,0]);
  expect(db.prepare("SELECT xp FROM user_learning_stats WHERE user_id=13").get()).toEqual({xp:n*2+6});
 });
 it("pays only the improvement on a better score and the perfect bonus once",async()=>{
  const n=first.quiz.length;
  const initial=await finish(18,2);
  const improved=await finish(18,n-2);
  const worse=await finish(18,3);
  const perfect=await finish(18,n);
  expect([initial,improved,worse,perfect].map(r=>r.xpEarned)).toEqual([4,2*(n-4),0,4+6]);
  expect(db.prepare("SELECT xp FROM user_learning_stats WHERE user_id=18").get()).toEqual({xp:n*2+6});
 });
 it("keeps the original award across later improvements and submission replay",async()=>{
  const initial=await finish(14,8);
  await finish(14,first.quiz.length);
  const replay=await assessment.finalizeQuizAttempt(14,{attemptId:initial.attemptId,selections:[]});
  expect(replay).toEqual(initial);
  expect(initial.xpEarned).toBe(16);
  expect(db.prepare("SELECT SUM(amount) AS xp FROM xp_ledger WHERE attempt_id=?").get(initial.attemptId)).toEqual({xp:16});
  expect(()=>db.prepare("UPDATE quiz_attempts SET xp_earned=99 WHERE issued_attempt_id=?").run(initial.attemptId)).toThrow();
 });
 it("serializes concurrent attempts for the same target without double-counting awards",async()=>{
  const n=first.quiz.length;
  const issued=await Promise.all(Array.from({length:8},()=>assessment.createQuizAttempt(15,"lesson",first.id)));
  const results=await Promise.all(issued.map(a=>assessment.finalizeQuizAttempt(15,{attemptId:a.attemptId,selections:selections(a.attemptId)})));
  expect(results.filter(r=>r.xpEarned===n*2+6)).toHaveLength(1);
  expect(results.filter(r=>r.xpEarned===0)).toHaveLength(7);
  expect(db.prepare("SELECT xp FROM user_learning_stats WHERE user_id=15").get()).toEqual({xp:n*2+6});
 });
 it("keeps awards scoped to their target",async()=>{
  const targets=[first,LESSONS[1]];
  for(const lesson of targets){
   const n=lesson.quiz.length;
   const strong=Math.min(8,n-1);
   const partial=await finish(16,strong,lesson.id);
   const perfect=await finish(16,n,lesson.id);
   expect(partial.xpEarned).toBe(2*strong);
   expect(perfect.xpEarned).toBe(2*(n-strong)+6);
  }
  expect(db.prepare("SELECT xp FROM user_learning_stats WHERE user_id=16").get()).toEqual({xp:targets.reduce((sum,l)=>sum+l.quiz.length*2+6,0)});
 });
 it("reports 0 XP and grants none for an older writer's attempt that has no ledger rows",async()=>{
  const issued=await assessment.createQuizAttempt(17,"lesson",first.id);
  const scored=assessment.scoreSelections(keys(issued.attemptId),selections(issued.attemptId,2));
  db.prepare(`INSERT INTO quiz_attempts(user_id,scope,target_id,score,total,seconds,answers,created_at,verified,issued_attempt_id)
   VALUES(17,'lesson',?,?,?,0,?,?,1,?)`).run(first.id,scored.score,scored.total,JSON.stringify(scored.answers),Date.now(),issued.attemptId);
  const before=db.prepare("SELECT xp FROM user_learning_stats WHERE user_id=17").get();
  const result=await assessment.finalizeQuizAttempt(17,{attemptId:issued.attemptId,selections:[]});
  expect(result.score).toBe(2);expect(result.xpEarned).toBe(0);
  expect(db.prepare("SELECT xp FROM user_learning_stats WHERE user_id=17").get()).toEqual(before);
 });
 it("pays a module exam 40 for the first pass and 20 for the first perfect, once each",async()=>{
  const sit=async(correct:number)=>{const issued=await assessment.createQuizAttempt(20,"module",MODULES[0].id);return await assessment.finalizeQuizAttempt(20,{attemptId:issued.attemptId,selections:selections(issued.attemptId,correct)});};
  const failed=await sit(0);
  const passedOnly=await sit(Math.ceil(MODULE_EXAM_SIZE*0.8));
  const perfect=await sit(MODULE_EXAM_SIZE);
  const again=await sit(MODULE_EXAM_SIZE);
  expect([failed,passedOnly,perfect,again].map(r=>r.xpEarned)).toEqual([0,40,20,0]);
  expect(db.prepare("SELECT source,SUM(amount) AS xp FROM xp_ledger WHERE user_id=20 GROUP BY source ORDER BY source").all()).toEqual([{source:"exam_pass",xp:40},{source:"exam_perfect",xp:20}]);
 });
 it("expands a pre-0017 database without reconstructing historical awards or changing authoritative XP",()=>{
  const older=new Database(":memory:");older.pragma("foreign_keys=ON");
  try{
   for(const name of readdirSync("migrations").filter(n=>/^\d+_.+\.sql$/.test(n)&&n<"0017_").sort())older.exec(readFileSync(join("migrations",name),"utf8"));
   older.prepare("INSERT INTO users(id,email,username,name,password_hash,created_at) VALUES(1,'old@example.invalid','old','Old Learner','',0)").run();
   older.prepare("INSERT INTO issued_assessment_attempts(id,user_id,scope,target_id,curriculum_revision,questions_json,created_at,expires_at) VALUES('old-attempt',1,'final','all','old','[\"old-q\"]',0,99999)").run();
   older.prepare("INSERT INTO quiz_attempts(user_id,scope,target_id,score,total,answers,created_at,verified,issued_attempt_id) VALUES(1,'final','all',1,1,'[]',1,1,'old-attempt')").run();
   expect(older.prepare("SELECT xp FROM user_learning_stats WHERE user_id=1").get()).toEqual({xp:20});
   older.exec(readFileSync("migrations/0017_quiz_xp_awards.sql","utf8"));
   expect(older.prepare("SELECT xp_earned FROM quiz_attempts").get()).toEqual({xp_earned:null});
   expect(older.prepare("SELECT xp FROM user_learning_stats WHERE user_id=1").get()).toEqual({xp:20});
   expect(()=>older.prepare("UPDATE quiz_attempts SET xp_earned=20").run()).toThrow("immutable");
   expect(older.pragma("foreign_key_check")).toEqual([]);
  }finally{older.close();}
 });
 it("rejects client-supplied XP alongside a valid server-issued submission",async()=>{
  const issued=await assessment.createQuizAttempt(19,"lesson",first.id);
  await expect(assessment.finalizeQuizAttempt(19,{attemptId:issued.attemptId,selections:selections(issued.attemptId),xpEarned:99999})).rejects.toThrow("Invalid assessment");
  expect(db.prepare("SELECT xp FROM user_learning_stats WHERE user_id=19").get()).toEqual({xp:0});
 });
});
describe("practice and review integrity",()=>{
 it("rejects client mastery flags; matching reported output is practice only",async()=>{
  const lesson=LESSONS.find(l=>l.exercise?.expectedOutput!==undefined)!;
  await expect(assessment.recordPractice(6,{lessonId:lesson.id,code:"print(1)",passed:true})).rejects.toThrow("Invalid practice");
  await assessment.recordPractice(6,{lessonId:lesson.id,code:"print(1)",reportedOutput:lesson.exercise!.expectedOutput});
  expect(db.prepare("SELECT passed,practice_only,practice_completed FROM exercise_attempts WHERE user_id=6").get()).toEqual({passed:0,practice_only:1,practice_completed:1});
 });
 it("queues stable missed IDs atomically and rejects review replays and revision tampering",async()=>{
  const issued=await assessment.createQuizAttempt(7,"lesson",first.id);
  await assessment.finalizeQuizAttempt(7,{attemptId:issued.attemptId,selections:[]});
  const cards=await assessment.dueAssessmentReviews(7);expect(cards).toHaveLength(first.quiz.filter(isChoiceQuestion).length);
  const card=cards[0],q=first.quiz.find(q=>q.id===card.questionId)! as {id:string;answer:number};
  const input={id:card.id,questionId:card.questionId,chosenOptionId:optionId(q.id,q.answer),revision:card.revision,curriculumRevision:card.curriculumRevision};
  await expect(assessment.finalizeReview(8,input)).rejects.toThrow("no longer due");
  await expect(assessment.finalizeReview(7,{...input,revision:999})).rejects.toThrow("no longer due");
  const results=await Promise.allSettled([assessment.finalizeReview(7,input),assessment.finalizeReview(7,input)]);
  expect(results.filter(r=>r.status==="fulfilled")).toHaveLength(1);
  await expect(assessment.finalizeReview(7,input)).rejects.toThrow("no longer due");
  expect(db.prepare("SELECT reviews,revision FROM review_items WHERE id=?").get(card.id)).toEqual({reviews:1,revision:1});
 });

 it("queues missed module-exam questions into the same spaced-review queue",async()=>{
  const issued=await assessment.createQuizAttempt(12,"module",MODULES[0].id);
  await assessment.finalizeQuizAttempt(12,{attemptId:issued.attemptId,selections:[]});
  const cards=await assessment.dueAssessmentReviews(12);
  expect(cards.length).toBeGreaterThan(0);
  expect(cards.length).toBeLessThanOrEqual(MODULE_EXAM_SIZE);
  // Each card must resolve back to a real lesson question for the review UI.
  for(const card of cards){
   expect(LESSONS.flatMap(lesson=>lesson.quiz).find(question=>question.id===card.questionId)).toBeTruthy();
  }
 });
});
describe("certificate issuance",()=>{
 it("rejects legacy forged marks and incomplete lessons",async()=>{
  db.prepare("INSERT INTO quiz_attempts(user_id,scope,target_id,score,total,seconds,created_at) VALUES(8,'final','all',999,1,0,?)").run(Date.now());completeLessons(8);
  expect(await certificates.issueCertificate(8,LEGACY)).toBeUndefined();
  const issued=await assessment.createQuizAttempt(9,"final","all");await assessment.finalizeQuizAttempt(9,{attemptId:issued.attemptId,selections:selections(issued.attemptId)});
  expect(await certificates.issueCertificate(9,LEGACY)).toBeUndefined();
 });
 it("enforces 80%, commits a single issuance and exposes only minimal verified fields",async()=>{
  completeLessons(10);const low=await assessment.createQuizAttempt(10,"final","all");await assessment.finalizeQuizAttempt(10,{attemptId:low.attemptId,selections:selections(low.attemptId,21)});expect(await certificates.issueCertificate(10,LEGACY)).toBeUndefined();
  const high=await assessment.createQuizAttempt(10,"final","all");await assessment.finalizeQuizAttempt(10,{attemptId:high.attemptId,selections:selections(high.attemptId,24)});
  const records=await Promise.all(Array.from({length:5},()=>certificates.issueCertificate(10,LEGACY)));const record=records[0]!;
  expect(new Set(records.map(r=>r?.id)).size).toBe(1);expect(record.verification_hash).toMatch(/^[a-f0-9]{64}$/);
  const verification=await certificates.verifyCertificate(record.id);expect(verification).toEqual({valid:true,courseName:"PyLabs | Python from scratch",recipientName:"Learner 10",issuedAt:record.issued_at,revoked:false});
  db.prepare("UPDATE certificate_issuance SET revoked=1 WHERE id=?").run(record.id);expect(await certificates.verifyCertificate(record.id)).toMatchObject({valid:false,revoked:true});
  db.prepare("UPDATE certificate_issuance SET recipient_name='Forged' WHERE id=?").run(record.id);expect(await certificates.verifyCertificate(record.id)).toEqual({valid:false});
 });
});
