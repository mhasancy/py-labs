@SETLOCAL
@IF NOT DEFINED NODE_PATH (
  @SET "NODE_PATH=V:\projects\py-labs\.taste-skill\clean-deps;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\next@16.4.5_@babel+core@7.2_bbefa007c661f0aa498974bf0db14983\node_modules\next\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\next@16.4.5_@babel+core@7.2_bbefa007c661f0aa498974bf0db14983\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\node_modules"
) ELSE (
  @SET "NODE_PATH=V:\projects\py-labs\.taste-skill\clean-deps;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\next@16.4.5_@babel+core@7.2_bbefa007c661f0aa498974bf0db14983\node_modules\next\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\next@16.4.5_@babel+core@7.2_bbefa007c661f0aa498974bf0db14983\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\node_modules;%NODE_PATH%"
)
@IF EXIST "%~dp0\node.exe" (
  "%~dp0\node.exe"  "%~dp0\..\next\dist\bin\next" %*
) ELSE (
  @SET PATHEXT=%PATHEXT:;.JS;=;%
  node  "%~dp0\..\next\dist\bin\next" %*
)
