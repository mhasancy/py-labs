import "server-only";
import { rawAll, rawBatch, rawGet, rawRun } from "@/db/client";
import { deleteObject, MAX_GLOBAL_MONTHLY_CLASS_A_OPS, resolveR2 } from "@/lib/storage";

type CleanupRow = {object_key:string;retries:number};

/** Run hourly through the authenticated internal maintenance route. Each delete is idempotent. */
export async function cleanupOrphanedObjects(): Promise<{cleaned:number;failed:number;pending:number}> {
 const now=Date.now(); let cleaned=0,failed=0;
 await rawRun("UPDATE storage_reservations SET status='cleanup' WHERE status='reserved' AND expires_at<=?",now);
 // Sweep one bounded page per invocation. This catches objects predating migration and late PUTs.
 const bucket=await resolveR2();
 if(bucket?.list) {
  const admission=await rawGet<{id:number}>(`INSERT INTO storage_usage_ledger(user_id,operation,object_key,size_bytes,operation_class,created_at)
   SELECT NULL,'reconcile-list','',0,'A',? WHERE COALESCE((SELECT class_a_ops FROM storage_months WHERE month=?),0)<? RETURNING id`,now,new Date(now).toISOString().slice(0,7),MAX_GLOBAL_MONTHLY_CLASS_A_OPS);
  if(admission) {
   try {
    const state=await rawGet<{cursor:string|null}>("SELECT cursor FROM storage_reconciliation_state WHERE id=1");
    const page=await bucket.list({limit:100,cursor:state?.cursor??undefined});
    // Dedicated bucket only; never remove keys outside this app’s generated-key namespace.
    const candidates=page.objects.filter(object=>/^(?:pq-[a-z0-9-]+|[a-z0-9]+-[0-9a-f]{8}-[0-9a-f-]{27})$/i.test(object.key)&&object.uploaded.getTime()<=now-3_600_000);
    if(candidates.length) {
     // One lookup for the whole page (json_each is the outer loop, so each key
     // is two index seeks), not one query per object.
     const known=new Set((await rawAll<{key:string}>(`SELECT q.value AS key FROM json_each(?) q
       WHERE EXISTS(SELECT 1 FROM storage_objects WHERE object_key=q.value) OR EXISTS(SELECT 1 FROM files WHERE storage_key=q.value)`,
       JSON.stringify(candidates.map(object=>object.key)))).map(row=>row.key));
     const unknown=candidates.filter(object=>!known.has(object.key));
     if(unknown.length) await rawBatch(unknown.flatMap(object=>[
      {sql:"INSERT OR IGNORE INTO storage_objects(object_key,user_id,size_bytes,state,created_at) VALUES(?,NULL,?,'deleting',?)",params:[object.key,object.size,now]},
      {sql:"INSERT INTO orphan_cleanup_queue(object_key,next_retry_at,reason) VALUES(?,?,'inventory-reconciliation') ON CONFLICT(object_key) DO UPDATE SET reconciled=0,failed=0,next_retry_at=excluded.next_retry_at",params:[object.key,now]},
     ]));
    }
    await rawRun("UPDATE storage_reconciliation_state SET cursor=? WHERE id=1",page.truncated?page.cursor??null:null);
   } catch { failed++; console.error(JSON.stringify({event:"storage_inventory_reconciliation_failed"})); }
  } else { failed++; console.error(JSON.stringify({event:"storage_reconciliation_operation_budget_exhausted"})); }
 }
 const rows=await rawAll<CleanupRow>(`SELECT q.object_key,q.retries FROM orphan_cleanup_queue q WHERE q.reconciled=0 AND q.next_retry_at<=?
  AND q.lease_until<=? AND NOT EXISTS(SELECT 1 FROM files WHERE storage_key=q.object_key) ORDER BY q.next_retry_at LIMIT 100`,now,now);
 for(const row of rows) {
  const token=crypto.randomUUID();
  const claim=await rawGet<{object_key:string}>(`UPDATE orphan_cleanup_queue SET lease_until=?,lease_token=? WHERE object_key=? AND reconciled=0
   AND lease_until<=? AND NOT EXISTS(SELECT 1 FROM files WHERE storage_key=orphan_cleanup_queue.object_key) RETURNING object_key`,now+300_000,token,row.object_key,now);
  if(!claim) continue;
  try {
   await deleteObject(row.object_key);
   await rawBatch([
    {sql:`DELETE FROM storage_objects WHERE object_key=? AND EXISTS(SELECT 1 FROM orphan_cleanup_queue WHERE object_key=? AND lease_token=?)
      AND NOT EXISTS(SELECT 1 FROM files WHERE storage_key=?)`,params:[row.object_key,row.object_key,token,row.object_key]},
    {sql:"UPDATE orphan_cleanup_queue SET reconciled=1,failed=0,cleaned_at=?,lease_until=0,lease_token=NULL WHERE object_key=? AND lease_token=?",params:[Date.now(),row.object_key,token]},
   ]);
   cleaned++;
  } catch {
   failed++;
   const retries=row.retries+1;
   // Failure is NEVER reconciliation. Dead letters remain visible and retry daily after eight failures.
   await rawRun("UPDATE orphan_cleanup_queue SET retries=?,failed=?,next_retry_at=?,lease_until=0,lease_token=NULL WHERE object_key=? AND lease_token=?",
    retries,retries>=8?1:0,Date.now()+Math.min(86_400_000,60_000*2**Math.min(retries,12)),row.object_key,token);
   console.error(JSON.stringify({event:"storage_cleanup_failed",retry:retries,deadLetter:retries>=8}));
  }
 }
 const pending=await rawGet<{n:number}>("SELECT COUNT(*) AS n FROM orphan_cleanup_queue WHERE reconciled=0");
 return {cleaned,failed,pending:pending?.n??0};
}
