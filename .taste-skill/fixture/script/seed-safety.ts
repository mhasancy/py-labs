import { realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, isAbsolute, join } from "node:path";
import { passwordFailedRules } from "../src/lib/scoring";
export type SeedEnvironment = Record<string, string | undefined>;
export function requireSeedPassword(env: SeedEnvironment, key: "SEED_LEARNER_PASSWORD" | "ADMIN_PASSWORD"): string {
  const password = env[key];
  if (!password || passwordFailedRules(password).length) throw new Error(`${key} must meet the current 8–64-character password policy.`);
  return password;
}
/** Only a newly-created, explicitly named temporary database may hold sample learners. */
export function syntheticSeedConfiguration(env: SeedEnvironment): { file: string; password: string } {
  if (env.NODE_ENV === "production" || env.SEED_ALLOW_SYNTHETIC !== "true") throw new Error("Synthetic seeding requires SEED_ALLOW_SYNTHETIC=true outside production.");
  const password = requireSeedPassword(env, "SEED_LEARNER_PASSWORD");
  const requested = env.PYLABS_DB;
  if (!requested || !isAbsolute(requested) || basename(requested) !== "synthetic.db") throw new Error("PYLABS_DB must explicitly name an absolute temporary synthetic.db path.");
  const parent = realpathSync(dirname(requested));
  if (dirname(parent) !== realpathSync(tmpdir()) || !/^pylabs-seed-[A-Za-z0-9_-]+$/.test(basename(parent))) {
    throw new Error("Create a temporary pylabs-seed-* directory directly inside the operating system temporary directory.");
  }
  return { file: join(parent, "synthetic.db"), password };
}
