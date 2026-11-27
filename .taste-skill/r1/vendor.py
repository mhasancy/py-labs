import os, urllib.request, re, hashlib
D = r"V:/projects/py-labs/docs/design/mockups/vendor"
B = "https://cdn.jsdelivr.net/npm/"
files = {
    "gsap/gsap.min.js": "gsap@3.15.0/dist/gsap.min.js",
    "gsap/ScrollTrigger.min.js": "gsap@3.15.0/dist/ScrollTrigger.min.js",
    "gsap/SplitText.min.js": "gsap@3.15.0/dist/SplitText.min.js",
    "gsap/Flip.min.js": "gsap@3.15.0/dist/Flip.min.js",
    "gsap/README.md": "gsap@3.15.0/README.md",
    "three/three.module.min.js": "three@0.180.0/build/three.module.min.js",
    "three/three.core.min.js": "three@0.180.0/build/three.core.min.js",
    "three/LICENSE": "three@0.180.0/LICENSE",
    "lenis/lenis.min.js": "lenis@1.3.11/dist/lenis.min.js",
    "lenis/LICENSE": "lenis@1.3.11/LICENSE",
}
lines = []
for rel, url in files.items():
    p = os.path.join(D, rel); os.makedirs(os.path.dirname(p), exist_ok=True)
    data = urllib.request.urlopen(B + url, timeout=60).read()
    open(p, "wb").write(data)
    lines.append(f"| `{rel}` | {B}{url} | {len(data)} | `{hashlib.sha256(data).hexdigest()[:16]}` |")
t = open(os.path.join(D, "three/three.module.min.js"), encoding="utf-8").read()
print(sorted(set(re.findall(r'from\s*["\']([^"\']+)["\']', t)))[:5])
open(os.path.join(D, "MANIFEST.md"), "w", encoding="utf-8", newline="\n").write(
    "# Vendored libraries for the R1 mockups\n\nPinned copies, unchanged, so the mockups run without a build step. Not used by the app.\n\n| File | Source | Bytes | SHA-256 (first 16) |\n|---|---|---|---|\n" + "\n".join(lines) +
    "\n\nLicences: GSAP 3.15.0 under the GreenSock standard no-charge licence (https://gsap.com/standard-license), free including all plugins; three.js r180 MIT (`three/LICENSE`); Lenis 1.3.11 MIT (`lenis/LICENSE`).\n")
print("\n".join(lines))
