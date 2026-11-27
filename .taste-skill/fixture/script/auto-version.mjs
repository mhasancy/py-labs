import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const changelogPath = resolve("src/content/changelog.json");
const packageJsonPath = resolve("package.json");

try {
  const changelog = JSON.parse(readFileSync(changelogPath, "utf8"));
  const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf8"));

  const latestVersionEntry = changelog[0];
  if (!latestVersionEntry || !latestVersionEntry.version) {
    console.error("[version] Error: No version found in changelog.json");
    process.exit(1);
  }

  const rawVersion = latestVersionEntry.version.replace(/^v/, "");

  const shouldBumpPatch = process.argv.includes("--bump-patch");
  const shouldBumpMinor = process.argv.includes("--bump-minor");

  if (shouldBumpPatch || shouldBumpMinor) {
    const parts = rawVersion.split(".").map(Number);
    if (shouldBumpMinor) {
      parts[1] += 1;
      parts[2] = 0;
    } else {
      parts[2] += 1;
    }
    const newVersion = parts.join(".");
    const newVersionTag = `v${newVersion}`;

    // Add a new release entry at top
    changelog.unshift({
      version: newVersionTag,
      date: Date.now(),
      releaseDate: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
      type: shouldBumpMinor ? "minor" : "patch",
      title: `Platform Update ${newVersionTag}`,
      summary: `Automated release ${newVersionTag} with performance improvements, security patches, and platform optimizations.`,
      features: ["Platform updates and optimizations"],
      improvements: ["Performance enhancements and automated deployment sync"],
      fixes: ["Bug fixes and system stability updates"]
    });

    writeFileSync(changelogPath, JSON.stringify(changelog, null, 2) + "\n");
    packageJson.version = newVersion;
    writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2) + "\n");
    console.log(`[version] Bumped version to ${newVersionTag}`);
  } else {
    if (packageJson.version !== rawVersion) {
      packageJson.version = rawVersion;
      writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2) + "\n");
      console.log(`[version] Synced package.json version to ${rawVersion} (${latestVersionEntry.version})`);
    } else {
      console.log(`[version] Current version: ${latestVersionEntry.version}`);
    }
  }
} catch (err) {
  console.error("[version] Error syncing version:", err);
  process.exit(1);
}
