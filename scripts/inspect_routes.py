import os
import glob
import re
import json

routes_metadata = []

# Scan all page.tsx
for p in sorted(glob.glob("src/app/**/page.tsx", recursive=True)):
    rel_file = p.replace("\\", "/")
    sub = os.path.dirname(rel_file).replace("src/app", "").strip("/")
    url = "/" + sub if sub else "/"
    
    with open(p, "r", encoding="utf-8") as f:
        code = f.read()

    # Determine auth
    is_admin = "/admin" in url or "requireAdmin" in code
    is_auth_flow = url in ["/signin", "/signup", "/forgot"]
    requires_user = "requireUser" in code or "requireAuth" in code or url in ["/dashboard", "/account", "/files", "/bookmarks", "/notes", "/saved", "/review", "/certificate"]
    is_public = url in ["/", "/course", "/privacy", "/terms", "/docs", "/cheatsheets", "/reference", "/leaderboard", "/search", "/quizzes"]
    if url.startswith("/cheatsheet/") or url.startswith("/reference/"):
        is_public = True

    routes_metadata.append({
        "url": url,
        "file": rel_file,
        "type": "page",
        "code_snippet": code[:500]
    })

print(f"Scanned {len(routes_metadata)} pages.")
