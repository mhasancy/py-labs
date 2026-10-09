import os
import glob
import re
import sqlite3
import json

def analyze_all_routes():
    # 1. Connect to SQLite to get production metrics per route
    conn = sqlite3.connect(":memory:")
    with open("tail-logger/pylabs-logs-export.sql", "r", encoding="utf-8") as f:
        conn.executescript(f.read())
    c = conn.cursor()

    c.execute("""
        SELECT path, count(*), avg(cpu_ms), avg(wall_ms),
               sum(case when outcome = 'exceededCpu' then 1 else 0 end),
               sum(case when status >= 400 and status < 500 then 1 else 0 end),
               sum(case when status >= 500 then 1 else 0 end)
        FROM req_log
        WHERE path IS NOT NULL
        GROUP BY path
    """)
    telemetry_by_path = {}
    for r in c.fetchall():
        telemetry_by_path[r[0]] = {
            "count": r[1],
            "avg_cpu": round(r[2] or 0, 1),
            "avg_wall": round(r[3] or 0, 1),
            "cpu_exceeded": r[4],
            "c4xx": r[5],
            "c5xx": r[6]
        }

    # 2. Scan all files in src/app
    routes_list = []

    # API routes
    for rpath in sorted(glob.glob("src/app/**/route.ts", recursive=True)):
        rel_path = rpath.replace("\\", "/")
        route_url = "/" + os.path.dirname(rel_path).replace("src/app/", "")
        
        with open(rpath, "r", encoding="utf-8") as f:
            code = f.read()

        routes_list.append({
            "type": "api",
            "file": rel_path,
            "url": route_url,
            "code": code
        })

    # Page routes
    for ppath in sorted(glob.glob("src/app/**/page.tsx", recursive=True)):
        rel_path = ppath.replace("\\", "/")
        sub = os.path.dirname(rel_path).replace("src/app", "").strip("/")
        route_url = "/" + sub if sub else "/"
        
        with open(ppath, "r", encoding="utf-8") as f:
            code = f.read()

        routes_list.append({
            "type": "page",
            "file": rel_path,
            "url": route_url,
            "code": code
        })

    print(f"Total routes discovered: {len(routes_list)}")
    return routes_list, telemetry_by_path

if __name__ == "__main__":
    analyze_all_routes()
