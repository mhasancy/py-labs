import Database from "better-sqlite3";
import { applyLocalMigrations } from "./migrations";

const file = process.env.PYQUEST_DB ?? process.argv[2] ?? "pyquest.db";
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
