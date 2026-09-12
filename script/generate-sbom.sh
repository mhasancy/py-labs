#!/usr/bin/env bash
set -euo pipefail
task_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$task_root"
if [[ $# -gt 1 || ( $# -eq 1 && "$1" != "--stage" ) ]]; then
  echo "Usage: bash script/generate-sbom.sh [--stage]" >&2
  exit 2
fi
mkdir -p artifacts docs/evidence
task_stage="$(mktemp -d artifacts/sbom.XXXXXX)"
trap 'python3 -c "import shutil,sys; shutil.rmtree(sys.argv[1],ignore_errors=True)" "$task_stage"' EXIT
pnpm sbom --sbom-format cyclonedx --sbom-spec-version 1.7 --sbom-type application --prod --out "$task_stage/production.cdx.json"
pnpm sbom --sbom-format cyclonedx --sbom-spec-version 1.7 --sbom-type application --out "$task_stage/all.cdx.json"
node script/validate-sbom.mjs "$task_stage/production.cdx.json" "$task_stage/all.cdx.json"
cp "$task_stage/production.cdx.json" docs/evidence/sbom.cdx.json
cp "$task_stage/all.cdx.json" docs/evidence/sbom.all.cdx.json
if [[ "${1:-}" == "--stage" ]]; then
  git add -- docs/evidence/sbom.cdx.json docs/evidence/sbom.all.cdx.json
fi
echo "Validated production and build/development inventories saved."
