@SETLOCAL
@IF NOT DEFINED NODE_PATH (
  @SET "NODE_PATH=V:\projects\py-labs\.taste-skill\clean-deps;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\marked@18.1.3\node_modules\marked\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\marked@18.1.3\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\node_modules"
) ELSE (
  @SET "NODE_PATH=V:\projects\py-labs\.taste-skill\clean-deps;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\marked@18.1.3\node_modules\marked\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\marked@18.1.3\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\node_modules;%NODE_PATH%"
)
@IF EXIST "%~dp0\node.exe" (
  "%~dp0\node.exe"  "%~dp0\..\marked\bin\marked.js" %*
) ELSE (
  @SET PATHEXT=%PATHEXT:;.JS;=;%
  node  "%~dp0\..\marked\bin\marked.js" %*
)
