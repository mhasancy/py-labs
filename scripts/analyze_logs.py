import re
import json
import sqlite3
import os

sql_path = "tail-logger/pylabs-logs-export.sql"

# Let's import into an in-memory SQLite database to easily query and analyze
conn = sqlite3.connect(":memory:")
cursor = conn.cursor()

with open(sql_path, "r", encoding="utf-8") as f:
    sql_script = f.read()

cursor.executescript(sql_script)

cursor.execute("SELECT count(*) FROM req_log")
total_rows = cursor.fetchone()[0]

cursor.execute("SELECT min(ts), max(ts) FROM req_log")
min_ts, max_ts = cursor.fetchone()

cursor.execute("SELECT outcome, count(*) FROM req_log GROUP BY outcome ORDER BY count(*) DESC")
outcomes = cursor.fetchall()

cursor.execute("SELECT method, count(*) FROM req_log GROUP BY method ORDER BY count(*) DESC")
methods = cursor.fetchall()

cursor.execute("SELECT status, count(*) FROM req_log GROUP BY status ORDER BY count(*) DESC")
statuses = cursor.fetchall()

cursor.execute("SELECT count(*) FROM req_log WHERE error IS NOT NULL")
total_errors = cursor.fetchone()[0]

cursor.execute("SELECT error, count(*) FROM req_log WHERE error IS NOT NULL GROUP BY error ORDER BY count(*) DESC LIMIT 10")
top_errors = cursor.fetchall()

cursor.execute("SELECT path, count(*), avg(cpu_ms), avg(wall_ms), sum(case when error is not null then 1 else 0 end) FROM req_log WHERE path IS NOT NULL GROUP BY path ORDER BY count(*) DESC LIMIT 15")
top_paths = cursor.fetchall()

cursor.execute("SELECT avg(cpu_ms), avg(wall_ms) FROM req_log")
avg_cpu, avg_wall = cursor.fetchone()

print(json.dumps({
    "total_rows": total_rows,
    "min_ts": min_ts,
    "max_ts": max_ts,
    "avg_cpu": avg_cpu,
    "avg_wall": avg_wall,
    "outcomes": outcomes,
    "methods": methods,
    "statuses": statuses,
    "total_errors": total_errors,
    "top_errors": top_errors,
    "top_paths": top_paths
}, indent=2))
