#!/usr/bin/env pwsh
$basedir=Split-Path $MyInvocation.MyCommand.Definition -Parent

$exe=""
$pathsep=":"
$env_node_path=$env:NODE_PATH
$new_node_path="V:\projects\py-labs\.taste-skill\clean-deps;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\vite-plus@1.5.0_@types+node_ed263af44dbc24752293b42e92ffa42d\node_modules\vite-plus\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\vite-plus@1.5.0_@types+node_ed263af44dbc24752293b42e92ffa42d\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\node_modules"
if ($PSVersionTable.PSVersion -lt "6.0" -or $IsWindows) {
  # Fix case when both the Windows and Linux builds of Node
  # are installed in the same directory
  $exe=".exe"
  $pathsep=";"
} else {
  $new_node_path="/mnt/v/projects/py-labs/.taste-skill/clean-deps:/mnt/v/projects/py-labs/.taste-skill/clean-deps/.pnpm/vite-plus@1.5.0_@types+node_ed263af44dbc24752293b42e92ffa42d/node_modules/vite-plus/node_modules:/mnt/v/projects/py-labs/.taste-skill/clean-deps/.pnpm/vite-plus@1.5.0_@types+node_ed263af44dbc24752293b42e92ffa42d/node_modules:/mnt/v/projects/py-labs/.taste-skill/clean-deps/.pnpm/node_modules"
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
    $input | & "$basedir/node$exe"  "$basedir/../vite-plus/bin/vpr" $args
  } else {
    & "$basedir/node$exe"  "$basedir/../vite-plus/bin/vpr" $args
  }
  $ret=$LASTEXITCODE
} else {
  # Support pipeline input
  if ($MyInvocation.ExpectingInput) {
    $input | & "node$exe"  "$basedir/../vite-plus/bin/vpr" $args
  } else {
    & "node$exe"  "$basedir/../vite-plus/bin/vpr" $args
  }
  $ret=$LASTEXITCODE
}
$env:NODE_PATH=$env_node_path
exit $ret
