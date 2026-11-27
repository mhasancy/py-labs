@SETLOCAL
@IF NOT DEFINED NODE_PATH (
  @SET "NODE_PATH=V:\projects\py-labs\.taste-skill\clean-deps;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\@redocly+cli@2.76.0\node_modules\@redocly\cli\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\@redocly+cli@2.76.0\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\node_modules"
) ELSE (
  @SET "NODE_PATH=V:\projects\py-labs\.taste-skill\clean-deps;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\@redocly+cli@2.76.0\node_modules\@redocly\cli\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\@redocly+cli@2.76.0\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\node_modules;%NODE_PATH%"
)
@IF EXIST "%~dp0\node.exe" (
  "%~dp0\node.exe"  "%~dp0\..\@redocly\cli\bin\cli.js" %*
) ELSE (
  @SET PATHEXT=%PATHEXT:;.JS;=;%
  node  "%~dp0\..\@redocly\cli\bin\cli.js" %*
)
