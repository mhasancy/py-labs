import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import Database from "better-sqlite3";
import {afterEach,beforeEach,describe,expect,it,vi} from "vite-plus/test";
import {applyLocalMigrations} from "../script/migrations";

vi.mock("server-only",()=>({}));
vi.mock("@/lib/session",()=>({currentUser:async()=>({id:userId,role:"learner"})}));
vi.mock("@/lib/rate-limit",()=>({enforceRateLimit:async()=>true}));
const state=vi.hoisted(()=>({bucket:undefined as unknown}));
vi.mock("@opennextjs/cloudflare",()=>({getCloudflareContext:()=>({env:{BUCKET:state.bucket}})}));

let dir:string,db:Database.Database,userId:number;
let store:typeof import("@/lib/storage-accounting");
let cleanup:typeof import("@/jobs/orphan-cleanup");
const objects=new Map<string,Uint8Array>();
const put=vi.fn(async(key:string,value:Uint8Array|ReadableStream<Uint8Array>)=>{
 objects.set(key,value instanceof Uint8Array?value:new Uint8Array(await new Response(value).arrayBuffer()));
});
const remove=vi.fn(async(key:string)=>{objects.delete(key);});
const list=vi.fn(async()=>({objects:[...objects.entries()].map(([key,value])=>({key,size:value.length,uploaded:new Date(0)})),truncated:false}));

beforeEach(async()=>{
 dir=mkdtempSync(join(tmpdir(),"pq-storage-security-"));process.env.PYLABS_DB=join(dir,"test.db");
 db=new Database(process.env.PYLABS_DB);db.pragma("foreign_keys = ON");applyLocalMigrations(db);
 userId=Number(db.prepare("INSERT INTO users(email,username,name,password_hash,role,active,created_at) VALUES('owner@example.invalid','owner','Owner','unused','learner',1,?)").run(Date.now()).lastInsertRowid);
 objects.clear();put.mockClear();remove.mockClear();list.mockClear();
 state.bucket={put,delete:remove,list,head:async(key:string)=>objects.has(key)?{size:objects.get(key)!.length}:null,get:async(key:string,options?:{range?:{offset:number;length:number}})=>{const data=objects.get(key);if(!data)return null;const chunk=options?.range?data.slice(options.range.offset,options.range.offset+options.range.length):data;return{body:new Blob([Uint8Array.from(chunk).buffer]).stream(),size:data.length};}};
 store=await import("@/lib/storage-accounting");cleanup=await import("@/jobs/orphan-cleanup");
});
afterEach(async()=>{
 const {closeLocalDb}=await import("@/db/client");closeLocalDb();db.close();rmSync(dir,{recursive:true,force:true});
 Reflect.deleteProperty(process.env,"STORAGE_PAUSED");
});
function write(size=1,extra:Partial<Parameters<typeof store.writeFileWithReservation>[0]>={}) {
 return store.writeFileWithReservation({userId,name:"main.py",mimeType:"text/x-python",kind:"code",size,body:new Uint8Array(size),...extra});
}
function scalar(sql:string):number {return Object.values(db.prepare(sql).get() as Record<string,number>)[0];}

describe("durable storage security boundary",()=>{
 it("admits a 25MiB file and refuses one byte more in the database trigger (migration 0039)",async()=>{
  await write(25*1024*1024);
  expect(()=>db.prepare("INSERT INTO storage_reservations(reservation_id,user_id,object_key,size_bytes,name,mime_type,kind,created_at,expires_at) VALUES('over',?,'over-key',?,'a.py','text/x-python','code',?,?)")
   .run(userId,25*1024*1024+1,Date.now(),Date.now()+1000)).toThrow("storage_file_limit");
 });
 it("admits only one concurrent 6MiB upload against a 94MiB account",async()=>{
  db.prepare("INSERT INTO files(user_id,name,mime_type,size,storage_key,kind,created_at) VALUES(?,'legacy.py','text/x-python',?,'legacy-key','code',?)").run(userId,94*1024*1024,Date.now());
  const results=await Promise.allSettled([write(6*1024*1024),write(6*1024*1024)]);
  expect(results.filter(result=>result.status==="fulfilled")).toHaveLength(1);
  expect(scalar("SELECT retained_bytes FROM storage_accounts WHERE scope='global'")).toBe(100*1024*1024);
  expect(put).toHaveBeenCalledTimes(1);
 });
  it("deleting files cannot reset hourly or monthly PUT charges; DELETE remains free",async()=>{
   for(let n=0;n<30;n++){const file=await write();await store.deleteFileWithReconciliation(userId,file.id);}
   await expect(write()).rejects.toThrow();
   expect(scalar("SELECT class_a_ops FROM storage_months")).toBe(30);
   expect(scalar("SELECT COUNT(*) FROM storage_usage_ledger WHERE operation='delete' AND operation_class='FREE'")).toBe(30);
   // A cooperating bucket releases capacity inline; nothing waits for the sweep.
   expect(scalar("SELECT retained_bytes FROM storage_accounts WHERE scope='global'")).toBe(0);
   expect(scalar("SELECT COUNT(*) FROM orphan_cleanup_queue WHERE reconciled=0")).toBe(0);
   expect(objects.size).toBe(0);
  });
 it("uses compare-and-swap; a losing PUT has a durable cleanup record",async()=>{
  const original=await write();
  let release!:()=>void;const barrier=new Promise<void>(resolve=>{release=resolve;});let arrivals=0;
  put.mockImplementationOnce(async(key,value)=>{objects.set(key,value as Uint8Array);if(++arrivals===2)release();await barrier;});
  put.mockImplementationOnce(async(key,value)=>{objects.set(key,value as Uint8Array);if(++arrivals===2)release();await barrier;});
  const results=await Promise.allSettled([write(2,{fileId:original.id,expectedVersion:original.version}),write(3,{fileId:original.id,expectedVersion:original.version})]);
  expect(results.filter(result=>result.status==="fulfilled")).toHaveLength(1);
  expect(scalar("SELECT version FROM files")).toBe(2);
  expect(scalar("SELECT COUNT(*) FROM storage_reservations WHERE status='cleanup'")).toBe(1);
  expect(scalar("SELECT COUNT(*) FROM orphan_cleanup_queue WHERE reconciled=0")).toBe(2);
 });
 it("recovers a PUT that succeeded remotely but returned an error, without premature quota release",async()=>{
  put.mockImplementationOnce(async(key,value)=>{objects.set(key,value as Uint8Array);throw new Error("transport interrupted after commit");});
  await expect(write(9)).rejects.toThrow("transport interrupted");
  expect(scalar("SELECT retained_bytes FROM storage_accounts WHERE scope='global'")).toBe(9);
  db.prepare("UPDATE orphan_cleanup_queue SET next_retry_at=0").run();
  const result=await cleanup.cleanupOrphanedObjects();
  expect(result.cleaned).toBe(1);expect(objects.size).toBe(0);
  expect(scalar("SELECT retained_bytes FROM storage_accounts WHERE scope='global'")).toBe(0);
 });
  it("keeps deletion failure unreconciled and capacity charged, then retries",async()=>{
   const file=await write(4);
   // The inline release fails; the durable queue must hold the debt.
   remove.mockRejectedValueOnce(new Error("R2 unavailable"));
   await store.deleteFileWithReconciliation(userId,file.id);
   expect(scalar("SELECT retained_bytes FROM storage_accounts WHERE scope='global'")).toBe(4);
   expect(scalar("SELECT COUNT(*) FROM orphan_cleanup_queue WHERE reconciled=0")).toBe(1);
   expect(objects.size).toBe(1);
   db.prepare("UPDATE orphan_cleanup_queue SET next_retry_at=0").run();
   const swept=await cleanup.cleanupOrphanedObjects();
   expect(swept.cleaned).toBe(1);
   expect(scalar("SELECT retained_bytes FROM storage_accounts WHERE scope='global'")).toBe(0);
  });
 it("account erasure queues objects and anonymizes evidence without resetting billing",async()=>{
  await write(5);db.prepare("DELETE FROM users WHERE id=?").run(userId);
  expect(scalar("SELECT COUNT(*) FROM files")).toBe(0);
  expect(scalar("SELECT COUNT(*) FROM orphan_cleanup_queue WHERE reconciled=0")).toBe(1);
  expect(scalar("SELECT COUNT(*) FROM storage_usage_ledger WHERE user_id IS NOT NULL")).toBe(0);
  expect(scalar("SELECT COUNT(*) FROM storage_reservations WHERE name!='[erased]'")).toBe(0);
  expect(scalar("SELECT class_a_ops FROM storage_months")).toBe(1);
  expect(scalar("SELECT retained_bytes FROM storage_accounts WHERE scope='global'")).toBe(5);
  expect((await cleanup.cleanupOrphanedObjects()).cleaned).toBe(1);
 });
 it("reconciles untracked and late PUT objects even after earlier cleanup",async()=>{
  objects.set("pq-untracked",new Uint8Array(7));
  expect((await cleanup.cleanupOrphanedObjects()).cleaned).toBe(1);
  objects.set("pq-untracked",new Uint8Array(7));
  expect((await cleanup.cleanupOrphanedObjects()).cleaned).toBe(1);
  expect(objects.size).toBe(0);
  expect(scalar("SELECT retained_bytes FROM storage_accounts WHERE scope='global'")).toBe(0);
 });
 it("enforces decimal retained capacity and keeps failed PUT operations charged",async()=>{
  db.prepare("UPDATE storage_accounts SET retained_bytes=9799999999 WHERE scope='global'").run();
  await expect(write(2)).rejects.toThrow();
  expect(put).not.toHaveBeenCalled();
 });
 it("fails closed on emergency pause before creating a reservation",async()=>{
  process.env.STORAGE_PAUSED="true";
  await expect(write()).rejects.toThrow("paused");
  expect(scalar("SELECT COUNT(*) FROM storage_reservations")).toBe(0);
 });
 it("rejects edits to immutable consumption evidence",async()=>{
  await write();
  expect(()=>db.prepare("DELETE FROM storage_usage_ledger").run()).toThrow("storage_ledger_immutable");
  expect(()=>db.prepare("UPDATE storage_usage_ledger SET size_bytes=0").run()).toThrow("storage_ledger_immutable");
 });
 it("streaming route authenticates Origin and reserves before reading request bytes",async()=>{
  const {POST}=await import("@/app/api/files/upload/route");
  const oldUrl=process.env.NEXT_PUBLIC_APP_URL;process.env.NEXT_PUBLIC_APP_URL="https://app.example.invalid";
  try {
   const rejected=await POST(new Request("https://app.example.invalid/api/files/upload",{method:"POST",headers:{origin:"https://attacker.invalid","content-length":"4","x-file-name":"main.py"},body:"test"}));
   expect(rejected.status).toBe(403);expect(put).not.toHaveBeenCalled();
   let checkedReservation=false;
   const stream=new ReadableStream<Uint8Array>({pull(controller){checkedReservation=scalar("SELECT COUNT(*) FROM storage_reservations")===1;controller.enqueue(new TextEncoder().encode("test"));controller.close();}},{highWaterMark:0});
   const request=new Request("https://app.example.invalid/api/files/upload",{method:"POST",headers:{origin:"https://app.example.invalid","content-length":"4","x-file-name":"main.py"},body:stream,duplex:"half"} as RequestInit);
   const result=await POST(request);
   expect(result.status).toBe(201);expect(checkedReservation).toBe(true);expect(scalar("SELECT size FROM files")).toBe(4);
  } finally {if(oldUrl===undefined)Reflect.deleteProperty(process.env,"NEXT_PUBLIC_APP_URL");else process.env.NEXT_PUBLIC_APP_URL=oldUrl;}
 });

 it("blocks legacy storage until billing verification and atomically caps concurrent reads",async()=>{
  db.prepare("UPDATE storage_policy_state SET baseline_verified=0").run();
  await expect(write()).rejects.toThrow();await expect(store.recordStorageRead()).rejects.toThrow();expect(put).not.toHaveBeenCalled();
  db.prepare("UPDATE storage_policy_state SET baseline_verified=1").run();
  db.prepare("INSERT INTO storage_months(month,class_b_ops) VALUES(?,8999999)").run(new Date().toISOString().slice(0,7));
  const reads=await Promise.allSettled([store.recordStorageRead(),store.recordStorageRead()]);
  expect(reads.filter(read=>read.status==="fulfilled")).toHaveLength(1);
  expect(scalar("SELECT class_b_ops FROM storage_months")).toBe(9000000);
 });

 it("authorizes downloads before range/ETag handling and enforces revoked shares",async()=>{
  const file=await write(4);const ownerId=userId;
  const recipientId=Number(db.prepare("INSERT INTO users(email,username,name,password_hash,role,active,created_at) VALUES('recipient@example.invalid','recipient','Recipient','unused','learner',1,?)").run(Date.now()).lastInsertRowid);
  db.prepare("INSERT INTO file_shares(file_id,recipient_user_id,share_key,created_at) VALUES(?,?,?,?)").run(file.id,recipientId,`user:${recipientId}`,Date.now());
  const {GET}=await import("@/app/api/files/[id]/route");
  const context={params:Promise.resolve({id:String(file.id)})};
  userId=recipientId;
  try {
   const partial=await GET(new Request(`https://app.example.invalid/api/files/${file.id}`,{headers:{range:"bytes=1-2"}}),context);
   expect(partial.status).toBe(206);expect(partial.headers.get("Content-Range")).toBe("bytes 1-2/4");expect(partial.headers.get("Cache-Control")).toBe("private, no-store");expect(partial.headers.get("Content-Disposition")).toContain("attachment");expect((await partial.arrayBuffer()).byteLength).toBe(2);
   const etag=partial.headers.get("ETag")!;
   expect((await GET(new Request(`https://app.example.invalid/api/files/${file.id}`,{headers:{"if-none-match":etag}}),context)).status).toBe(304);
   db.prepare("DELETE FROM file_shares WHERE file_id=?").run(file.id);
   expect((await GET(new Request(`https://app.example.invalid/api/files/${file.id}`,{headers:{"if-none-match":etag}}),context)).status).toBe(404);
  } finally {userId=ownerId;}
 });

  it("the public quota meter reads the same durable balance as admission, including pending deletion",async()=>{
   const {storageUsed}=await import("@/lib/queries");
   expect(await storageUsed(userId)).toBe(0);
   const first=await write(30);const second=await write(12);
   expect(await storageUsed(userId)).toBe(42);
   // A failed inline deletion keeps the bytes charged until the sweep finishes.
   remove.mockRejectedValueOnce(new Error("R2 unavailable"));
   await store.deleteFileWithReconciliation(userId,first.id);
   expect(await storageUsed(userId)).toBe(42);
   db.prepare("UPDATE orphan_cleanup_queue SET next_retry_at=0").run();
   await cleanup.cleanupOrphanedObjects();
   expect(await storageUsed(userId)).toBe(12);
   // A cooperating bucket releases the meter immediately on delete.
   await store.deleteFileWithReconciliation(userId,second.id);
   expect(await storageUsed(userId)).toBe(0);
  });

  it("admitAndSaveFile validates policy, sanitizes name, and reserves storage atomically", async () => {
    const content = new TextEncoder().encode("print('hello world')");
    const result = await store.admitAndSaveFile({
      userId,
      rawName: "  test file../script.py  ",
      size: content.byteLength,
      body: content,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("Expected success");
    expect(result.name).toBe("script.py");
    expect(result.file.id).toBeGreaterThan(0);
    expect(result.file.version).toBe(1);
    expect(put).toHaveBeenCalledWith(expect.stringMatching(/^pq-/), expect.anything(), {
      httpMetadata: { contentType: "text/x-python" },
    });
  });

  it("admitAndSaveFile refuses disallowed extensions and oversized inputs before reserving", async () => {
    const invalidExt = await store.admitAndSaveFile({
      userId,
      rawName: "malicious.sh",
      size: 10,
      body: new Uint8Array(10),
    });
    expect(invalidExt.ok).toBe(false);
    if (invalidExt.ok) throw new Error("Expected refusal");
    expect(invalidExt.status).toBe(415);
    expect(put).not.toHaveBeenCalled();

    const oversized = await store.admitAndSaveFile({
      userId,
      rawName: "huge.csv",
      size: 25 * 1024 * 1024 + 1,
      body: new Uint8Array(10),
    });
    expect(oversized.ok).toBe(false);
    if (oversized.ok) throw new Error("Expected refusal");
    expect(oversized.status).toBe(413);
  });
});
