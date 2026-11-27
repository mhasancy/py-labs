@SETLOCAL
@IF NOT DEFINED NODE_PATH (
  @SET "NODE_PATH=V:\projects\py-labs\.taste-skill\clean-deps;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\wrangler@4.158.0_@types+node@26.6.6\node_modules\wrangler\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\wrangler@4.158.0_@types+node@26.6.6\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\node_modules"
) ELSE (
  @SET "NODE_PATH=V:\projects\py-labs\.taste-skill\clean-deps;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\wrangler@4.158.0_@types+node@26.6.6\node_modules\wrangler\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\wrangler@4.158.0_@types+node@26.6.6\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\node_modules;%NODE_PATH%"
)
@IF EXIST "%~dp0\node.exe" (
  "%~dp0\node.exe"  "%~dp0\..\wrangler\bin\cf-wrangler.js" %*
) ELSE (
  @SET PATHEXT=%PATHEXT:;.JS;=;%
  node  "%~dp0\..\wrangler\bin\cf-wrangler.js" %*
)
