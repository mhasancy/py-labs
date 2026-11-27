#!/usr/bin/env pwsh
$basedir=Split-Path $MyInvocation.MyCommand.Definition -Parent

$exe=""
$pathsep=":"
$env_node_path=$env:NODE_PATH
$new_node_path="V:\projects\py-labs\.taste-skill\clean-deps;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\@opennextjs+cloudflare@1.20_cb09d7f206a1fdd94e20b38910a6bf3e\node_modules\@opennextjs\cloudflare\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\@opennextjs+cloudflare@1.20_cb09d7f206a1fdd94e20b38910a6bf3e\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\node_modules"
if ($PSVersionTable.PSVersion -lt "6.0" -or $IsWindows) {
  # Fix case when both the Windows and Linux builds of Node
  # are installed in the same directory
  $exe=".exe"
  $pathsep=";"
} else {
  $new_node_path="/mnt/v/projects/py-labs/.taste-skill/clean-deps:/mnt/v/projects/py-labs/.taste-skill/clean-deps/.pnpm/@opennextjs+cloudflare@1.20_cb09d7f206a1fdd94e20b38910a6bf3e/node_modules/@opennextjs/cloudflare/node_modules:/mnt/v/projects/py-labs/.taste-skill/clean-deps/.pnpm/@opennextjs+cloudflare@1.20_cb09d7f206a1fdd94e20b38910a6bf3e/node_modules:/mnt/v/projects/py-labs/.taste-skill/clean-deps/.pnpm/node_modules"
}
if ([string]::IsNullOrEmpty($env_node_path)) {
  $env:NODE_PATH=$new_node_path
} else {
  $env:NODE_PATH="$new_node_path$pathsep$env_node_path"
}
$ret=0
if (Test-Path "$basedir/node$exe") {
  # Support pipeline input
  if ($MyInvocation.ExpectingInput) {
    $input | & "$basedir/node$exe"  "$basedir/../@opennextjs/cloudflare/dist/cli/index.js" $args
  } else {
    & "$basedir/node$exe"  "$basedir/../@opennextjs/cloudflare/dist/cli/index.js" $args
  }
  $ret=$LASTEXITCODE
} else {
  # Support pipeline input
  if ($MyInvocation.ExpectingInput) {
    $input | & "node$exe"  "$basedir/../@opennextjs/cloudflare/dist/cli/index.js" $args
  } else {
    & "node$exe"  "$basedir/../@opennextjs/cloudflare/dist/cli/index.js" $args
  }
  $ret=$LASTEXITCODE
}
$env:NODE_PATH=$env_node_path
exit $ret
