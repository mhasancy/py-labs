import glob
import os
import re

files = sorted(glob.glob('src/app/**/page.tsx', recursive=True) + glob.glob('src/app/**/route.ts', recursive=True))

for f in files:
    rel = f.replace('\\', '/').replace('src/app/', '')
    with open(f, 'r', encoding='utf-8') as fh:
        code = fh.read()
    
    auth_calls = set(re.findall(r'(requireAdmin|requireUser|getCurrentUser|currentUser|requireAuth|getSession|auth\()', code))
    db_calls = bool(re.findall(r'from ["\']@/db|getDb|LOGDB', code))
    r2_calls = bool(re.findall(r'storage|BUCKET|r2', code, re.IGNORECASE))
    
    print(f"{rel:45} | auth: {str(auth_calls):30} | db: {str(db_calls):5} | r2: {str(r2_calls):5}")
