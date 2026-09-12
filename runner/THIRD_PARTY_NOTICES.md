# Pinned Python runtime assets

The unchanged browser runtime assets in `public/pyodide/v314.0.5/` are distributed from the upstream Pyodide release, separately from PyLabs application code. Their exact sizes and SHA-256 digests are recorded in `pyodide-manifest.json`. The lockfile identifies CPython 3.14.2 and Emscripten 5.0.3.

The corresponding upstream notices are included under `licenses/`:

- Pyodide 314.0.5: `licenses/PYODIDE_LICENSE.txt`; [upstream release source](https://github.com/pyodide/pyodide/tree/314.0.5).
- CPython 3.14.2: `licenses/CPYTHON_LICENSE.txt`; [upstream release source](https://github.com/python/cpython/tree/v3.14.2).
- Emscripten 5.0.3: `licenses/EMSCRIPTEN_LICENSE.txt`; [upstream release source](https://github.com/emscripten-core/emscripten/tree/5.0.3).

Retain these notices with redistributed assets. Runtime updates require reviewing the upstream release and notices, intentionally regenerating the digest manifest, and repeating the browser isolation tests. Do not replace a digest simply to make a failed integrity check pass.
