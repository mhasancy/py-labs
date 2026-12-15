import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { beforeAll, afterAll, describe, expect, it, vi } from "vite-plus/test";
import { applyLocalMigrations } from "../script/migrations";
import { MODULES, MODULE_EXAM_SIZE } from "../src/content";
import { QUIZ_ATTEMPT_SIZE } from "../src/lib/quiz-draw";
import { FULL_LESSONS as LESSONS } from "./helpers/lessons";
import type { QuizQuestion } from "../src/content";
import { correctResponse, selectionFor } from "./helpers/quiz";
vi.mock("server-only",()=>({}));
process.env.PYLABS_DB=join(mkdtempSync(join(tmpdir(),"pylabs-assessment-")),"test.db");
let db:Database.Database;
let assessment:typeof import("../src/lib/assessment");
let certificates:typeof import("../src/lib/certificates");
let closeDb:()=>void;
const first=LESSONS[0];
const COURSE="python-foundations-v1";
beforeAll(async()=>{
 db=new Database(process.env.PYLABS_DB);db.pragma("foreign_keys = ON");applyLocalMigrations(db);
 assessment=await import("../src/lib/assessment");certificates=await import("../src/lib/certificates");closeDb=(await import("../src/db/client")).closeLocalDb;
 for(let id=1;id<=20;id++)db.prepare("INSERT INTO users(id,email,username,name,password_hash,active,created_at) VALUES(?,?,?,?,?,1,?)").run(id,`learner${id}@example.test`,`learner${id}`,`Learner ${id}`,"synthetic-test-hash",Date.now());
});
afterAll(()=>{closeDb();db.close();});
function keys(attemptId:string):QuizQuestion[]{return (db.prepare(`SELECT s.question_json FROM issued_assessment_attempts a,json_each(a.questions_json) q
 JOIN assessment_question_snapshots s ON s.curriculum_revision=a.curriculum_revision AND s.question_id=q.value WHERE a.id=? ORDER BY CAST(q.key AS INTEGER)`).all(attemptId) as {question_json:string}[]).map(row=>JSON.parse(row.question_json) as QuizQuestion);}
function selections(attemptId:string,correctCount=100){return keys(attemptId).map((q,i)=>selectionFor(q,i<correctCount));}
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
  expect(result.score).toBe(2);expect(result.total).toBe(Math.min(first.quiz.length,QUIZ_ATTEMPT_SIZE));expect(result.answers.filter(a=>a.chosen===-1)).toHaveLength(Math.min(first.quiz.length,QUIZ_ATTEMPT_SIZE)-2);
  // X2: 2 XP per correct answer of the best score; wrong answers cost nothing.
  expect(result.xpEarned).toBe(4);
 });
 it("finalizes once under concurrent replay and returns the original committed result",async()=>{
  const issued=await assessment.createQuizAttempt(4,"lesson",first.id);const input={attemptId:issued.attemptId,selections:selections(issued.attemptId)};
  const results=await Promise.all(Array.from({length:8},()=>assessment.finalizeQuizAttempt(4,input)));
  expect(results.every(r=>r.score===Math.min(first.quiz.length,QUIZ_ATTEMPT_SIZE))).toBe(true);
  expect(results.every(r=>r.xpEarned===Math.min(first.quiz.length,QUIZ_ATTEMPT_SIZE)*2+6)).toBe(true);
  expect(db.prepare("SELECT xp FROM user_learning_stats WHERE user_id=4").get()).toEqual({xp:Math.min(first.quiz.length,QUIZ_ATTEMPT_SIZE)*2+6});
  expect(db.prepare("SELECT COUNT(*) AS c FROM quiz_attempts WHERE issued_attempt_id=?").get(issued.attemptId)).toEqual({c:1});
  const replay=await assessment.finalizeQuizAttempt(4,{attemptId:issued.attemptId,selections:[]});expect(replay.score).toBe(Math.min(first.quiz.length,QUIZ_ATTEMPT_SIZE));
  expect(db.prepare("SELECT finalized_at FROM issued_assessment_attempts WHERE id=?").get(issued.attemptId)).toMatchObject({finalized_at:expect.any(Number)});
 });
 it("grades every question kind from the stored snapshot, stores each validated answer and reviews a missed one",async()=>{
  const issued=await assessment.createQuizAttempt(19,"lesson","for-loop");
  const kinds=new Set(issued.questions.map(q=>q.kind));
  for(const kind of ["concept","true-false","multi-select","fill-blank","order-lines","match-output"]) expect(kinds.has(kind as never)).toBe(true);
  expect(JSON.stringify(issued.questions)).not.toMatch(/"answer"|"explain"|"pairs"/);
  const stored=keys(issued.attemptId);
  const truth=stored.find(q=>q.kind==="true-false")!;
  await expect(assessment.finalizeQuizAttempt(19,{attemptId:issued.attemptId,selections:[{questionId:truth.id,chosenOptionId:`${truth.id}:0`}]})).rejects.toThrow("match");
  const correctIds=new Set(stored.filter((_,i)=>i%2===0).map(q=>q.id));
  const result=await assessment.finalizeQuizAttempt(19,{attemptId:issued.attemptId,selections:stored.map(q=>selectionFor(q,correctIds.has(q.id)))});
  expect(result.score).toBe(correctIds.size);
  for(const answer of result.answers){
   const question=stored.find(q=>q.id===answer.questionId)!;
   expect(answer.correct).toBe(correctIds.has(question.id));
   const responseKind=["multi-select","fill-blank","order-lines","match-output"].includes(question.kind);
   expect(answer.response!==undefined).toBe(responseKind);
  }
  const row=db.prepare("SELECT answers FROM quiz_attempts WHERE issued_attempt_id=?").get(issued.attemptId) as {answers:string};
  expect(JSON.parse(row.answers)).toEqual(result.answers);
  // The trigger queued the missed questions; a missed non-choice card is reviewed with its own answer shape.
  const missed=stored.find(q=>!correctIds.has(q.id)&&!["concept","predict-output","syntax","spot-the-bug","true-false"].includes(q.kind))!;
  const card=(await assessment.dueAssessmentReviews(19)).find(item=>item.questionId===missed.id)!;
  expect(card.question).not.toHaveProperty("answer");
  const reviewed=await assessment.finalizeReview(19,{id:card.id,questionId:card.questionId,revision:card.revision,curriculumRevision:card.curriculumRevision,...correctResponse(missed)});
  expect(reviewed).toMatchObject({correct:true,question:{id:missed.id,explain:missed.explain}});
 });
 it("bounds issuance even when many tabs issue simultaneously",async()=>{
  const results=await Promise.allSettled(Array.from({length:35},()=>assessment.createQuizAttempt(5,"lesson",first.id)));
  expect(results.filter(r=>r.status==="fulfilled")).toHaveLength(30);
 });
});
describe("X2 assessment XP through the ledger",()=>{
 const T=Math.min(first.quiz.length,QUIZ_ATTEMPT_SIZE);
 const xpOf=(userId:number)=>(db.prepare("SELECT xp FROM user_learning_stats WHERE user_id=?").get(userId) as {xp:number}).xp;
 async function finish(userId:number,correctCount:number,targetId=first.id,scope:"lesson"|"module"="lesson"){
  const issued=await assessment.createQuizAttempt(userId,scope,targetId);
  return await assessment.finalizeQuizAttempt(userId,{attemptId:issued.attemptId,selections:selections(issued.attemptId,correctCount)});
 }
 it("pays 2 per correct answer of the best score and the +6 perfect bonus once",async()=>{
  const perfectFirst=await finish(13,T);
  const repeated=await finish(13,2);
  const lower=await finish(13,1);
  const improved=await finish(13,4);
  const perfectAgain=await finish(13,T);
  expect([perfectFirst,repeated,lower,improved,perfectAgain].map(r=>r.xpEarned)).toEqual([T*2+6,0,0,0,0]);
  expect(xpOf(13)).toBe(T*2+6);
 });
 it("a retake pays only the improvement over the previous best, and never takes XP back",async()=>{
  const initial=await finish(18,2);
  const worse=await finish(18,1);
  const improved=await finish(18,T-2);
  expect([initial.xpEarned,worse.xpEarned,improved.xpEarned]).toEqual([4,0,2*(T-2)-4]);
  expect(xpOf(18)).toBe(2*(T-2));
  const perfect=await finish(18,T);
  expect(perfect.xpEarned).toBe(4+6);
  expect(xpOf(18)).toBe(2*T+6);
 });
 it("keeps the attempt's receipt in the ledger and returns it on replay",async()=>{
  const initial=await finish(14,8);
  expect(initial.xpEarned).toBe(16);
  await finish(14,T);
  const replay=await assessment.finalizeQuizAttempt(14,{attemptId:initial.attemptId,selections:[]});
  expect(replay).toEqual(initial);
  expect(db.prepare("SELECT xp_earned,xp_in_ledger FROM quiz_attempts WHERE issued_attempt_id=?").get(initial.attemptId)).toEqual({xp_earned:null,xp_in_ledger:1});
  expect(db.prepare("SELECT source,amount,target_id,course_id IS NOT NULL AS hasCourse FROM xp_ledger WHERE idempotency_key=?").get(`attempt:14:${initial.attemptId}`))
   .toEqual({source:"quiz",amount:16,target_id:first.id,hasCourse:1});
  expect(()=>db.prepare("UPDATE quiz_attempts SET xp_earned=99 WHERE issued_attempt_id=?").run(initial.attemptId)).toThrow("immutable");
  expect(xpOf(14)).toBe(2*T+6);
 });
 it("serializes concurrent attempts for the same target without double-counting awards",async()=>{
  const issued=await Promise.all(Array.from({length:8},()=>assessment.createQuizAttempt(15,"lesson",first.id)));
  const results=await Promise.all(issued.map(a=>assessment.finalizeQuizAttempt(15,{attemptId:a.attemptId,selections:selections(a.attemptId)})));
  expect(results.filter(r=>r.xpEarned===T*2+6)).toHaveLength(1);
  expect(results.filter(r=>r.xpEarned===0)).toHaveLength(7);
  expect(xpOf(15)).toBe(T*2+6);
 });
 it("keeps awards scoped to their target",async()=>{
  const targets=[first,LESSONS[1]];
  for(const lesson of targets){
   const strong=Math.min(8,Math.min(lesson.quiz.length,QUIZ_ATTEMPT_SIZE));
   const partial=await finish(16,strong,lesson.id);
   const perfect=await finish(16,Math.min(lesson.quiz.length,QUIZ_ATTEMPT_SIZE),lesson.id);
   expect(partial.xpEarned).toBe(2*strong);
   expect(perfect.xpEarned).toBe(2*(Math.min(lesson.quiz.length,QUIZ_ATTEMPT_SIZE)-strong)+6);
  }
  expect(xpOf(16)).toBe(targets.reduce((sum,l)=>sum+2*Math.min(l.quiz.length,QUIZ_ATTEMPT_SIZE)+6,0));
 });
 it("a module exam pays 40 for a pass and +20 for a perfect score, each once, and nothing below 80%",async()=>{
  const moduleId=MODULES[0].id;
  const probe=await assessment.createQuizAttempt(11,"module",moduleId);
  const total=probe.questions.length;
  expect(total).toBeLessThanOrEqual(MODULE_EXAM_SIZE);
  const bar=Math.ceil(total*0.8);
  expect((await assessment.finalizeQuizAttempt(11,{attemptId:probe.attemptId,selections:selections(probe.attemptId,bar-1)})).xpEarned).toBe(0);
  expect((await finish(11,bar,moduleId,"module")).xpEarned).toBe(40);
  expect((await finish(11,bar,moduleId,"module")).xpEarned).toBe(0);
  expect((await finish(11,total,moduleId,"module")).xpEarned).toBe(20);
  expect((await finish(11,total,moduleId,"module")).xpEarned).toBe(0);
  expect(xpOf(11)).toBe(60);
  expect(db.prepare("SELECT source,SUM(amount) AS total FROM xp_ledger WHERE user_id=11 GROUP BY source ORDER BY source").all())
   .toEqual([{source:"module_exam",total:40},{source:"module_exam_perfect",total:20}]);
 });
 it("an expired attempt pays nothing and records nothing",async()=>{
  const issued=await assessment.createQuizAttempt(20,"lesson",first.id);
  // expires_at must stay after created_at (CHECK), so backdate both.
  db.prepare("UPDATE issued_assessment_attempts SET created_at=?,expires_at=? WHERE id=?").run(Date.now()-60_000,Date.now()-1,issued.attemptId);
  await expect(assessment.finalizeQuizAttempt(20,{attemptId:issued.attemptId,selections:selections(issued.attemptId)})).rejects.toThrow("expired");
  expect(xpOf(20)).toBe(0);
  expect(db.prepare("SELECT COUNT(*) AS n FROM xp_ledger WHERE user_id=20").get()).toEqual({n:0});
 });
 it("returns unknown for an older hardened writer's unrecorded award without inventing or granting XP",async()=>{
  const issued=await assessment.createQuizAttempt(17,"lesson",first.id);
  const scored=assessment.scoreSelections(keys(issued.attemptId),selections(issued.attemptId,2));
  db.prepare(`INSERT INTO quiz_attempts(user_id,scope,target_id,score,total,seconds,answers,created_at,verified,issued_attempt_id)
   VALUES(17,'lesson',?,?,?,0,?,?,1,?)`).run(first.id,scored.score,scored.total,JSON.stringify(scored.answers),Date.now(),issued.attemptId);
  const before=db.prepare("SELECT xp FROM user_learning_stats WHERE user_id=17").get();
  const result=await assessment.finalizeQuizAttempt(17,{attemptId:issued.attemptId,selections:[]});
  expect(result.score).toBe(2);expect(result.xpEarned).toBeNull();
  expect(db.prepare("SELECT xp FROM user_learning_stats WHERE user_id=17").get()).toEqual(before);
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
  const issued=await assessment.createQuizAttempt(18,"lesson",first.id);
  const before=db.prepare("SELECT xp FROM user_learning_stats WHERE user_id=18").get();
  await expect(assessment.finalizeQuizAttempt(18,{attemptId:issued.attemptId,selections:selections(issued.attemptId),xpEarned:99999})).rejects.toThrow("Invalid assessment");
  expect(db.prepare("SELECT xp FROM user_learning_stats WHERE user_id=18").get()).toEqual(before);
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
  const cards=await assessment.dueAssessmentReviews(7);expect(cards).toHaveLength(Math.min(first.quiz.length,QUIZ_ATTEMPT_SIZE));
  const card=cards[0],q=first.quiz.find(q=>q.id===card.questionId)!;
  const input={id:card.id,questionId:card.questionId,...correctResponse(q),revision:card.revision,curriculumRevision:card.curriculumRevision};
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
  expect(await certificates.issueCertificate(8,COURSE)).toBeUndefined();
  const issued=await assessment.createQuizAttempt(9,"final",COURSE);await assessment.finalizeQuizAttempt(9,{attemptId:issued.attemptId,selections:selections(issued.attemptId)});
  expect(await certificates.issueCertificate(9,COURSE)).toBeUndefined();
 });
 it("enforces 80%, commits a single issuance and exposes only minimal verified fields",async()=>{
  completeLessons(10);const low=await assessment.createQuizAttempt(10,"final",COURSE);await assessment.finalizeQuizAttempt(10,{attemptId:low.attemptId,selections:selections(low.attemptId,21)});expect(await certificates.issueCertificate(10,COURSE)).toBeUndefined();
  const high=await assessment.createQuizAttempt(10,"final",COURSE);await assessment.finalizeQuizAttempt(10,{attemptId:high.attemptId,selections:selections(high.attemptId,24)});
  const records=await Promise.all(Array.from({length:5},()=>certificates.issueCertificate(10,COURSE)));const record=records[0]!;
  expect(new Set(records.map(r=>r?.id)).size).toBe(1);expect(record.verification_hash).toMatch(/^[a-f0-9]{64}$/);
  const verification=await certificates.verifyCertificate(record.id);expect(verification).toEqual({valid:true,courseName:"Python Foundations",recipientName:"Learner 10",issuedAt:record.issued_at,revoked:false});
  db.prepare("UPDATE certificate_issuance SET revoked=1 WHERE id=?").run(record.id);expect(await certificates.verifyCertificate(record.id)).toMatchObject({valid:false,revoked:true});
  db.prepare("UPDATE certificate_issuance SET recipient_name='Forged' WHERE id=?").run(record.id);expect(await certificates.verifyCertificate(record.id)).toEqual({valid:false});
 });
});
