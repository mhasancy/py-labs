@SETLOCAL
@IF NOT DEFINED NODE_PATH (
  @SET "NODE_PATH=V:\projects\py-labs\.taste-skill\clean-deps;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\vitest@5.1.0_@types+node@26_166afa6a7007a7231b19d77f11fcf692\node_modules\vitest\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\vitest@5.1.0_@types+node@26_166afa6a7007a7231b19d77f11fcf692\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\node_modules"
) ELSE (
  @SET "NODE_PATH=V:\projects\py-labs\.taste-skill\clean-deps;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\vitest@5.1.0_@types+node@26_166afa6a7007a7231b19d77f11fcf692\node_modules\vitest\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\vitest@5.1.0_@types+node@26_166afa6a7007a7231b19d77f11fcf692\node_modules;V:\projects\py-labs\.taste-skill\clean-deps\.pnpm\node_modules;%NODE_PATH%"
)
@IF EXIST "%~dp0\node.exe" (
  "%~dp0\node.exe"  "%~dp0\..\vitest\vitest.mjs" %*
) ELSE (
  @SET PATHEXT=%PATHEXT:;.JS;=;%
  node  "%~dp0\..\vitest\vitest.mjs" %*
)
