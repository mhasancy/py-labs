import sqlite3
import json
import os
import sys
from datetime import datetime, timezone

def generate_dashboard():
    sql_path = "tail-logger/pylabs-logs-export.sql"
    output_html_path = "pylabs-logs.html"
    output_tail_path = "tail-logger/pylabs-logs.html"

    print("Loading SQL export into memory...")
    conn = sqlite3.connect(":memory:")
    with open(sql_path, "r", encoding="utf-8") as f:
        conn.executescript(f.read())

    cursor = conn.cursor()

    # 1. Basic aggregates
    cursor.execute("SELECT count(*) FROM req_log")
    total_count = cursor.fetchone()[0]

    cursor.execute("SELECT min(ts), max(ts) FROM req_log")
    min_ts, max_ts = cursor.fetchone()

    cursor.execute("SELECT avg(cpu_ms), avg(wall_ms) FROM req_log")
    avg_cpu, avg_wall = cursor.fetchone()

    cursor.execute("SELECT outcome, count(*) FROM req_log GROUP BY outcome ORDER BY count(*) DESC")
    outcome_counts = {r[0]: r[1] for r in cursor.fetchall()}

    cursor.execute("SELECT method, count(*) FROM req_log GROUP BY method ORDER BY count(*) DESC")
    method_counts = {str(r[0] or "CRON/NULL"): r[1] for r in cursor.fetchall()}

    cursor.execute("SELECT status, count(*) FROM req_log GROUP BY status ORDER BY count(*) DESC")
    status_counts = {str(r[0] if r[0] is not None else "NULL"): r[1] for r in cursor.fetchall()}

    # CPU percentiles
    cursor.execute("SELECT cpu_ms FROM req_log WHERE cpu_ms IS NOT NULL ORDER BY cpu_ms ASC")
    cpus = [r[0] for r in cursor.fetchall()]
    n_cpus = len(cpus)
    p50_cpu = cpus[int(n_cpus * 0.5)] if n_cpus else 0
    p90_cpu = cpus[int(n_cpus * 0.9)] if n_cpus else 0
    p95_cpu = cpus[int(n_cpus * 0.95)] if n_cpus else 0
    p99_cpu = cpus[int(n_cpus * 0.99)] if n_cpus else 0

    # Wall percentiles
    cursor.execute("SELECT wall_ms FROM req_log WHERE wall_ms IS NOT NULL ORDER BY wall_ms ASC")
    walls = [r[0] for r in cursor.fetchall()]
    n_walls = len(walls)
    p50_wall = walls[int(n_walls * 0.5)] if n_walls else 0
    p95_wall = walls[int(n_walls * 0.95)] if n_walls else 0
    p99_wall = walls[int(n_walls * 0.99)] if n_walls else 0

    # Hourly distribution
    cursor.execute("""
        SELECT (ts / 3600000) * 3600000 as hour_ts,
               count(*) as total,
               sum(case when outcome = 'ok' then 1 else 0 end) as ok_cnt,
               sum(case when outcome = 'exceededCpu' then 1 else 0 end) as cpu_cnt,
               sum(case when status >= 400 and status < 500 then 1 else 0 end) as c4xx,
               sum(case when status >= 500 then 1 else 0 end) as c5xx,
               avg(cpu_ms) as avg_cpu
        FROM req_log
        GROUP BY hour_ts
        ORDER BY hour_ts ASC
    """)
    hourly_data = [
        {
            "ts": r[0],
            "total": r[1],
            "ok": r[2],
            "exceededCpu": r[3],
            "c4xx": r[4],
            "c5xx": r[5],
            "avg_cpu": round(r[6] or 0, 1)
        }
        for r in cursor.fetchall()
    ]

    # Top 15 paths by volume
    cursor.execute("""
        SELECT path, count(*), avg(cpu_ms), avg(wall_ms),
               sum(case when outcome = 'exceededCpu' then 1 else 0 end),
               sum(case when error is not null then 1 else 0 end)
        FROM req_log
        WHERE path IS NOT NULL
        GROUP BY path
        ORDER BY count(*) DESC
        LIMIT 15
    """)
    top_volume_paths = [
        {
            "path": r[0],
            "count": r[1],
            "avg_cpu": round(r[2] or 0, 1),
            "avg_wall": round(r[3] or 0, 1),
            "cpu_exceeded": r[4],
            "errors": r[5]
        }
        for r in cursor.fetchall()
    ]

    # Top 15 paths with CPU limit exceeded
    cursor.execute("""
        SELECT path, count(*), avg(cpu_ms), avg(wall_ms)
        FROM req_log
        WHERE outcome = 'exceededCpu'
        GROUP BY path
        ORDER BY count(*) DESC
        LIMIT 15
    """)
    top_cpu_exceeded_paths = [
        {
            "path": r[0] or "(cron/null)",
            "count": r[1],
            "avg_cpu": round(r[2] or 0, 1),
            "avg_wall": round(r[3] or 0, 1)
        }
        for r in cursor.fetchall()
    ]

    # Top errors
    cursor.execute("""
        SELECT error, count(*)
        FROM req_log
        WHERE error IS NOT NULL
        GROUP BY error
        ORDER BY count(*) DESC
    """)
    error_summary = [{"error": r[0], "count": r[1]} for r in cursor.fetchall()]

    # Raw logs (ordered by ts DESC)
    cursor.execute("SELECT ts, outcome, method, path, status, cpu_ms, wall_ms, error FROM req_log ORDER BY ts DESC")
    raw_logs = cursor.fetchall()

    print(f"Total rows fetched: {len(raw_logs)}")

    summary_data = {
        "database": {
            "name": "pylabs-logs",
            "id": "a897245d-59c1-4e15-8f7e-f84d0b8bc7d7",
            "total_rows": total_count,
            "min_ts": min_ts,
            "max_ts": max_ts,
            "avg_cpu": round(avg_cpu or 0, 2),
            "avg_wall": round(avg_wall or 0, 2),
            "p50_cpu": p50_cpu,
            "p90_cpu": p90_cpu,
            "p95_cpu": p95_cpu,
            "p99_cpu": p99_cpu,
            "p50_wall": p50_wall,
            "p95_wall": p95_wall,
            "p99_wall": p99_wall,
        },
        "outcomes": outcome_counts,
        "methods": method_counts,
        "statuses": status_counts,
        "hourly": hourly_data,
        "top_volume_paths": top_volume_paths,
        "top_cpu_exceeded_paths": top_cpu_exceeded_paths,
        "errors": error_summary,
    }

    # Now build the HTML template
    summary_json_str = json.dumps(summary_data)
    raw_logs_json_str = json.dumps(raw_logs, separators=(',', ':'))

    html_content = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>PyLabs • Cloudflare D1 Logs Explorer (a897245d-59c1-4e15-8f7e-f84d0b8bc7d7)</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>
:root {{
  --bg-main: #090d16;
  --bg-card: #111726;
  --bg-card-hover: #172033;
  --bg-surface: #1e293b;
  --border-subtle: #1e293b;
  --border-focus: #3b82f6;
  --text-main: #f8fafc;
  --text-muted: #94a3b8;
  --text-dim: #64748b;
  --accent-primary: #3b82f6;
  --accent-purple: #8b5cf6;
  --accent-pink: #ec4899;
  --accent-emerald: #10b981;
  --accent-amber: #f59e0b;
  --accent-rose: #ef4444;
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 14px;
}}

* {{
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}}

body {{
  background-color: var(--bg-main);
  color: var(--text-main);
  font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
  line-height: 1.5;
  min-height: 100vh;
  padding: 24px;
  -webkit-font-smoothing: antialiased;
}}

code, pre, .mono {{
  font-family: 'JetBrains Mono', monospace;
}}

/* Header Banner */
.header {{
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-bottom: 24px;
}}

.header-top {{
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}}

.title-group {{
  display: flex;
  align-items: center;
  gap: 14px;
}}

.logo-badge {{
  width: 44px;
  height: 44px;
  background: linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%);
  border-radius: var(--radius-md);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 20px rgba(59, 130, 246, 0.35);
}}

.logo-badge svg {{
  width: 26px;
  height: 26px;
  fill: white;
}}

.title-text h1 {{
  font-size: 22px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: #fff;
  display: flex;
  align-items: center;
  gap: 10px;
}}

.title-text p {{
  font-size: 13px;
  color: var(--text-muted);
  display: flex;
  align-items: center;
  gap: 8px;
}}

.db-badge {{
  background: rgba(59, 130, 246, 0.15);
  color: #93c5fd;
  border: 1px solid rgba(59, 130, 246, 0.3);
  padding: 2px 8px;
  border-radius: 9999px;
  font-size: 11px;
  font-weight: 600;
}}

.header-actions {{
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}}

.btn {{
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  font-size: 13px;
  font-weight: 600;
  border-radius: var(--radius-sm);
  cursor: pointer;
  border: 1px solid transparent;
  transition: all 0.15s ease;
  background: var(--bg-card);
  color: var(--text-main);
}}

.btn:hover {{
  background: var(--bg-card-hover);
  border-color: var(--border-subtle);
}}

.btn-primary {{
  background: #2563eb;
  color: white;
}}

.btn-primary:hover {{
  background: #1d4ed8;
}}

/* Stat Cards */
.stats-grid {{
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 14px;
  margin-bottom: 24px;
}}

.stat-card {{
  background: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  padding: 16px;
  position: relative;
  overflow: hidden;
  transition: transform 0.15s ease, border-color 0.15s ease;
}}

.stat-card:hover {{
  transform: translateY(-2px);
  border-color: #334155;
}}

.stat-card::before {{
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: var(--card-color, #3b82f6);
}}

.stat-label {{
  font-size: 12px;
  color: var(--text-muted);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  margin-bottom: 6px;
}}

.stat-value {{
  font-size: 26px;
  font-weight: 800;
  letter-spacing: -0.03em;
  color: #fff;
  display: flex;
  align-items: baseline;
  gap: 6px;
}}

.stat-sub {{
  font-size: 12px;
  color: var(--text-dim);
  font-weight: 500;
  margin-top: 4px;
}}

/* Analytics Charts Section */
.charts-grid {{
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 16px;
  margin-bottom: 24px;
}}

@media (max-width: 1024px) {{
  .charts-grid {{
    grid-template-columns: 1fr;
  }}
}}

.card {{
  background: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  padding: 18px;
}}

.card-header {{
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}}

.card-title {{
  font-size: 15px;
  font-weight: 700;
  color: #fff;
  display: flex;
  align-items: center;
  gap: 8px;
}}

.card-subtitle {{
  font-size: 12px;
  color: var(--text-muted);
}}

/* Timeline chart */
.timeline-container {{
  position: relative;
  width: 100%;
  height: 220px;
  background: #0d121f;
  border-radius: var(--radius-sm);
  border: 1px solid rgba(255, 255, 255, 0.05);
  padding: 12px;
  display: flex;
  flex-direction: column;
}}

.timeline-canvas {{
  width: 100%;
  height: 180px;
  cursor: crosshair;
}}

.timeline-tooltip {{
  position: absolute;
  pointer-events: none;
  background: rgba(15, 23, 42, 0.95);
  border: 1px solid #334155;
  border-radius: 6px;
  padding: 8px 12px;
  font-size: 11px;
  color: #f8fafc;
  display: none;
  z-index: 50;
  backdrop-filter: blur(8px);
  box-shadow: 0 10px 25px rgba(0,0,0,0.5);
}}

/* Progress / Distribution bars */
.distribution-row {{
  margin-bottom: 12px;
}}

.dist-meta {{
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  margin-bottom: 4px;
}}

.dist-bar-track {{
  height: 8px;
  background: var(--bg-surface);
  border-radius: 9999px;
  overflow: hidden;
}}

.dist-bar-fill {{
  height: 100%;
  border-radius: 9999px;
}}

/* Top paths grid */
.top-paths-grid {{
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  margin-bottom: 24px;
}}

@media (max-width: 900px) {{
  .top-paths-grid {{
    grid-template-columns: 1fr;
  }}
}}

.rank-item {{
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
  border-radius: var(--radius-sm);
  font-size: 12px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
  cursor: pointer;
  transition: background 0.12s ease;
}}

.rank-item:hover {{
  background: rgba(255, 255, 255, 0.03);
}}

.rank-path {{
  color: #93c5fd;
  max-width: 300px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}}

/* Filters Bar */
.filter-card {{
  background: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  padding: 16px;
  margin-bottom: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}}

.filters-row {{
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}}

.search-box {{
  flex: 1;
  min-width: 250px;
  position: relative;
}}

.search-box input {{
  width: 100%;
  background: var(--bg-surface);
  border: 1px solid #334155;
  border-radius: var(--radius-sm);
  padding: 9px 12px 9px 36px;
  color: #fff;
  font-size: 13px;
  outline: none;
  transition: border-color 0.15s ease;
}}

.search-box input:focus {{
  border-color: var(--accent-primary);
}}

.search-box svg {{
  position: absolute;
  left: 10px;
  top: 50%;
  transform: translateY(-50%);
  width: 16px;
  height: 16px;
  stroke: var(--text-muted);
}}

.select-filter {{
  background: var(--bg-surface);
  border: 1px solid #334155;
  border-radius: var(--radius-sm);
  color: #fff;
  padding: 8px 12px;
  font-size: 13px;
  outline: none;
  cursor: pointer;
}}

.chips-row {{
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}}

.chip {{
  padding: 5px 12px;
  border-radius: 9999px;
  font-size: 12px;
  font-weight: 600;
  background: var(--bg-surface);
  color: var(--text-muted);
  cursor: pointer;
  border: 1px solid transparent;
  transition: all 0.15s ease;
  user-select: none;
}}

.chip:hover {{
  color: #fff;
  border-color: #475569;
}}

.chip.active {{
  background: #1e3a8a;
  color: #bfdbfe;
  border-color: #3b82f6;
}}

/* Log Table */
.table-card {{
  background: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  overflow: hidden;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
}}

.table-header-info {{
  padding: 14px 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--border-subtle);
  background: #0f1523;
}}

.table-stats-count {{
  font-size: 13px;
  color: var(--text-muted);
  font-weight: 500;
}}

.table-stats-count strong {{
  color: #fff;
}}

.table-container {{
  overflow-x: auto;
  max-height: 720px;
  position: relative;
}}

table {{
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
  text-align: left;
}}

th {{
  background: #0c101a;
  color: var(--text-dim);
  font-weight: 700;
  text-transform: uppercase;
  font-size: 11px;
  letter-spacing: 0.05em;
  padding: 10px 14px;
  position: sticky;
  top: 0;
  z-index: 10;
  border-bottom: 1px solid var(--border-subtle);
  user-select: none;
  cursor: pointer;
}}

th:hover {{
  color: #fff;
}}

td {{
  padding: 10px 14px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
  white-space: nowrap;
}}

tbody tr {{
  cursor: pointer;
  transition: background 0.12s ease;
}}

tbody tr:hover {{
  background: var(--bg-card-hover);
}}

/* Badges */
.badge {{
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 600;
}}

.badge-outcome-ok {{
  background: rgba(16, 185, 129, 0.15);
  color: #34d399;
  border: 1px solid rgba(16, 185, 129, 0.3);
}}

.badge-outcome-exceededCpu {{
  background: rgba(239, 68, 68, 0.2);
  color: #f87171;
  border: 1px solid rgba(239, 68, 68, 0.4);
}}

.badge-outcome-canceled {{
  background: rgba(245, 158, 11, 0.2);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.4);
}}

.badge-method-get {{
  background: rgba(59, 130, 246, 0.15);
  color: #60a5fa;
}}

.badge-method-post {{
  background: rgba(139, 92, 246, 0.2);
  color: #a78bfa;
}}

.badge-method-head {{
  background: rgba(148, 163, 184, 0.15);
  color: #cbd5e1;
}}

.badge-method-null {{
  background: rgba(245, 158, 11, 0.15);
  color: #fcd34d;
}}

.badge-status-2xx {{
  color: #34d399;
  font-weight: 700;
}}

.badge-status-3xx {{
  color: #38bdf8;
  font-weight: 700;
}}

.badge-status-4xx {{
  color: #fbbf24;
  font-weight: 700;
}}

.badge-status-5xx {{
  color: #f87171;
  font-weight: 700;
}}

/* Latency mini-bar */
.latency-cell {{
  display: flex;
  align-items: center;
  gap: 8px;
}}

.latency-meter {{
  width: 50px;
  height: 5px;
  background: rgba(255, 255, 255, 0.08);
  border-radius: 9999px;
  overflow: hidden;
}}

.latency-meter-fill {{
  height: 100%;
  border-radius: 9999px;
}}

/* Pagination controls */
.pagination-bar {{
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 18px;
  background: #0f1523;
  border-top: 1px solid var(--border-subtle);
  font-size: 13px;
  flex-wrap: wrap;
  gap: 12px;
}}

.page-buttons {{
  display: flex;
  align-items: center;
  gap: 6px;
}}

.page-btn {{
  padding: 6px 12px;
  background: var(--bg-surface);
  border: 1px solid #334155;
  border-radius: 4px;
  color: var(--text-main);
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
}}

.page-btn:disabled {{
  opacity: 0.4;
  cursor: not-allowed;
}}

.page-btn:hover:not(:disabled) {{
  background: var(--bg-card-hover);
  border-color: #475569;
}}

/* Inspector Slide-over Drawer */
.drawer-backdrop {{
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.65);
  backdrop-filter: blur(4px);
  z-index: 100;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s ease;
}}

.drawer-backdrop.open {{
  opacity: 1;
  pointer-events: auto;
}}

.drawer {{
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  width: 560px;
  max-width: 90vw;
  background: #0f172a;
  border-left: 1px solid #334155;
  z-index: 101;
  display: flex;
  flex-direction: column;
  transform: translateX(100%);
  transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
  box-shadow: -10px 0 40px rgba(0, 0, 0, 0.6);
}}

.drawer.open {{
  transform: translateX(0);
}}

.drawer-header {{
  padding: 18px 22px;
  border-bottom: 1px solid #334155;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #0b1120;
}}

.drawer-title {{
  font-size: 16px;
  font-weight: 700;
  color: #fff;
}}

.drawer-close {{
  background: transparent;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  font-size: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
}}

.drawer-body {{
  padding: 22px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 18px;
}}

.detail-item {{
  display: flex;
  flex-direction: column;
  gap: 4px;
}}

.detail-label {{
  font-size: 11px;
  text-transform: uppercase;
  color: var(--text-dim);
  font-weight: 700;
  letter-spacing: 0.05em;
}}

.detail-value {{
  font-size: 13.5px;
  color: #fff;
  word-break: break-all;
}}

.detail-box {{
  background: #090e17;
  border: 1px solid #1e293b;
  border-radius: var(--radius-sm);
  padding: 12px;
  font-size: 12.5px;
  overflow-x: auto;
}}

/* Toast message */
.toast {{
  position: fixed;
  bottom: 24px;
  right: 24px;
  background: #1e293b;
  border: 1px solid #3b82f6;
  color: #fff;
  padding: 10px 18px;
  border-radius: 8px;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.5);
  font-size: 13px;
  font-weight: 600;
  transform: translateY(100px);
  opacity: 0;
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  z-index: 200;
}}

.toast.show {{
  transform: translateY(0);
  opacity: 1;
}}
</style>
</head>
<body>

<div class="header">
  <div class="header-top">
    <div class="title-group">
      <div class="logo-badge">
        <svg viewBox="0 0 24 24"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 14l-5-5 1.41-1.41L12 14.17l7.59-7.59L21 8l-9 9z"/></svg>
      </div>
      <div class="title-text">
        <h1>PyLabs • Cloudflare D1 Tail Logger</h1>
        <p>
          <span>D1 Database: <strong>pylabs-logs</strong></span>
          <span class="db-badge mono">ID: a897245d-59c1-4e15-8f7e-f84d0b8bc7d7</span>
          <span class="db-badge">Production Tail Worker</span>
        </p>
      </div>
    </div>
    <div class="header-actions">
      <button class="btn" onclick="exportData('csv')">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        Export Filtered CSV
      </button>
      <button class="btn" onclick="exportData('json')">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        Export JSON
      </button>
      <button class="btn btn-primary" onclick="resetAllFilters()">Reset Filters</button>
    </div>
  </div>
</div>

<!-- Stat Cards -->
<div class="stats-grid">
  <div class="stat-card" style="--card-color: #3b82f6;">
    <div class="stat-label">Total Invocations</div>
    <div class="stat-value mono">{total_count:,}</div>
    <div class="stat-sub">From Oct 1 to Oct 9, 2026</div>
  </div>
  <div class="stat-card" style="--card-color: #10b981;">
    <div class="stat-label">OK Invocations</div>
    <div class="stat-value mono">{outcome_counts.get('ok', 0):,}</div>
    <div class="stat-sub">{round(outcome_counts.get('ok', 0) / total_count * 100, 2)}% successful runs</div>
  </div>
  <div class="stat-card" style="--card-color: #ef4444;">
    <div class="stat-label">CPU Limit Exceeded</div>
    <div class="stat-value mono" style="color: #f87171;">{outcome_counts.get('exceededCpu', 0):,}</div>
    <div class="stat-sub">{round(outcome_counts.get('exceededCpu', 0) / total_count * 100, 2)}% workers timed out</div>
  </div>
  <div class="stat-card" style="--card-color: #f59e0b;">
    <div class="stat-label">Client 4xx Errors</div>
    <div class="stat-value mono" style="color: #fbbf24;">{status_counts.get('404', 0) + status_counts.get('400', 0) + status_counts.get('403', 0):,}</div>
    <div class="stat-sub">{status_counts.get('404', 0):,} 404 Not Found</div>
  </div>
  <div class="stat-card" style="--card-color: #ec4899;">
    <div class="stat-label">Server 5xx Errors</div>
    <div class="stat-value mono" style="color: #f472b6;">{status_counts.get('503', 0) + status_counts.get('500', 0):,}</div>
    <div class="stat-sub">{status_counts.get('503', 0):,} 503 Service Unavailable</div>
  </div>
  <div class="stat-card" style="--card-color: #8b5cf6;">
    <div class="stat-label">Worker CPU Latency</div>
    <div class="stat-value mono">{p50_cpu}<span style="font-size: 14px; color: var(--text-muted); font-weight: 500;">ms (p50)</span></div>
    <div class="stat-sub">p95: {p95_cpu}ms | p99: {p99_cpu}ms</div>
  </div>
  <div class="stat-card" style="--card-color: #06b6d4;">
    <div class="stat-label">Worker Wall Time</div>
    <div class="stat-value mono">{p50_wall}<span style="font-size: 14px; color: var(--text-muted); font-weight: 500;">ms (p50)</span></div>
    <div class="stat-sub">p95: {p95_wall}ms | Avg: {round(avg_wall, 1)}ms</div>
  </div>
</div>

<!-- Charts Section -->
<div class="charts-grid">
  <!-- Hourly Timeline -->
  <div class="card">
    <div class="card-header">
      <div>
        <div class="card-title">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" stroke-width="2"><path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/></svg>
          Invocation Volume & Failures Timeline (184 Hours Tracked)
        </div>
        <div class="card-subtitle">Hover to inspect hour stats. Click a bar to filter table to that specific hour.</div>
      </div>
      <div style="font-size: 11px; display: flex; gap: 12px; font-weight: 600;">
        <span style="color: #3b82f6;">■ OK</span>
        <span style="color: #ef4444;">■ CPU Exceeded</span>
        <span style="color: #f59e0b;">■ 4xx / 5xx</span>
      </div>
    </div>
    <div class="timeline-container" id="timelineContainer">
      <canvas class="timeline-canvas" id="timelineCanvas"></canvas>
      <div class="timeline-tooltip" id="timelineTooltip"></div>
    </div>
  </div>

  <!-- Status & Outcomes Distribution -->
  <div class="card">
    <div class="card-header">
      <div>
        <div class="card-title">Outcomes & Status Codes</div>
        <div class="card-subtitle">Breakdown across 52,684 invocations</div>
      </div>
    </div>
    <div style="display: flex; flex-direction: column; gap: 14px;">
      <div>
        <div style="font-size: 11px; font-weight: 700; color: var(--text-dim); text-transform: uppercase; margin-bottom: 8px;">Worker Outcomes</div>
        <div class="distribution-row">
          <div class="dist-meta">
            <span>ok</span>
            <span class="mono">51,040 (96.88%)</span>
          </div>
          <div class="dist-bar-track">
            <div class="dist-bar-fill" style="width: 96.88%; background: #10b981;"></div>
          </div>
        </div>
        <div class="distribution-row">
          <div class="dist-meta">
            <span style="color: #f87171;">exceededCpu</span>
            <span class="mono" style="color: #f87171;">1,603 (3.04%)</span>
          </div>
          <div class="dist-bar-track">
            <div class="dist-bar-fill" style="width: 3.04%; background: #ef4444;"></div>
          </div>
        </div>
        <div class="distribution-row">
          <div class="dist-meta">
            <span style="color: #fbbf24;">canceled</span>
            <span class="mono" style="color: #fbbf24;">41 (0.08%)</span>
          </div>
          <div class="dist-bar-track">
            <div class="dist-bar-fill" style="width: 1%; background: #f59e0b;"></div>
          </div>
        </div>
      </div>

      <div>
        <div style="font-size: 11px; font-weight: 700; color: var(--text-dim); text-transform: uppercase; margin-bottom: 8px;">Top Status Codes</div>
        <div style="display: flex; flex-wrap: wrap; gap: 6px;">
          <span class="badge badge-status-2xx" style="background: rgba(16, 185, 129, 0.15); padding: 4px 8px;">200 OK: 45,376</span>
          <span class="badge badge-status-4xx" style="background: rgba(245, 158, 11, 0.15); padding: 4px 8px;">404 Not Found: 4,909</span>
          <span class="badge badge-status-5xx" style="background: rgba(239, 68, 68, 0.15); padding: 4px 8px;">503 CPU Limit: 1,583</span>
          <span class="badge" style="background: rgba(148, 163, 184, 0.15); color: #cbd5e1; padding: 4px 8px;">308/307 Redirects: 425</span>
          <span class="badge badge-status-5xx" style="background: rgba(239, 68, 68, 0.2); padding: 4px 8px;">500 Error: 25</span>
        </div>
      </div>
    </div>
  </div>
</div>

<!-- Top Endpoints and CPU Exceeded Hotspots -->
<div class="top-paths-grid">
  <!-- Top 15 paths by volume -->
  <div class="card">
    <div class="card-header">
      <div>
        <div class="card-title">Top Endpoints by Traffic</div>
        <div class="card-subtitle">Click to filter table by endpoint</div>
      </div>
    </div>
    <div id="topVolumeContainer">
      <!-- Populated by JS -->
    </div>
  </div>

  <!-- Top 15 paths hitting CPU limit -->
  <div class="card">
    <div class="card-header">
      <div>
        <div class="card-title" style="color: #f87171;">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2"><path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>
          CPU Limit Exceeded Hotspots
        </div>
        <div class="card-subtitle">Endpoints that exceeded Worker CPU budget</div>
      </div>
    </div>
    <div id="topCpuExceededContainer">
      <!-- Populated by JS -->
    </div>
  </div>
</div>

<!-- Filters Bar -->
<div class="filter-card">
  <div class="filters-row">
    <div class="search-box">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
      <input type="text" id="searchInput" placeholder="Search paths, errors, status, methods (e.g. /playground, exceededCpu, 404)..." oninput="handleSearchInput()">
    </div>
    <select class="select-filter" id="outcomeFilter" onchange="applyFilters()">
      <option value="">All Outcomes</option>
      <option value="ok">ok (51,040)</option>
      <option value="exceededCpu">exceededCpu (1,603)</option>
      <option value="canceled">canceled (41)</option>
    </select>
    <select class="select-filter" id="methodFilter" onchange="applyFilters()">
      <option value="">All Methods</option>
      <option value="GET">GET</option>
      <option value="POST">POST</option>
      <option value="HEAD">HEAD</option>
      <option value="CRON">CRON / NULL</option>
    </select>
    <select class="select-filter" id="statusFilter" onchange="applyFilters()">
      <option value="">All Statuses</option>
      <option value="200">200 OK</option>
      <option value="404">404 Not Found</option>
      <option value="503">503 Service Unavailable</option>
      <option value="500">500 Server Error</option>
      <option value="308">308 Permanent Redirect</option>
      <option value="307">307 Temporary Redirect</option>
      <option value="4xx">All 4xx Errors</option>
      <option value="5xx">All 5xx Errors</option>
    </select>
    <select class="select-filter" id="cpuFilter" onchange="applyFilters()">
      <option value="0">Any CPU Duration</option>
      <option value="50">&gt; 50 ms</option>
      <option value="100">&gt; 100 ms</option>
      <option value="500">&gt; 500 ms (Slow)</option>
      <option value="1000">&gt; 1,000 ms (Very Slow)</option>
    </select>
  </div>

  <div class="chips-row">
    <div class="chip active" onclick="setQuickFilter('all', this)">All Logs (52,684)</div>
    <div class="chip" onclick="setQuickFilter('errors', this)">Errors Only (1,618)</div>
    <div class="chip" onclick="setQuickFilter('cpu_exceeded', this)">exceededCpu (1,603)</div>
    <div class="chip" onclick="setQuickFilter('404', this)">404 Not Found (4,909)</div>
    <div class="chip" onclick="setQuickFilter('post', this)">POST Requests (3,624)</div>
    <div class="chip" onclick="setQuickFilter('cron', this)">Cron Invocations (249)</div>
    <div class="chip" onclick="setQuickFilter('slow', this)">Slow &gt; 500ms CPU</div>
  </div>
</div>

<!-- Logs Table -->
<div class="table-card">
  <div class="table-header-info">
    <div class="table-stats-count" id="tableStatsText">
      Showing <strong>0</strong> to <strong>0</strong> of <strong>52,684</strong> logs
    </div>
    <div style="display: flex; align-items: center; gap: 8px;">
      <span style="font-size: 12px; color: var(--text-dim);">Rows per page:</span>
      <select class="select-filter" id="pageSizeSelect" style="padding: 4px 8px; font-size: 12px;" onchange="changePageSize(this.value)">
        <option value="50">50</option>
        <option value="100" selected>100</option>
        <option value="250">250</option>
        <option value="500">500</option>
        <option value="1000">1000</option>
      </select>
    </div>
  </div>

  <div class="table-container">
    <table>
      <thead>
        <tr>
          <th onclick="toggleSort('ts')">Timestamp (UTC) <span id="sort_ts">▼</span></th>
          <th onclick="toggleSort('outcome')">Outcome <span id="sort_outcome"></span></th>
          <th onclick="toggleSort('method')">Method <span id="sort_method"></span></th>
          <th onclick="toggleSort('path')">Path <span id="sort_path"></span></th>
          <th onclick="toggleSort('status')">Status <span id="sort_status"></span></th>
          <th onclick="toggleSort('cpu')">CPU Time <span id="sort_cpu"></span></th>
          <th onclick="toggleSort('wall')">Wall Time <span id="sort_wall"></span></th>
          <th>Error Preview</th>
        </tr>
      </thead>
      <tbody id="logsTableBody">
        <!-- Rendered by JS -->
      </tbody>
    </table>
  </div>

  <div class="pagination-bar">
    <div style="font-size: 12px; color: var(--text-dim);" id="pageSummaryText">Page 1 of 527</div>
    <div class="page-buttons">
      <button class="page-btn" id="btnFirst" onclick="goToPage(1)">« First</button>
      <button class="page-btn" id="btnPrev" onclick="goToPage(currentPage - 1)">‹ Prev</button>
      <span style="padding: 0 8px; font-size: 12px; color: #fff; font-weight: 600;" id="pageIndicator">1</span>
      <button class="page-btn" id="btnNext" onclick="goToPage(currentPage + 1)">Next ›</button>
      <button class="page-btn" id="btnLast" onclick="goToPage(totalPages)">Last »</button>
    </div>
  </div>
</div>

<!-- Slide-over Inspector Drawer -->
<div class="drawer-backdrop" id="drawerBackdrop" onclick="closeDrawer()"></div>
<div class="drawer" id="drawer">
  <div class="drawer-header">
    <div class="drawer-title">Log Invocation Inspector</div>
    <button class="drawer-close" onclick="closeDrawer()">&times;</button>
  </div>
  <div class="drawer-body" id="drawerBody">
    <!-- Populated on click -->
  </div>
</div>

<!-- Toast notification -->
<div class="toast" id="toastMessage">Copied to clipboard!</div>

<script>
// Embedded Data
const SUMMARY = {summary_json_str};
const RAW_LOGS = {raw_logs_json_str};

// State
let filteredIndices = [];
let currentPage = 1;
let pageSize = 100;
let totalPages = 1;
let sortField = 'ts';
let sortDirection = 'desc'; // 'asc' or 'desc'
let currentSearch = '';
let activeQuickFilter = 'all';

// Initialize
window.addEventListener('DOMContentLoaded', () => {{
  // Index array [0, 1, ..., len-1]
  filteredIndices = new Array(RAW_LOGS.length);
  for (let i = 0; i < RAW_LOGS.length; i++) filteredIndices[i] = i;

  initTopPaths();
  initTimelineChart();
  updateTable();
}});

// Render Top Paths Containers
function initTopPaths() {{
  const volContainer = document.getElementById('topVolumeContainer');
  volContainer.innerHTML = SUMMARY.top_volume_paths.map(p => `
    <div class="rank-item" onclick="filterByPath('${{p.path}}')">
      <span class="rank-path mono">${{p.path}}</span>
      <div style="display: flex; align-items: center; gap: 10px;">
        <span class="mono" style="color: var(--text-muted); font-size: 11px;">avg ${{p.avg_cpu}}ms</span>
        <span class="badge" style="background: rgba(59, 130, 246, 0.2); color: #93c5fd;">${{p.count.toLocaleString()}}</span>
      </div>
    </div>
  `).join('');

  const cpuContainer = document.getElementById('topCpuExceededContainer');
  cpuContainer.innerHTML = SUMMARY.top_cpu_exceeded_paths.map(p => `
    <div class="rank-item" onclick="filterByCpuPath('${{p.path}}')">
      <span class="rank-path mono" style="color: #fca5a5;">${{p.path}}</span>
      <div style="display: flex; align-items: center; gap: 10px;">
        <span class="mono" style="color: #f87171; font-size: 11px;">${{p.avg_cpu}}ms</span>
        <span class="badge badge-outcome-exceededCpu">${{p.count.toLocaleString()}} hits</span>
      </div>
    </div>
  `).join('');
}}

function filterByPath(path) {{
  document.getElementById('searchInput').value = path;
  applyFilters();
}}

function filterByCpuPath(path) {{
  document.getElementById('searchInput').value = path === '(cron/null)' ? '' : path;
  document.getElementById('outcomeFilter').value = 'exceededCpu';
  applyFilters();
}}

// Canvas Timeline Chart
function initTimelineChart() {{
  const canvas = document.getElementById('timelineCanvas');
  const ctx = canvas.getContext('2d');
  const tooltip = document.getElementById('timelineTooltip');
  const container = document.getElementById('timelineContainer');

  const hourly = SUMMARY.hourly;
  if (!hourly.length) return;

  function resizeCanvas() {{
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * window.devicePixelRatio;
    canvas.height = rect.height * window.devicePixelRatio;
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    drawChart();
  }}

  let maxTotal = 0;
  for (const h of hourly) {{
    if (h.total > maxTotal) maxTotal = h.total;
  }}
  if (maxTotal === 0) maxTotal = 1;

  function drawChart(hoverIdx = -1) {{
    const w = canvas.width / window.devicePixelRatio;
    const h = canvas.height / window.devicePixelRatio;
    ctx.clearRect(0, 0, w, h);

    const paddingBottom = 24;
    const chartHeight = h - paddingBottom;
    const n = hourly.length;
    const barWidth = Math.max(2, (w / n) - 1);

    // Draw baseline
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, chartHeight);
    ctx.lineTo(w, chartHeight);
    ctx.stroke();

    for (let i = 0; i < n; i++) {{
      const d = hourly[i];
      const x = (i / n) * w;
      const barH = (d.total / maxTotal) * (chartHeight - 10);
      const y = chartHeight - barH;

      // Segments
      const okH = (d.ok / d.total) * barH;
      const cpuH = (d.exceededCpu / d.total) * barH;
      const errH = barH - okH - cpuH;

      const isHover = (i === hoverIdx);

      // OK bar
      ctx.fillStyle = isHover ? '#60a5fa' : '#3b82f6';
      ctx.fillRect(x, chartHeight - okH, barWidth, okH);

      // CPU exceeded bar
      if (cpuH > 0) {{
        ctx.fillStyle = isHover ? '#f87171' : '#ef4444';
        ctx.fillRect(x, chartHeight - okH - cpuH, barWidth, cpuH);
      }}

      // Errors bar
      if (errH > 0) {{
        ctx.fillStyle = isHover ? '#fbbf24' : '#f59e0b';
        ctx.fillRect(x, y, barWidth, errH);
      }}

      // Highlight line on hover
      if (isHover) {{
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x - 1, y - 2, barWidth + 2, barH + 4);
      }}
    }}

    // Time labels at start, middle, end
    ctx.fillStyle = '#64748b';
    ctx.font = '10px monospace';
    const firstDate = new Date(hourly[0].ts).toLocaleDateString([], {{month:'short', day:'numeric'}});
    const midDate = new Date(hourly[Math.floor(n/2)].ts).toLocaleDateString([], {{month:'short', day:'numeric'}});
    const lastDate = new Date(hourly[n-1].ts).toLocaleDateString([], {{month:'short', day:'numeric'}});
    ctx.fillText(firstDate, 4, h - 6);
    ctx.fillText(midDate, w / 2 - 20, h - 6);
    ctx.fillText(lastDate, w - 50, h - 6);
  }}

  canvas.addEventListener('mousemove', (e) => {{
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const w = rect.width;
    const n = hourly.length;
    const idx = Math.min(n - 1, Math.max(0, Math.floor((x / w) * n)));

    drawChart(idx);

    const h = hourly[idx];
    const dStr = new Date(h.ts).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
    tooltip.style.display = 'block';
    tooltip.style.left = Math.min(rect.width - 200, Math.max(10, x - 80)) + 'px';
    tooltip.style.top = '10px';
    tooltip.innerHTML = `
      <div style="font-weight: 700; margin-bottom: 4px;">${{dStr}}</div>
      <div>Total: <strong>${{h.total.toLocaleString()}}</strong></div>
      <div style="color: #60a5fa;">OK: ${{h.ok.toLocaleString()}}</div>
      <div style="color: #f87171;">exceededCpu: ${{h.exceededCpu.toLocaleString()}}</div>
      <div style="color: #fbbf24;">4xx/5xx: ${{(h.c4xx + h.c5xx).toLocaleString()}}</div>
      <div style="color: #94a3b8; font-size: 10px; margin-top: 4px;">Avg CPU: ${{h.avg_cpu}}ms (Click to filter)</div>
    `;
  }});

  canvas.addEventListener('mouseleave', () => {{
    tooltip.style.display = 'none';
    drawChart(-1);
  }});

  canvas.addEventListener('click', (e) => {{
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const n = hourly.length;
    const idx = Math.min(n - 1, Math.max(0, Math.floor((x / rect.width) * n)));
    const targetHour = hourly[idx].ts;
    filterByHour(targetHour);
  }});

  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();
}}

function filterByHour(hourTs) {{
  const startTs = hourTs;
  const endTs = hourTs + 3600000;
  
  // Custom filter on ts
  const outcomeVal = document.getElementById('outcomeFilter').value;
  const methodVal = document.getElementById('methodFilter').value;
  const statusVal = document.getElementById('statusFilter').value;
  const cpuMin = parseInt(document.getElementById('cpuFilter').value, 10) || 0;
  const search = document.getElementById('searchInput').value.trim().toLowerCase();

  const newIndices = [];
  for (let i = 0; i < RAW_LOGS.length; i++) {{
    const row = RAW_LOGS[i];
    const ts = row[0];
    if (ts < startTs || ts >= endTs) continue;
    if (outcomeVal && row[1] !== outcomeVal) continue;
    if (methodVal && (row[2] || 'CRON') !== methodVal) continue;
    if (statusVal && !matchStatus(row[4], statusVal)) continue;
    if (cpuMin > 0 && (row[5] || 0) < cpuMin) continue;
    if (search && !matchSearch(row, search)) continue;
    newIndices.push(i);
  }}
  filteredIndices = newIndices;
  currentPage = 1;
  updateTable();
  showToast(`Filtered to hour ${{new Date(hourTs).toISOString().slice(0, 16)}} UTC (${{filteredIndices.length.toLocaleString()}} logs)`);
}}

// Filtering
let searchTimeout = null;
function handleSearchInput() {{
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => {{
    applyFilters();
  }}, 150);
}}

function matchStatus(code, filter) {{
  if (!filter) return true;
  if (filter === '4xx') return code >= 400 && code < 500;
  if (filter === '5xx') return code >= 500 && code < 600;
  return String(code) === filter;
}}

function matchSearch(row, query) {{
  const path = (row[3] || '').toLowerCase();
  const error = (row[7] || '').toLowerCase();
  const outcome = (row[1] || '').toLowerCase();
  const method = (row[2] || '').toLowerCase();
  const status = String(row[4] || '');
  return path.includes(query) || error.includes(query) || outcome.includes(query) || method.includes(query) || status.includes(query);
}}

function setQuickFilter(type, el) {{
  activeQuickFilter = type;
  document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
  if (el) el.classList.add('active');

  const outcomeSelect = document.getElementById('outcomeFilter');
  const methodSelect = document.getElementById('methodFilter');
  const statusSelect = document.getElementById('statusFilter');
  const cpuSelect = document.getElementById('cpuFilter');
  const searchInput = document.getElementById('searchInput');

  outcomeSelect.value = '';
  methodSelect.value = '';
  statusSelect.value = '';
  cpuSelect.value = '0';
  searchInput.value = '';

  if (type === 'errors') {{
    // error is not null or status >= 400
  }} else if (type === 'cpu_exceeded') {{
    outcomeSelect.value = 'exceededCpu';
  }} else if (type === '404') {{
    statusSelect.value = '404';
  }} else if (type === 'post') {{
    methodSelect.value = 'POST';
  }} else if (type === 'cron') {{
    methodSelect.value = 'CRON';
  }} else if (type === 'slow') {{
    cpuSelect.value = '500';
  }}

  applyFilters();
}}

function applyFilters() {{
  const outcomeVal = document.getElementById('outcomeFilter').value;
  const methodVal = document.getElementById('methodFilter').value;
  const statusVal = document.getElementById('statusFilter').value;
  const cpuMin = parseInt(document.getElementById('cpuFilter').value, 10) || 0;
  const search = document.getElementById('searchInput').value.trim().toLowerCase();

  const newIndices = [];
  const reqLen = RAW_LOGS.length;

  for (let i = 0; i < reqLen; i++) {{
    const row = RAW_LOGS[i];
    
    // Quick filter checks
    if (activeQuickFilter === 'errors' && !row[7] && !(row[4] >= 400)) continue;

    if (outcomeVal && row[1] !== outcomeVal) continue;
    if (methodVal) {{
      const m = row[2] || 'CRON';
      if (m !== methodVal) continue;
    }}
    if (statusVal && !matchStatus(row[4], statusVal)) continue;
    if (cpuMin > 0 && (row[5] || 0) < cpuMin) continue;
    if (search && !matchSearch(row, search)) continue;

    newIndices.push(i);
  }}

  filteredIndices = newIndices;
  currentPage = 1;
  applySort();
  updateTable();
}}

function resetAllFilters() {{
  document.getElementById('searchInput').value = '';
  document.getElementById('outcomeFilter').value = '';
  document.getElementById('methodFilter').value = '';
  document.getElementById('statusFilter').value = '';
  document.getElementById('cpuFilter').value = '0';
  activeQuickFilter = 'all';
  document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
  document.querySelector('.chip').classList.add('active');

  filteredIndices = new Array(RAW_LOGS.length);
  for (let i = 0; i < RAW_LOGS.length; i++) filteredIndices[i] = i;

  sortField = 'ts';
  sortDirection = 'desc';
  currentPage = 1;
  updateSortHeaders();
  updateTable();
  showToast('All filters have been reset');
}}

// Sorting
function toggleSort(field) {{
  if (sortField === field) {{
    sortDirection = sortDirection === 'asc' ? 'desc' : 'asc';
  }} else {{
    sortField = field;
    sortDirection = 'desc';
  }}
  updateSortHeaders();
  applySort();
  updateTable();
}}

function updateSortHeaders() {{
  const fields = ['ts', 'outcome', 'method', 'path', 'status', 'cpu', 'wall'];
  for (const f of fields) {{
    const el = document.getElementById('sort_' + f);
    if (!el) continue;
    if (f === sortField) {{
      el.textContent = sortDirection === 'asc' ? '▲' : '▼';
      el.style.color = '#3b82f6';
    }} else {{
      el.textContent = '';
    }}
  }}
}}

function applySort() {{
  const colIndexMap = {{
    ts: 0,
    outcome: 1,
    method: 2,
    path: 3,
    status: 4,
    cpu: 5,
    wall: 6
  }};
  const col = colIndexMap[sortField] ?? 0;
  const isAsc = sortDirection === 'asc';

  filteredIndices.sort((a, b) => {{
    const valA = RAW_LOGS[a][col];
    const valB = RAW_LOGS[b][col];

    if (valA === valB) return 0;
    if (valA === null || valA === undefined) return 1;
    if (valB === null || valB === undefined) return -1;

    if (typeof valA === 'string') {{
      const cmp = valA.localeCompare(valB);
      return isAsc ? cmp : -cmp;
    }}
    return isAsc ? (valA - valB) : (valB - valA);
  }});
}}

// Table & Pagination
function changePageSize(size) {{
  pageSize = parseInt(size, 10);
  currentPage = 1;
  updateTable();
}}

function goToPage(page) {{
  if (page < 1 || page > totalPages) return;
  currentPage = page;
  updateTable();
  document.querySelector('.table-container').scrollTop = 0;
}}

function updateTable() {{
  const total = filteredIndices.length;
  totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (currentPage > totalPages) currentPage = totalPages;

  const startIdx = (currentPage - 1) * pageSize;
  const endIdx = Math.min(startIdx + pageSize, total);

  document.getElementById('tableStatsText').innerHTML = `
    Showing <strong>${{total === 0 ? 0 : (startIdx + 1).toLocaleString()}}</strong> to 
    <strong>${{endIdx.toLocaleString()}}</strong> of 
    <strong>${{total.toLocaleString()}}</strong> filtered logs
    ${{total !== RAW_LOGS.length ? `<span style="color: var(--text-dim);"> (from ${{RAW_LOGS.length.toLocaleString()}} total)</span>` : ''}}
  `;

  document.getElementById('pageSummaryText').textContent = `Page ${{currentPage}} of ${{totalPages.toLocaleString()}}`;
  document.getElementById('pageIndicator').textContent = `${{currentPage}} / ${{totalPages.toLocaleString()}}`;

  document.getElementById('btnFirst').disabled = (currentPage === 1);
  document.getElementById('btnPrev').disabled = (currentPage === 1);
  document.getElementById('btnNext').disabled = (currentPage === totalPages);
  document.getElementById('btnLast').disabled = (currentPage === totalPages);

  const tbody = document.getElementById('logsTableBody');
  if (total === 0) {{
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding: 40px; color: var(--text-muted);">No matching log entries found</td></tr>`;
    return;
  }}

  let html = '';
  for (let i = startIdx; i < endIdx; i++) {{
    const rowIdx = filteredIndices[i];
    const r = RAW_LOGS[rowIdx];
    // r: [ts, outcome, method, path, status, cpu_ms, wall_ms, error]
    const ts = r[0];
    const outcome = r[1] || 'ok';
    const method = r[2] || 'CRON';
    const path = r[3] || '–';
    const status = r[4];
    const cpu = r[5] !== null ? r[5] : 0;
    const wall = r[6] !== null ? r[6] : 0;
    const err = r[7] || '';

    const d = new Date(ts);
    const dateStr = d.toISOString().replace('T', ' ').slice(0, 19);

    // Method badge class
    const methodClass = method === 'GET' ? 'badge-method-get' :
                        method === 'POST' ? 'badge-method-post' :
                        method === 'HEAD' ? 'badge-method-head' : 'badge-method-null';

    // Status class
    const statusClass = !status ? '' :
                        status < 300 ? 'badge-status-2xx' :
                        status < 400 ? 'badge-status-3xx' :
                        status < 500 ? 'badge-status-4xx' : 'badge-status-5xx';

    // CPU meter percentage (cap at 1000ms for scale)
    const cpuPct = Math.min(100, Math.max(3, (cpu / 600) * 100));
    const cpuColor = cpu > 500 ? '#ef4444' : cpu > 100 ? '#f59e0b' : '#3b82f6';

    html += `
      <tr onclick="openDrawer(${{rowIdx}})">
        <td class="mono" style="color: var(--text-muted);">${{dateStr}}</td>
        <td><span class="badge badge-outcome-${{outcome}}">${{outcome}}</span></td>
        <td><span class="badge ${{methodClass}}">${{method}}</span></td>
        <td class="mono" style="max-width: 320px; overflow: hidden; text-overflow: ellipsis;" title="${{escapeHtml(path)}}">${{escapeHtml(path)}}</td>
        <td class="mono"><span class="${{statusClass}}">${{status !== null ? status : '–'}}</span></td>
        <td>
          <div class="latency-cell">
            <span class="mono" style="width: 48px; text-align: right;">${{cpu}}ms</span>
            <div class="latency-meter">
              <div class="latency-meter-fill" style="width: ${{cpuPct}}%; background: ${{cpuColor}};"></div>
            </div>
          </div>
        </td>
        <td class="mono" style="color: var(--text-dim);">${{wall}}ms</td>
        <td style="max-width: 250px; overflow: hidden; text-overflow: ellipsis; color: #fca5a5; font-size: 11.5px;" class="mono" title="${{escapeHtml(err)}}">${{escapeHtml(err)}}</td>
      </tr>
    `;
  }}
  tbody.innerHTML = html;
}}

function escapeHtml(str) {{
  if (!str) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}}

// Drawer Inspector
function openDrawer(rowIdx) {{
  const r = RAW_LOGS[rowIdx];
  const ts = r[0];
  const outcome = r[1] || 'ok';
  const method = r[2] || 'CRON';
  const path = r[3] || '–';
  const status = r[4];
  const cpu = r[5];
  const wall = r[6];
  const error = r[7];

  const d = new Date(ts);
  const utcStr = d.toISOString().replace('T', ' ').slice(0, 23) + ' UTC';
  const localStr = d.toLocaleString();

  const body = document.getElementById('drawerBody');
  body.innerHTML = `
    <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
      <span class="badge badge-outcome-${{outcome}}" style="font-size: 13px; padding: 4px 10px;">Outcome: ${{outcome}}</span>
      <span class="badge badge-method-${{method.toLowerCase()}}" style="font-size: 13px; padding: 4px 10px;">${{method}}</span>
      ${{status ? `<span class="badge" style="background: rgba(255,255,255,0.1); font-size: 13px; padding: 4px 10px;">Status: ${{status}}</span>` : ''}}
    </div>

    <div class="detail-item">
      <div class="detail-label">Endpoint Path</div>
      <div class="detail-box mono" style="color: #93c5fd; font-weight: 600; display: flex; justify-content: space-between; align-items: center;">
        <span>${{escapeHtml(path)}}</span>
        <button class="btn" style="padding: 3px 8px; font-size: 11px;" onclick="copyText('${{escapeHtml(path)}}')">Copy</button>
      </div>
    </div>

    <div class="detail-item">
      <div class="detail-label">Execution Timestamps</div>
      <div class="detail-box mono">
        <div><strong>UTC:</strong> ${{utcStr}}</div>
        <div style="margin-top: 4px;"><strong>Local:</strong> ${{localStr}}</div>
        <div style="margin-top: 4px; color: var(--text-dim);"><strong>Unix Epoch:</strong> ${{ts}} ms</div>
      </div>
    </div>

    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
      <div class="detail-item">
        <div class="detail-label">Worker CPU Time</div>
        <div class="detail-box mono" style="font-size: 18px; font-weight: 800; color: ${{cpu > 500 ? '#f87171' : '#60a5fa'}};">
          ${{cpu !== null ? cpu + ' ms' : 'N/A'}}
        </div>
      </div>
      <div class="detail-item">
        <div class="detail-label">Wall-Clock Duration</div>
        <div class="detail-box mono" style="font-size: 18px; font-weight: 800; color: #cbd5e1;">
          ${{wall !== null ? wall + ' ms' : 'N/A'}}
        </div>
      </div>
    </div>

    ${{error ? `
      <div class="detail-item">
        <div class="detail-label" style="color: #f87171;">Exception / Error Details</div>
        <div class="detail-box mono" style="color: #fca5a5; background: #1c1015; border-color: #7f1d1d;">
          <pre style="white-space: pre-wrap; word-break: break-all;">${{escapeHtml(error)}}</pre>
          <button class="btn" style="margin-top: 8px; font-size: 11px; background: #7f1d1d; border-color: #991b1b; color: white;" onclick="copyText('${{escapeHtml(error).replace(/\\n/g, ' ')}}')">Copy Error</button>
        </div>
      </div>
    ` : ''}}

    <div class="detail-item">
      <div class="detail-label">Cloudflare Context & Invariants</div>
      <div class="detail-box" style="font-size: 12px; color: var(--text-muted);">
        <div>• <strong>Worker:</strong> pylabs-tail-logger</div>
        <div>• <strong>Binding:</strong> LOGDB &rarr; pylabs-logs</div>
        <div>• <strong>Retention:</strong> 3-day bounded rolling purge</div>
        <div>• <strong>Query Stripping:</strong> Active (no sensitive querystrings logged)</div>
      </div>
    </div>

    <div class="detail-item">
      <div class="detail-label">Raw JSON Record</div>
      <div class="detail-box mono" style="font-size: 11px; color: #94a3b8; max-height: 160px; overflow-y: auto;">
        ${{escapeHtml(JSON.stringify({{
          timestamp: ts,
          outcome: outcome,
          method: method,
          path: path,
          status: status,
          cpu_ms: cpu,
          wall_ms: wall,
          error: error
        }}, null, 2))}}
      </div>
    </div>
  `;

  document.getElementById('drawerBackdrop').classList.add('open');
  document.getElementById('drawer').classList.add('open');
}}

function closeDrawer() {{
  document.getElementById('drawerBackdrop').classList.remove('open');
  document.getElementById('drawer').classList.remove('open');
}}

document.addEventListener('keydown', (e) => {{
  if (e.key === 'Escape') closeDrawer();
}});

// Export Data
function exportData(format) {{
  if (format === 'csv') {{
    let csv = 'Timestamp_ISO,Timestamp_MS,Outcome,Method,Path,Status,CPU_MS,Wall_MS,Error\\n';
    for (let i = 0; i < filteredIndices.length; i++) {{
      const r = RAW_LOGS[filteredIndices[i]];
      const d = new Date(r[0]).toISOString();
      const err = (r[7] || '').replace(/"/g, '""');
      const p = (r[3] || '').replace(/"/g, '""');
      csv += `"${{d}}",${{r[0]}},"${{r[1] || ''}}","${{r[2] || ''}}","${{p}}",${{r[4] ?? ''}},${{r[5] ?? ''}},${{r[6] ?? ''}},"${{err}}"\\n`;
    }}
    downloadFile(csv, 'pylabs_logs_filtered.csv', 'text/csv');
    showToast(`Exported ${{filteredIndices.length.toLocaleString()}} logs to CSV`);
  }} else {{
    const data = filteredIndices.map(i => {{
      const r = RAW_LOGS[i];
      return {{
        timestamp_iso: new Date(r[0]).toISOString(),
        ts: r[0],
        outcome: r[1],
        method: r[2],
        path: r[3],
        status: r[4],
        cpu_ms: r[5],
        wall_ms: r[6],
        error: r[7]
      }};
    }});
    downloadFile(JSON.stringify(data, null, 2), 'pylabs_logs_filtered.json', 'application/json');
    showToast(`Exported ${{filteredIndices.length.toLocaleString()}} logs to JSON`);
  }}
}}

function downloadFile(content, fileName, contentType) {{
  const blob = new Blob([content], {{ type: contentType }});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}}

function copyText(str) {{
  navigator.clipboard.writeText(str).then(() => {{
    showToast('Copied to clipboard!');
  }}).catch(() => {{
    showToast('Failed to copy');
  }});
}}

function showToast(msg) {{
  const t = document.getElementById('toastMessage');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2500);
}}
</script>
</body>
</html>
"""

    print(f"Writing dashboard to {output_html_path}...")
    with open(output_html_path, "w", encoding="utf-8") as f:
        f.write(html_content)

    print(f"Writing copy to {output_tail_path}...")
    with open(output_tail_path, "w", encoding="utf-8") as f:
        f.write(html_content)

    print("Dashboard generation complete!")

if __name__ == "__main__":
    generate_dashboard()
