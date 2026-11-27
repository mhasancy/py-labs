import { invalidateCurriculumCache } from "../src/lib/cache-invalidation";

const version = process.argv[2];
if (!version || process.argv.length !== 3) {
  throw new Error("Usage: pnpm cache:purge:curriculum sha256-<64 lowercase hex characters>");
}
await invalidateCurriculumCache(version);
