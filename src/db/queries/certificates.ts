import "server-only";
import { rawGet, rawRun } from "@/db/client";
import { aliasesOf, courseModules, getCourse } from "@/content";
import { FINAL_PASS_RATIO } from "@/lib/assessment-contract";
import { sha256 } from "@/lib/assessment";
import { finalTargetId, placementTargetId } from "@/lib/courses";
export type CertificateRecord = {id:string;user_id:number;course_id:string;qualifying_attempt_id:number;issued_at:number;recipient_name:string;verification_hash:string;revoked:number};
function canonical(record:Omit<CertificateRecord,"verification_hash"|"revoked">):string {
  return JSON.stringify([1,record.id,record.user_id,record.course_id,record.qualifying_attempt_id,record.issued_at,record.recipient_name]);
}
export async function certificateForUser(userId:number,courseId:string):Promise<CertificateRecord|undefined> {
  return rawGet<CertificateRecord>("SELECT * FROM certificate_issuance WHERE user_id=? AND course_id=?",userId,courseId);
}
/** Idempotent issuance. SQL rechecks all prerequisites at commit, including account status. */
export async function issueCertificate(userId:number,courseId:string):Promise<CertificateRecord|undefined> {
  const course=getCourse(courseId);
  const lessonIds=courseModules(courseId).flatMap(courseModule=>courseModule.lessons.map(lesson=>lesson.id));
  // Each required lesson as the ids whose completion counts for it: itself and any lesson merged into it.
  const required=lessonIds.map(id=>[id,...aliasesOf(id)]);
  // An unreleased or empty course never issues, so a certificate always covers real lessons.
  if(!course?.released||lessonIds.length===0) return undefined;
  const existing=await certificateForUser(userId,courseId);
  if(existing) return existing;
  const target=finalTargetId(course);
  const candidate=await rawGet<{id:number;name:string}>(`SELECT q.id,u.name FROM quiz_attempts q JOIN users u ON u.id=q.user_id
    WHERE q.user_id=? AND q.verified=1 AND q.scope='final' AND q.target_id=? AND q.total>0 AND q.score*1.0/q.total>=? AND u.active=1
    ORDER BY q.created_at DESC LIMIT 1`,userId,target,FINAL_PASS_RATIO);
  if(!candidate) return undefined;
  const record={id:crypto.randomUUID(),user_id:userId,course_id:courseId,qualifying_attempt_id:candidate.id,issued_at:Date.now(),recipient_name:candidate.name};
  const hash=await sha256(canonical(record));
  await rawRun(`INSERT INTO certificate_issuance(id,user_id,course_id,qualifying_attempt_id,issued_at,recipient_name,verification_hash)
    SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM users WHERE id=? AND active=1 AND name=?)
      AND EXISTS(SELECT 1 FROM quiz_attempts WHERE id=? AND user_id=? AND verified=1 AND scope='final' AND target_id=? AND total>0 AND score*1.0/total>=?)
      AND NOT EXISTS(SELECT 1 FROM json_each(?) expected WHERE NOT EXISTS(
        SELECT 1 FROM lesson_progress lp WHERE lp.user_id=? AND lp.completed=1 AND lp.lesson_id IN (SELECT value FROM json_each(expected.value))))
    ON CONFLICT(user_id,course_id) DO NOTHING`,record.id,userId,courseId,candidate.id,record.issued_at,record.recipient_name,hash,
    userId,candidate.name,candidate.id,userId,target,FINAL_PASS_RATIO,JSON.stringify(required),userId);
  return certificateForUser(userId,courseId);
}
/**
 * Primary-only course unlock decision. A course with a prerequisite opens when
 * the learner holds an unrevoked certificate for that prerequisite, or has a
 * verified passing placement exam for the prerequisite.
 */
export async function courseUnlocked(userId:number,courseId:string):Promise<boolean> {
  const course=getCourse(courseId);
  if(!course?.released) return false;
  if(course.prerequisite===null) return true;
  const prerequisite=getCourse(course.prerequisite)!;
  const row=await rawGet<{ok:number}>(`SELECT 1 AS ok WHERE EXISTS(SELECT 1 FROM certificate_issuance WHERE user_id=? AND revoked=0 AND course_id=?)
    OR EXISTS(SELECT 1 FROM quiz_attempts WHERE user_id=? AND verified=1 AND scope='final' AND target_id=? AND total>0 AND score*1.0/total>=?)`,
    userId,prerequisite.id,userId,placementTargetId(prerequisite),FINAL_PASS_RATIO);
  return row?.ok===1;
}
export type CertificateVerification = {valid:false} | {valid:boolean;courseName:string;recipientName:string;issuedAt:number;revoked:boolean};
/** Verification accepts every known course id, released or not. */
export async function verifyCertificate(id:string):Promise<CertificateVerification> {
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return {valid:false};
  const record=await rawGet<CertificateRecord>("SELECT * FROM certificate_issuance WHERE id=?",id);
  if(!record) return {valid:false};
  const course=getCourse(record.course_id);
  if(await sha256(canonical(record))!==record.verification_hash || !course) return {valid:false};
  return {valid:record.revoked===0,courseName:course.name,recipientName:record.recipient_name,issuedAt:record.issued_at,revoked:record.revoked===1};
}
