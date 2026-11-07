import { copyFileSync, mkdtempSync, readFileSync, readdirSync, mkdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import Database from "better-sqlite3";
import { afterAll, describe, expect, it } from "vite-plus/test";
import { applyLocalMigrations } from "../script/migrations";

const directory=mkdtempSync(join(tmpdir(),"pylabs-import-"));
const legacyMigrations=join(directory,"migrations");mkdirSync(legacyMigrations);
for(const name of readdirSync("migrations").filter(name=>/^000[1-6]_.*\.sql$/.test(name))) copyFileSync(join("migrations",name),join(legacyMigrations,name));
afterAll(()=>rmSync(directory,{recursive:true,force:true}));

describe("WAL-safe validated database migration and full backup",()=>{
 it("exports committed WAL rows and preserves later notifications and leaderboard overrides",()=>{
  const sourcePath=join(directory,"legacy.db"),outputPath=join(directory,"import.sql");
  const source=new Database(sourcePath);source.pragma("journal_mode=WAL");source.pragma("wal_autocheckpoint=0");applyLocalMigrations(source,legacyMigrations);source.pragma("wal_checkpoint(TRUNCATE)");
  try {
   source.exec(`INSERT INTO users(id,email,username,name,password_hash,created_at) VALUES(1,'waluser@mahadi.net','waluser','WAL Learner','legacy-hash',0);
    INSERT INTO sessions(token,user_id,created_at,expires_at) VALUES('excluded-test-session',1,0,9999999999999);
    INSERT INTO lesson_progress(user_id,lesson_id,module_id,completed,viewed_at,completed_at) VALUES(1,'what-is-python','basics',1,0,0);
    INSERT INTO exercise_attempts(user_id,lesson_id,passed,hints_used,code,created_at) VALUES(1,'what-is-python',1,0,'print(1)',0);
    INSERT INTO quiz_attempts(user_id,scope,target_id,score,total,seconds,answers,created_at) VALUES(1,'final','all',9999,1,0,'[]',0);
    INSERT INTO notifications(id,user_id,title,message,type,version,created_at) VALUES(1,NULL,'First','Message','update','duplicate-version',0),(2,NULL,'Second','Message','update','duplicate-version',1);
    INSERT INTO notification_reads(notification_id,user_id,read_at) VALUES(2,1,1);
    INSERT INTO notification_dismissals(notification_id,user_id,dismissed_at) VALUES(1,1,1);
    INSERT INTO leaderboard_overrides(user_id,included,updated_at) VALUES(1,0,1);
    INSERT INTO files(user_id,name,mime_type,size,storage_key,kind,created_at) VALUES(1,'notes.py','text/x-python',3,'legacy-key','code',0);`);
   execFileSync(process.execPath,["--import","tsx",resolve("script/import-sqlite.ts"),sourcePath,"--output",outputPath],{stdio:"pipe"});
   const generated=readFileSync(outputPath,"utf8");
   expect(generated).not.toMatch(/\b(?:BEGIN\s+TRANSACTION|COMMIT)\s*;/i);
   expect(generated).not.toContain("excluded-test-session");
   const target=new Database(":memory:");applyLocalMigrations(target);
   try {
    target.exec(generated);
    expect(target.prepare("SELECT name,email FROM users").all()).toEqual([{name:"WAL Learner",email:"unlinked-1@accounts.invalid"}]);
    expect(target.prepare("SELECT COUNT(*) n FROM notifications").get()).toEqual({n:2});
    expect(target.prepare("SELECT COUNT(*) n FROM notifications WHERE version IS NOT NULL").get()).toEqual({n:1});
    expect(target.prepare("SELECT COUNT(*) n FROM notification_reads").get()).toEqual({n:1});
    expect(target.prepare("SELECT COUNT(*) n FROM notification_dismissals").get()).toEqual({n:1});
    expect(target.prepare("SELECT included FROM leaderboard_overrides").get()).toEqual({included:0});
    expect(target.prepare("SELECT passed,practice_completed FROM exercise_attempts").get()).toEqual({passed:0,practice_completed:1});
    // XP exists only as xp_ledger rows (migration 0030); progress rows alone grant none.
    expect(target.prepare("SELECT xp FROM user_learning_stats").get()).toEqual({xp:0});
    expect(target.prepare("SELECT baseline_verified FROM storage_policy_state").get()).toEqual({baseline_verified:0});
    expect(target.prepare("SELECT quarantined FROM files").get()).toEqual({quarantined:1});
    expect(target.pragma("foreign_key_check")).toEqual([]);
   } finally {target.close();}
   expect(source.prepare("SELECT email FROM users").get()).toEqual({email:"waluser@mahadi.net"});
   expect(source.prepare("SELECT COUNT(*) n FROM notifications WHERE version IS NOT NULL").get()).toEqual({n:2});
  } finally {source.close();}
 });
 it("keeps every hardened table in a complete local backup",()=>{
  const sourcePath=join(directory,"hardened.db"),backupPath=join(directory,"backup.db");
  const source=new Database(sourcePath);source.pragma("journal_mode=WAL");source.pragma("wal_autocheckpoint=0");applyLocalMigrations(source);
  try {
   source.exec("INSERT INTO users(id,email,username,name,password_hash,created_at) VALUES(1,'backup@example.invalid','backup','Backup','',0)");
   source.exec("INSERT INTO storage_usage_ledger(user_id,operation,object_key,size_bytes,operation_class,created_at) VALUES(1,'upload','backup-object',32,'A',0)");
   execFileSync(process.execPath,["--import","tsx",resolve("script/backup-sqlite.ts"),sourcePath,backupPath],{stdio:"pipe"});
   const backup=new Database(backupPath,{readonly:true});
   try {
    expect(backup.prepare("SELECT COUNT(*) n FROM storage_usage_ledger").get()).toEqual({n:1});
    expect(backup.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE type='table'").get()).toEqual(source.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE type='table'").get());
   } finally {backup.close();}
   expect(()=>execFileSync(process.execPath,["--import","tsx",resolve("script/import-sqlite.ts"),sourcePath,"--output",join(directory,"rejected.sql")],{stdio:"pipe"})).toThrow();
  } finally {source.close();}
 });
});
