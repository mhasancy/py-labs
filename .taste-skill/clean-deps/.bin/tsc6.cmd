@SETLOCAL
@IF NOT DEFINED NODE_PATH (
  @SET "NODE_PATH=V:\projects\py-labs\.taste-skill\clean-deps;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\@typescript+typescript6@6.0.2\node_modules\@typescript\typescript6\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\@typescript+typescript6@6.0.2\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\node_modules"
) ELSE (
  @SET "NODE_PATH=V:\projects\py-labs\.taste-skill\clean-deps;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\@typescript+typescript6@6.0.2\node_modules\@typescript\typescript6\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\@typescript+typescript6@6.0.2\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\node_modules;%NODE_PATH%"
)
@IF EXIST "%~dp0\node.exe" (
  "%~dp0\node.exe"  "%~dp0\..\@typescript\typescript6\bin\tsc6" %*
) ELSE (
  @SET PATHEXT=%PATHEXT:;.JS;=;%
  node  "%~dp0\..\@typescript\typescript6\bin\tsc6" %*
)
