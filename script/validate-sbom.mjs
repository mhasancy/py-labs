/** Validate against the actual bundled CycloneDX schema and check graph integrity. */
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Spec, Validation } from "@cyclonedx/cyclonedx-library";

async function validate(filename) {
  const serialized = await readFile(filename, "utf8");
  const bom = JSON.parse(serialized);
  if (bom.bomFormat !== "CycloneDX" || bom.specVersion !== "1.7") throw new Error("Expected CycloneDX 1.7");
  const errors = await new Validation.JsonValidator(Spec.Version.v1dot7).validate(serialized);
  if (errors?.length) throw new Error(`CycloneDX schema validation failed (${errors.length} errors)`);
  const manifest = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  if (bom.metadata?.component?.name !== manifest.name || bom.metadata?.component?.version !== manifest.version) {
    throw new Error("SBOM root name/version does not match package.json");
  }
  if (!bom.components?.length || !bom.dependencies?.length) throw new Error("SBOM component inventory/dependency graph is empty");
  const references = new Set();
  const register = (component) => {
    const reference = component["bom-ref"];
    if (typeof reference !== "string" || references.has(reference)) throw new Error("Missing or duplicate component reference");
    references.add(reference);
    for (const nested of component.components ?? []) register(nested);
  };
  register(bom.metadata.component);
  for (const component of bom.components) register(component);
  const graphReferences = new Set();
  for (const dependency of bom.dependencies) {
    if (!references.has(dependency.ref) || graphReferences.has(dependency.ref)) throw new Error("Unknown or duplicate graph reference");
    graphReferences.add(dependency.ref);
    if ((dependency.dependsOn ?? []).some(reference => !references.has(reference))) throw new Error("Dependency graph contains an unresolved reference");
  }
  console.log(`PASS CycloneDX 1.7: ${bom.components.length} components, ${bom.dependencies.length} graph entries (${filename})`);
}

const files = process.argv.slice(2);
if (!files.length) files.push("docs/evidence/sbom.cdx.json", "docs/evidence/sbom.all.cdx.json");
try {
  for (const filename of files) await validate(resolve(filename));
} catch (error) {
  console.error(error instanceof Error ? error.message : "SBOM validation failed");
  process.exitCode = 1;
}
