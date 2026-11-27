/** Full local backup, including schema and every table, through SQLite's WAL-aware API. */
import { chmodSync, existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import Database from "better-sqlite3";

const [sourceArgument, outputArgument] = process.argv.slice(2).filter(value => value !== "--");
if (!sourceArgument || !outputArgument) throw new Error("Usage: pnpm db:backup:local -- source.db private-backup.db");
const sourcePath=resolve(sourceArgument), outputPath=resolve(outputArgument);
if (sourcePath===outputPath || existsSync(outputPath)) throw new Error("Choose a new backup path; existing files are never overwritten");
mkdirSync(dirname(outputPath),{recursive:true,mode:0o700});
async function main(): Promise<void> {
const source=new Database(sourcePath,{readonly:true,fileMustExist:true});
try {
  await source.backup(outputPath);
  chmodSync(outputPath,0o600);
  const backup=new Database(outputPath,{readonly:true,fileMustExist:true});
  try {
    const integrity=backup.pragma("integrity_check") as Array<{integrity_check:string}>;
    const foreignKeys=backup.pragma("foreign_key_check") as unknown[];
    if (integrity[0]?.integrity_check!=="ok" || foreignKeys.length) throw new Error("Backup integrity validation failed");
  } finally { backup.close(); }
  console.log("Complete SQLite backup verified. Treat it as sensitive runtime data and store it with access controls.");
} finally { source.close(); }
}
void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Backup failed");
  process.exitCode = 1;
});
