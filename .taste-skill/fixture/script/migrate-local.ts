import Database from "better-sqlite3";
import { applyLocalMigrations } from "./migrations";

const file = process.env.PYLABS_DB ?? process.argv[2] ?? "pylabs.db";
const database = new Database(file);
try {
  database.pragma("journal_mode = WAL");
  const applied = applyLocalMigrations(database);
  console.log(
    applied.length
      ? `[migrate] applied ${applied.join(", ")} to ${file}`
      : `[migrate] ${file} is current`,
  );
} finally {
  database.close();
}
