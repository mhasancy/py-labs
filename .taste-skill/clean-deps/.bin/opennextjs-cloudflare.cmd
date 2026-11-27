@SETLOCAL
@IF NOT DEFINED NODE_PATH (
  @SET "NODE_PATH=V:\projects\py-labs\.taste-skill\clean-deps;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\@opennextjs+cloudflare@1.20_cb09d7f206a1fdd94e20b38910a6bf3e\node_modules\@opennextjs\cloudflare\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\@opennextjs+cloudflare@1.20_cb09d7f206a1fdd94e20b38910a6bf3e\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\node_modules"
) ELSE (
  @SET "NODE_PATH=V:\projects\py-labs\.taste-skill\clean-deps;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\@opennextjs+cloudflare@1.20_cb09d7f206a1fdd94e20b38910a6bf3e\node_modules\@opennextjs\cloudflare\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\@opennextjs+cloudflare@1.20_cb09d7f206a1fdd94e20b38910a6bf3e\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\node_modules;%NODE_PATH%"
)
@IF EXIST "%~dp0\node.exe" (
  "%~dp0\node.exe"  "%~dp0\..\@opennextjs\cloudflare\dist\cli\index.js" %*
) ELSE (
  @SET PATHEXT=%PATHEXT:;.JS;=;%
  node  "%~dp0\..\@opennextjs\cloudflare\dist\cli\index.js" %*
)
