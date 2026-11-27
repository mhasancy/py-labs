import "server-only";
import { rawGet, rawRun } from "@/db/client";
import { LESSONS } from "@/content";
import { COURSE_ID, COURSE_NAME, FINAL_PASS_RATIO } from "@/lib/assessment-contract";
import { sha256 } from "@/lib/assessment";
export type CertificateRecord = {id:string;user_id:number;course_id:string;qualifying_attempt_id:number;issued_at:number;recipient_name:string;verification_hash:string;revoked:number};
function canonical(record:Omit<CertificateRecord,"verification_hash"|"revoked">):string {
  return JSON.stringify([1,record.id,record.user_id,record.course_id,record.qualifying_attempt_id,record.issued_at,record.recipient_name]);
}
export async function certificateForUser(userId:number):Promise<CertificateRecord|undefined> {
  return rawGet<CertificateRecord>("SELECT * FROM certificate_issuance WHERE user_id=? AND course_id=?",userId,COURSE_ID);
}
/** Idempotent issuance. SQL rechecks all prerequisites at commit, including account status. */
export async function issueCertificate(userId:number):Promise<CertificateRecord|undefined> {
  const existing=await certificateForUser(userId);
  if(existing) return existing;
  const candidate=await rawGet<{id:number;name:string}>(`SELECT q.id,u.name FROM quiz_attempts q JOIN users u ON u.id=q.user_id
    WHERE q.user_id=? AND q.verified=1 AND q.scope='final' AND q.target_id='all' AND q.total>0 AND q.score*1.0/q.total>=? AND u.active=1
    ORDER BY q.created_at DESC LIMIT 1`,userId,FINAL_PASS_RATIO);
  if(!candidate) return undefined;
  const record={id:crypto.randomUUID(),user_id:userId,course_id:COURSE_ID,qualifying_attempt_id:candidate.id,issued_at:Date.now(),recipient_name:candidate.name};
  const hash=await sha256(canonical(record));
  await rawRun(`INSERT INTO certificate_issuance(id,user_id,course_id,qualifying_attempt_id,issued_at,recipient_name,verification_hash)
    SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM users WHERE id=? AND active=1 AND name=?)
      AND EXISTS(SELECT 1 FROM quiz_attempts WHERE id=? AND user_id=? AND verified=1 AND scope='final' AND target_id='all' AND total>0 AND score*1.0/total>=?)
      AND NOT EXISTS(SELECT 1 FROM json_each(?) expected WHERE NOT EXISTS(
        SELECT 1 FROM lesson_progress lp WHERE lp.user_id=? AND lp.lesson_id=expected.value AND lp.completed=1))
    ON CONFLICT(user_id,course_id) DO NOTHING`,record.id,userId,COURSE_ID,candidate.id,record.issued_at,record.recipient_name,hash,
    userId,candidate.name,candidate.id,userId,FINAL_PASS_RATIO,JSON.stringify(LESSONS.map(l=>l.id)),userId);
  return certificateForUser(userId);
}
export type CertificateVerification = {valid:false} | {valid:boolean;courseName:string;recipientName:string;issuedAt:number;revoked:boolean};
export async function verifyCertificate(id:string):Promise<CertificateVerification> {
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return {valid:false};
  const record=await rawGet<CertificateRecord>("SELECT * FROM certificate_issuance WHERE id=?",id);
  if(!record) return {valid:false};
  if(await sha256(canonical(record))!==record.verification_hash || record.course_id!==COURSE_ID) return {valid:false};
  return {valid:record.revoked===0,courseName:COURSE_NAME,recipientName:record.recipient_name,issuedAt:record.issued_at,revoked:record.revoked===1};
}
