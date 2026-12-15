# Pinned Python runtime assets

The unchanged browser runtime assets in `public/pyodide/v314.0.5/` are distributed from the upstream Pyodide release, separately from PyLabs application code. Their exact sizes and SHA-256 digests are recorded in `pyodide-manifest.json`. The lockfile identifies CPython 3.14.2 and Emscripten 5.0.3.

The corresponding upstream notices are included under `licenses/`:

- Pyodide 314.0.5: `licenses/PYODIDE_LICENSE.txt`; [upstream release source](https://github.com/pyodide/pyodide/tree/314.0.5).
- CPython 3.14.2: `licenses/CPYTHON_LICENSE.txt`; [upstream release source](https://github.com/python/cpython/tree/v3.14.2).
- NumPy 2.4.6 (`numpy-2.4.6-cp314-cp314-pyemscripten_2026_0_wasm32.whl`, loaded only when a program imports `numpy`): `licenses/NUMPY_LICENSE.txt`, BSD-3-Clause with the notices of the code it bundles; [upstream release source](https://github.com/numpy/numpy/tree/v2.4.6).
- Matplotlib 3.10.8 and the ten wheels it needs, loaded only when a program imports `matplotlib` (the exact file names and digests are in `pyodide-manifest.json`). Each wheel's own license files are copied unchanged:
  - Matplotlib 3.10.8: `licenses/MATPLOTLIB_LICENSE.txt` (the Matplotlib license, plus the DejaVu and STIX font licenses and the PDF core fonts note it ships); [upstream release source](https://github.com/matplotlib/matplotlib/tree/v3.10.8).
  - contourpy 1.3.3: `licenses/CONTOURPY_LICENSE.txt`; cycler 0.12.1: `licenses/CYCLER_LICENSE.txt`; fonttools 4.62.1: `licenses/FONTTOOLS_LICENSE.txt`; kiwisolver 1.5.0: `licenses/KIWISOLVER_LICENSE.txt`; packaging 26.1: `licenses/PACKAGING_LICENSE.txt`; Pillow 12.2.0: `licenses/PILLOW_LICENSE.txt`; pyparsing 3.3.2: `licenses/PYPARSING_LICENSE.txt`; python-dateutil 2.9.0.post0: `licenses/PYTHON_DATEUTIL_LICENSE.txt`; pytz 2026.1.post1: `licenses/PYTZ_LICENSE.txt`; six 1.17.0: `licenses/SIX_LICENSE.txt`.
- Emscripten 5.0.3: `licenses/EMSCRIPTEN_LICENSE.txt`; [upstream release source](https://github.com/emscripten-core/emscripten/tree/5.0.3).

Retain these notices with redistributed assets. Runtime updates require reviewing the upstream release and notices, intentionally regenerating the digest manifest, and repeating the browser isolation tests. Do not replace a digest simply to make a failed integrity check pass.
