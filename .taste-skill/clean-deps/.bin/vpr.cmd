@SETLOCAL
@IF NOT DEFINED NODE_PATH (
  @SET "NODE_PATH=V:\projects\py-labs\.taste-skill\clean-deps;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\vite-plus@1.5.0_@types+node_ed263af44dbc24752293b42e92ffa42d\node_modules\vite-plus\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\vite-plus@1.5.0_@types+node_ed263af44dbc24752293b42e92ffa42d\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\node_modules"
) ELSE (
  @SET "NODE_PATH=V:\projects\py-labs\.taste-skill\clean-deps;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\vite-plus@1.5.0_@types+node_ed263af44dbc24752293b42e92ffa42d\node_modules\vite-plus\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\vite-plus@1.5.0_@types+node_ed263af44dbc24752293b42e92ffa42d\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\node_modules;%NODE_PATH%"
)
@IF EXIST "%~dp0\node.exe" (
  "%~dp0\node.exe"  "%~dp0\..\vite-plus\bin\vpr" %*
) ELSE (
  @SET PATHEXT=%PATHEXT:;.JS;=;%
  node  "%~dp0\..\vite-plus\bin\vpr" %*
)
