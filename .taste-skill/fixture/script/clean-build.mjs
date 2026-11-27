import { rmSync, mkdirSync, existsSync } from "node:fs";
import { resolve } from "node:path";

for (const directory of [".next", ".open-next"]) {
  rmSync(resolve(process.cwd(), directory), { recursive: true, force: true });
}

// Remove transient test artifacts from local storage uploads before building
const storageUploadsDir = resolve(process.cwd(), "storage", "uploads");
if (existsSync(storageUploadsDir)) {
  rmSync(storageUploadsDir, { recursive: true, force: true });
  mkdirSync(storageUploadsDir, { recursive: true });
}
