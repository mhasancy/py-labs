import json
import os
from build_routes_manifest import build_routes_manifest

def generate_html():
    routes = build_routes_manifest()

    output_path = "pylabs-routes.html"
    routes_json = json.dumps(routes, indent=2)

    # Pre-calculate counts
    total_routes = len(routes)
    dynamic_count = sum(1 for r in routes if "Dynamic" in r["render"])
    static_count = sum(1 for r in routes if "Static" in r["render"] or "Precompiled" in r["render"])
    cached_count = sum(1 for r in routes if "PUBLIC" in r["cache"].upper() or "CACHED" in r["cache"].upper())
    admin_count = sum(1 for r in routes if "Admin" in r["auth"])
    learner_count = sum(1 for r in routes if "Learner" in r["auth"])
    guest_count = sum(1 for r in routes if "Guest" in r["auth"])
    public_count = sum(1 for r in routes if "Public" in r["auth"])
    token_count = sum(1 for r in routes if "Token" in r["auth"])
    d1_count = sum(1 for r in routes if any("DB" in b for b in r["bindings"]))
    r2_count = sum(1 for r in routes if any("R2" in b for b in r["bindings"]))
    cpu_hotspots = [r for r in routes if r["telemetry"]["cpu_exceeded"] > 0]

    html_content = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>PyLabs • Complete Route Architecture & Invariants Manifest</title>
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

/* Header */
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
  width: 46px;
  height: 46px;
  background: linear-gradient(135deg, #6366f1 0%, #a855f7 100%);
  border-radius: var(--radius-md);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 20px rgba(99, 102, 241, 0.4);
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

.tag-badge {{
  background: rgba(99, 102, 241, 0.15);
  color: #a5b4fc;
  border: 1px solid rgba(99, 102, 241, 0.3);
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
  background: #4f46e5;
  color: white;
}}

.btn-primary:hover {{
  background: #4338ca;
}}

/* Stat Cards */
.stats-grid {{
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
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
  transition: transform 0.15s ease;
}}

.stat-card:hover {{
  transform: translateY(-2px);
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
  font-size: 11px;
  color: var(--text-muted);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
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

/* Architectural Guide Cards */
.guide-grid {{
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 16px;
  margin-bottom: 24px;
}}

.guide-card {{
  background: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}}

.guide-card-header {{
  display: flex;
  align-items: center;
  gap: 10px;
}}

.guide-icon {{
  width: 32px;
  height: 32px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.05);
}}

.guide-title {{
  font-size: 14px;
  font-weight: 700;
  color: #fff;
}}

.guide-body {{
  font-size: 12.5px;
  color: var(--text-muted);
  line-height: 1.6;
}}

.guide-body code {{
  color: #93c5fd;
  background: rgba(59, 130, 246, 0.1);
  padding: 1px 4px;
  border-radius: 4px;
  font-size: 11.5px;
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
  background: #312e81;
  color: #c7d2fe;
  border-color: #6366f1;
}}

/* Table */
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

.table-container {{
  overflow-x: auto;
  max-height: 800px;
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
  padding: 11px 14px;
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
  padding: 11px 14px;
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
  padding: 2.5px 7px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 600;
}}

.badge-render-dynamic {{
  background: rgba(59, 130, 246, 0.15);
  color: #60a5fa;
  border: 1px solid rgba(59, 130, 246, 0.3);
}}

.badge-render-static {{
  background: rgba(16, 185, 129, 0.15);
  color: #34d399;
  border: 1px solid rgba(16, 185, 129, 0.3);
}}

.badge-render-cached {{
  background: rgba(168, 85, 247, 0.15);
  color: #c084fc;
  border: 1px solid rgba(168, 85, 247, 0.3);
}}

.badge-auth-admin {{
  background: rgba(239, 68, 68, 0.2);
  color: #f87171;
  border: 1px solid rgba(239, 68, 68, 0.4);
}}

.badge-auth-learner {{
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.3);
}}

.badge-auth-guest {{
  background: rgba(14, 165, 233, 0.15);
  color: #38bdf8;
  border: 1px solid rgba(14, 165, 233, 0.3);
}}

.badge-auth-public {{
  background: rgba(148, 163, 184, 0.12);
  color: #cbd5e1;
  border: 1px solid rgba(148, 163, 184, 0.25);
}}

.badge-auth-token {{
  background: rgba(236, 72, 153, 0.2);
  color: #f472b6;
  border: 1px solid rgba(236, 72, 153, 0.4);
}}

.badge-cache-private {{
  background: rgba(100, 116, 139, 0.15);
  color: #94a3b8;
}}

.badge-cache-public {{
  background: rgba(16, 185, 129, 0.15);
  color: #34d399;
  font-weight: 700;
}}

/* Drawer */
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
  width: 600px;
  max-width: 92vw;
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
  gap: 5px;
}}

.detail-label {{
  font-size: 11px;
  text-transform: uppercase;
  color: var(--text-dim);
  font-weight: 700;
  letter-spacing: 0.05em;
}}

.detail-box {{
  background: #090e17;
  border: 1px solid #1e293b;
  border-radius: var(--radius-sm);
  padding: 12px;
  font-size: 12.5px;
  line-height: 1.5;
}}

/* Toast */
.toast {{
  position: fixed;
  bottom: 24px;
  right: 24px;
  background: #1e293b;
  border: 1px solid #6366f1;
  color: #fff;
  padding: 10px 18px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  transform: translateY(100px);
  opacity: 0;
  transition: all 0.2s ease;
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
        <svg viewBox="0 0 24 24"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/></svg>
      </div>
      <div class="title-text">
        <h1>PyLabs • Routes, Rendering & Auth Architecture</h1>
        <p>
          <span>Cloudflare Workers (OpenNext v1.9)</span>
          <span class="tag-badge mono">{total_routes} Discovered Routes</span>
          <span class="tag-badge">Cross-Referenced with D1 Tail Telemetry</span>
        </p>
      </div>
    </div>
    <div class="header-actions">
      <button class="btn" onclick="exportData('csv')">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        Export Routes CSV
      </button>
      <button class="btn" onclick="exportData('json')">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        Export JSON
      </button>
      <button class="btn btn-primary" onclick="resetFilters()">Reset Filters</button>
    </div>
  </div>
</div>

<!-- Stat Cards -->
<div class="stats-grid">
  <div class="stat-card" style="--card-color: #6366f1;">
    <div class="stat-label">Total Routes</div>
    <div class="stat-value mono">{total_routes}</div>
    <div class="stat-sub">49 Pages, 10 APIs, 4 Static</div>
  </div>
  <div class="stat-card" style="--card-color: #3b82f6;">
    <div class="stat-label">Dynamic SSR</div>
    <div class="stat-value mono">{dynamic_count}</div>
    <div class="stat-sub">Request-time CSP nonce & layout</div>
  </div>
  <div class="stat-card" style="--card-color: #a855f7;">
    <div class="stat-label">Public Edge Cached</div>
    <div class="stat-value mono">{cached_count}</div>
    <div class="stat-sub">Curriculum APIs + Static Chunks</div>
  </div>
  <div class="stat-card" style="--card-color: #ef4444;">
    <div class="stat-label">Admin Only</div>
    <div class="stat-value mono" style="color: #f87171;">{admin_count}</div>
    <div class="stat-sub">requireAdmin() & exact email</div>
  </div>
  <div class="stat-card" style="--card-color: #f59e0b;">
    <div class="stat-label">Authenticated Learner</div>
    <div class="stat-value mono" style="color: #fbbf24;">{learner_count}</div>
    <div class="stat-sub">requireUser() session cookie</div>
  </div>
  <div class="stat-card" style="--card-color: #10b981;">
    <div class="stat-label">Public / Open Routes</div>
    <div class="stat-value mono" style="color: #34d399;">{public_count}</div>
    <div class="stat-sub">Open access with optional progress</div>
  </div>
  <div class="stat-card" style="--card-color: #ec4899;">
    <div class="stat-label">CPU Limit Hotspots</div>
    <div class="stat-value mono" style="color: #f472b6;">{len(cpu_hotspots)}</div>
    <div class="stat-sub">Observed CPU kills in tail logs</div>
  </div>
</div>

<!-- Architectural Guide Cards -->
<div class="guide-grid">
  <div class="guide-card">
    <div class="guide-card-header">
      <div class="guide-icon" style="color: #60a5fa;">⚡</div>
      <div class="guide-title">1. Why almost all routes are Dynamic SSR</div>
    </div>
    <div class="guide-body">
      In <code>src/app/layout.tsx</code>, the app specifies <code>export const dynamic = "force-dynamic"</code>. Every page render passes through <code>src/middleware.ts</code>, which injects a unique per-response CSP nonce (<code>x-nonce</code>) and sets <code>Cache-Control: private, no-store</code>. The root layout also reads the session cookie to populate the user nav and study timer.
    </div>
  </div>

  <div class="guide-card">
    <div class="guide-card-header">
      <div class="guide-icon" style="color: #a855f7;">🌐</div>
      <div class="guide-title">2. Edge Caching & Curriculum Invariants</div>
    </div>
    <div class="guide-body">
      Per <code>AGENTS.md</code>, public caching is strictly restricted to fingerprinted static assets and explicitly projected curriculum metadata (<code>/api/curriculum/[version]</code> and <code>/api/curriculum/latest</code>). Public curriculum contains zero questions, keys, or learner data, and carries no cookies or D1 bookmarks.
    </div>
  </div>

  <div class="guide-card">
    <div class="guide-card-header">
      <div class="guide-icon" style="color: #f87171;">🛡️</div>
      <div class="guide-title">3. Authentication & Admin Security Boundaries</div>
    </div>
    <div class="guide-body">
      Identity comes from the HttpOnly <code>__Host-MahadiLabs_session</code> cookie verified on the <strong>primary D1 database</strong> (never read replicas). Administration requires exact match with <code>ADMIN_EMAIL</code>. Guests can view lessons and run code, but XP and persistent practice saves require sign-in.
    </div>
  </div>

  <div class="guide-card">
    <div class="guide-card-header">
      <div class="guide-icon" style="color: #ec4899;">🔥</div>
      <div class="guide-title">4. Free-Plan CPU Hotspots (perf/free-plan-cpu)</div>
    </div>
    <div class="guide-body">
      On Cloudflare Free Plan (10ms CPU limit), the D1 tail logs identify <code>/signup</code> (39 kills, 203ms avg), <code>/signin</code> (31 kills, 161ms avg), and <code>/dashboard</code> (22 kills) as primary CPU exhaustion points due to PBKDF2 hashing (600,000 rounds) and complex aggregate queries.
    </div>
  </div>
</div>

<!-- Filters Bar -->
<div class="filter-card">
  <div class="filters-row">
    <div class="search-box">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
      <input type="text" id="searchInput" placeholder="Search routes by path, category, auth, bindings (e.g. /dashboard, admin, R2, cached)..." oninput="applyFilters()">
    </div>
    <select class="select-filter" id="typeFilter" onchange="applyFilters()">
      <option value="">All Types</option>
      <option value="Page">Pages (49)</option>
      <option value="API Route">API Routes (10)</option>
      <option value="Static Asset">Static Assets (4)</option>
    </select>
    <select class="select-filter" id="authFilter" onchange="applyFilters()">
      <option value="">All Auth Requirements</option>
      <option value="Admin">Admin Only ({admin_count})</option>
      <option value="Learner">Signed-in Learner ({learner_count})</option>
      <option value="Guest">Guest Only ({guest_count})</option>
      <option value="Public">Public / Optional ({public_count})</option>
      <option value="Token">Machine Token ({token_count})</option>
    </select>
    <select class="select-filter" id="renderFilter" onchange="applyFilters()">
      <option value="">All Rendering Modes</option>
      <option value="Dynamic">Dynamic SSR ({dynamic_count})</option>
      <option value="Static">Static / Precompiled ({static_count})</option>
      <option value="Cached">Public Cached ({cached_count})</option>
    </select>
    <select class="select-filter" id="bindingFilter" onchange="applyFilters()">
      <option value="">All Cloudflare Bindings</option>
      <option value="DB">Requires D1 DB ({d1_count})</option>
      <option value="R2">Requires R2 BUCKET ({r2_count})</option>
      <option value="Turnstile">Uses Turnstile Bot Defense</option>
      <option value="Runner">Uses Python Runner Iframe</option>
    </select>
  </div>

  <div class="chips-row">
    <div class="chip active" onclick="setQuickChip('all', this)">All Routes ({total_routes})</div>
    <div class="chip" onclick="setQuickChip('admin', this)">Admin Only ({admin_count})</div>
    <div class="chip" onclick="setQuickChip('learner', this)">Signed-in Learners ({learner_count})</div>
    <div class="chip" onclick="setQuickChip('guest', this)">Guest Auth Flow ({guest_count})</div>
    <div class="chip" onclick="setQuickChip('public', this)">Public Open ({public_count})</div>
    <div class="chip" onclick="setQuickChip('cached', this)">Public Edge Cached ({cached_count})</div>
    <div class="chip" onclick="setQuickChip('hotspot', this)">CPU Hotspots ({len(cpu_hotspots)})</div>
    <div class="chip" onclick="setQuickChip('d1', this)">D1 Database ({d1_count})</div>
    <div class="chip" onclick="setQuickChip('r2', this)">R2 Storage ({r2_count})</div>
  </div>
</div>

<!-- Routes Table -->
<div class="table-card">
  <div class="table-header-info">
    <div style="font-size: 13px; color: var(--text-muted); font-weight: 500;" id="tableStats">
      Showing <strong>0</strong> of <strong>{total_routes}</strong> routes
    </div>
    <div style="font-size: 12px; color: var(--text-dim);">
      Click any row to inspect complete architectural details & bindings
    </div>
  </div>

  <div class="table-container">
    <table>
      <thead>
        <tr>
          <th onclick="sortTable('path')">Route Path <span id="sort_path">▲</span></th>
          <th onclick="sortTable('type')">Type <span id="sort_type"></span></th>
          <th onclick="sortTable('render')">Rendering Mode <span id="sort_render"></span></th>
          <th onclick="sortTable('cache')">Cache Policy <span id="sort_cache"></span></th>
          <th onclick="sortTable('auth')">Auth Requirement <span id="sort_auth"></span></th>
          <th>Bindings & Services</th>
          <th onclick="sortTable('traffic')">Production Logs <span id="sort_traffic"></span></th>
          <th onclick="sortTable('cpu')">Avg CPU <span id="sort_cpu"></span></th>
        </tr>
      </thead>
      <tbody id="routesTableBody">
        <!-- Rendered by JS -->
      </tbody>
    </table>
  </div>
</div>

<!-- Slide-over Inspector Drawer -->
<div class="drawer-backdrop" id="drawerBackdrop" onclick="closeDrawer()"></div>
<div class="drawer" id="drawer">
  <div class="drawer-header">
    <div class="drawer-title" id="drawerTitle">Route Inspector</div>
    <button class="drawer-close" onclick="closeDrawer()">&times;</button>
  </div>
  <div class="drawer-body" id="drawerBody">
    <!-- Populated by JS -->
  </div>
</div>

<div class="toast" id="toastMessage">Copied to clipboard!</div>

<script>
const ROUTES = {routes_json};

let filteredRoutes = [...ROUTES];
let sortKey = 'path';
let sortAsc = true;
let activeChip = 'all';

window.addEventListener('DOMContentLoaded', () => {{
  renderTable();
}});

function setQuickChip(type, el) {{
  activeChip = type;
  document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
  if (el) el.classList.add('active');

  const authSelect = document.getElementById('authFilter');
  const renderSelect = document.getElementById('renderFilter');
  const bindingSelect = document.getElementById('bindingFilter');
  const typeSelect = document.getElementById('typeFilter');
  const searchInput = document.getElementById('searchInput');

  authSelect.value = '';
  renderSelect.value = '';
  bindingSelect.value = '';
  typeSelect.value = '';
  searchInput.value = '';

  if (type === 'admin') authSelect.value = 'Admin';
  else if (type === 'learner') authSelect.value = 'Learner';
  else if (type === 'guest') authSelect.value = 'Guest';
  else if (type === 'public') authSelect.value = 'Public';
  else if (type === 'cached') renderSelect.value = 'Cached';
  else if (type === 'd1') bindingSelect.value = 'DB';
  else if (type === 'r2') bindingSelect.value = 'R2';

  applyFilters();
}}

function applyFilters() {{
  const query = document.getElementById('searchInput').value.trim().toLowerCase();
  const typeVal = document.getElementById('typeFilter').value;
  const authVal = document.getElementById('authFilter').value;
  const renderVal = document.getElementById('renderFilter').value;
  const bindingVal = document.getElementById('bindingFilter').value;

  filteredRoutes = ROUTES.filter(r => {{
    if (activeChip === 'hotspot' && r.telemetry.cpu_exceeded === 0) return false;

    if (typeVal && r.type !== typeVal) return false;
    if (authVal && !r.auth.toLowerCase().includes(authVal.toLowerCase())) return false;
    if (renderVal && !r.render.toLowerCase().includes(renderVal.toLowerCase()) && !r.cache.toLowerCase().includes(renderVal.toLowerCase())) return false;
    if (bindingVal && !r.bindings.some(b => b.toLowerCase().includes(bindingVal.toLowerCase()))) return false;

    if (query) {{
      const match = r.path.toLowerCase().includes(query) ||
                    r.category.toLowerCase().includes(query) ||
                    r.description.toLowerCase().includes(query) ||
                    r.auth_desc.toLowerCase().includes(query) ||
                    r.file.toLowerCase().includes(query) ||
                    r.bindings.some(b => b.toLowerCase().includes(query));
      if (!match) return false;
    }}
    return true;
  }});

  sortRoutes();
  renderTable();
}}

function resetFilters() {{
  document.getElementById('searchInput').value = '';
  document.getElementById('typeFilter').value = '';
  document.getElementById('authFilter').value = '';
  document.getElementById('renderFilter').value = '';
  document.getElementById('bindingFilter').value = '';
  activeChip = 'all';
  document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
  document.querySelector('.chip').classList.add('active');

  filteredRoutes = [...ROUTES];
  sortKey = 'path';
  sortAsc = true;
  updateSortHeaders();
  renderTable();
  showToast('Filters reset');
}}

function sortTable(key) {{
  if (sortKey === key) {{
    sortAsc = !sortAsc;
  }} else {{
    sortKey = key;
    sortAsc = true;
  }}
  updateSortHeaders();
  sortRoutes();
  renderTable();
}}

function sortRoutes() {{
  filteredRoutes.sort((a, b) => {{
    let valA, valB;
    if (sortKey === 'path') {{ valA = a.path; valB = b.path; }}
    else if (sortKey === 'type') {{ valA = a.type; valB = b.type; }}
    else if (sortKey === 'render') {{ valA = a.render; valB = b.render; }}
    else if (sortKey === 'cache') {{ valA = a.cache; valB = b.cache; }}
    else if (sortKey === 'auth') {{ valA = a.auth; valB = b.auth; }}
    else if (sortKey === 'traffic') {{ valA = a.telemetry.count; valB = b.telemetry.count; }}
    else if (sortKey === 'cpu') {{ valA = a.telemetry.avg_cpu; valB = b.telemetry.avg_cpu; }}

    if (typeof valA === 'string') {{
      return sortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
    }}
    return sortAsc ? (valA - valB) : (valB - valA);
  }});
}}

function updateSortHeaders() {{
  const keys = ['path', 'type', 'render', 'cache', 'auth', 'traffic', 'cpu'];
  for (const k of keys) {{
    const el = document.getElementById('sort_' + k);
    if (!el) continue;
    if (k === sortKey) {{
      el.textContent = sortAsc ? '▲' : '▼';
      el.style.color = '#6366f1';
    }} else {{
      el.textContent = '';
    }}
  }}
}}

function renderTable() {{
  document.getElementById('tableStats').innerHTML = `
    Showing <strong>${{filteredRoutes.length}}</strong> of <strong>${{ROUTES.length}}</strong> routes
  `;

  const tbody = document.getElementById('routesTableBody');
  if (filteredRoutes.length === 0) {{
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding: 40px; color: var(--text-muted);">No matching routes found</td></tr>`;
    return;
  }}

  tbody.innerHTML = filteredRoutes.map(r => {{
    // Render badge
    const isCached = r.cache.includes('PUBLIC') || r.cache.includes('Public');
    const isStatic = r.render.includes('Static') || r.render.includes('Precompiled');
    const renderBadgeClass = isCached ? 'badge-render-cached' : isStatic ? 'badge-render-static' : 'badge-render-dynamic';

    // Auth badge
    const authClass = r.auth.includes('Admin') ? 'badge-auth-admin' :
                      r.auth.includes('Learner') ? 'badge-auth-learner' :
                      r.auth.includes('Guest') ? 'badge-auth-guest' :
                      r.auth.includes('Token') ? 'badge-auth-token' : 'badge-auth-public';

    // Bindings badges
    const bindingBadges = r.bindings.map(b => `<span class="badge" style="background: rgba(255,255,255,0.06); color: #cbd5e1; font-size: 10px;">${{escapeHtml(b)}}</span>`).join(' ');

    const hasKills = r.telemetry.cpu_exceeded > 0;

    return `
      <tr onclick="openDrawer('${{escapeHtml(r.path)}}')">
        <td>
          <div style="display: flex; flex-direction: column; gap: 2px;">
            <div style="display: flex; align-items: center; gap: 6px;">
              <span class="mono" style="font-weight: 700; color: #fff;">${{escapeHtml(r.path)}}</span>
              ${{hasKills ? `<span class="badge" style="background: rgba(239, 68, 68, 0.2); color: #f87171; font-size: 10px;">🔥 ${{r.telemetry.cpu_exceeded}} Kills</span>` : ''}}
            </div>
            <span style="font-size: 11px; color: var(--text-dim);">${{escapeHtml(r.category)}}</span>
          </div>
        </td>
        <td><span class="badge" style="background: rgba(255,255,255,0.05); color: #94a3b8;">${{r.type}}</span></td>
        <td><span class="badge ${{renderBadgeClass}}">${{r.render}}</span></td>
        <td>
          <span class="badge ${{isCached ? 'badge-cache-public' : 'badge-cache-private'}}">
            ${{isCached ? '⚡ Public Cached' : 'Private No-Store'}}
          </span>
        </td>
        <td><span class="badge ${{authClass}}">${{r.auth}}</span></td>
        <td style="max-width: 200px; overflow: hidden; text-overflow: ellipsis;">
          ${{bindingBadges}}
        </td>
        <td class="mono">
          ${{r.telemetry.count > 0 ? `<span style="color: #93c5fd;">${{r.telemetry.count.toLocaleString()}}</span>` : '<span style="color: var(--text-dim);">–</span>'}}
        </td>
        <td class="mono">
          ${{r.telemetry.avg_cpu > 0 ? `<span style="color: ${{r.telemetry.avg_cpu > 100 ? '#f87171' : r.telemetry.avg_cpu > 50 ? '#fbbf24' : '#cbd5e1'}};">${{r.telemetry.avg_cpu}}ms</span>` : '<span style="color: var(--text-dim);">–</span>'}}
        </td>
      </tr>
    `;
  }}).join('');
}}

function openDrawer(routePath) {{
  const r = ROUTES.find(x => x.path === routePath);
  if (!r) return;

  document.getElementById('drawerTitle').textContent = r.path;
  const body = document.getElementById('drawerBody');

  const isCached = r.cache.includes('PUBLIC') || r.cache.includes('Public');
  const isStatic = r.render.includes('Static') || r.render.includes('Precompiled');
  const renderBadgeClass = isCached ? 'badge-render-cached' : isStatic ? 'badge-render-static' : 'badge-render-dynamic';
  const authClass = r.auth.includes('Admin') ? 'badge-auth-admin' :
                    r.auth.includes('Learner') ? 'badge-auth-learner' :
                    r.auth.includes('Guest') ? 'badge-auth-guest' :
                    r.auth.includes('Token') ? 'badge-auth-token' : 'badge-auth-public';

  body.innerHTML = `
    <div style="display: flex; gap: 8px; flex-wrap: wrap; align-items: center;">
      <span class="badge" style="background: rgba(255,255,255,0.1); font-size: 13px; padding: 4px 10px;">${{r.type}}</span>
      <span class="badge ${{renderBadgeClass}}" style="font-size: 13px; padding: 4px 10px;">${{r.render}}</span>
      <span class="badge ${{authClass}}" style="font-size: 13px; padding: 4px 10px;">${{r.auth}}</span>
    </div>

    <div class="detail-item">
      <div class="detail-label">File Implementation</div>
      <div class="detail-box mono" style="color: #93c5fd; display: flex; justify-content: space-between; align-items: center;">
        <span>${{escapeHtml(r.file)}}</span>
        <button class="btn" style="padding: 2px 8px; font-size: 11px;" onclick="copyText('${{escapeHtml(r.file)}}')">Copy Path</button>
      </div>
    </div>

    <div class="detail-item">
      <div class="detail-label">Route Description</div>
      <div class="detail-box" style="color: #f1f5f9;">
        ${{escapeHtml(r.description)}}
      </div>
    </div>

    <div class="detail-item">
      <div class="detail-label">Authentication & Authorization Contract</div>
      <div class="detail-box" style="border-left: 3px solid ${{r.auth.includes('Admin') ? '#ef4444' : r.auth.includes('Learner') ? '#f59e0b' : '#3b82f6'}};">
        <div><strong>Policy:</strong> ${{escapeHtml(r.auth)}}</div>
        <div style="margin-top: 4px; color: var(--text-muted);">${{escapeHtml(r.auth_desc)}}</div>
      </div>
    </div>

    <div class="detail-item">
      <div class="detail-label">Caching & HTTP Response Headers</div>
      <div class="detail-box mono">
        <div><strong>Cache-Control:</strong> ${{escapeHtml(r.cache)}}</div>
        <div style="margin-top: 4px; color: var(--text-muted); font-size: 11.5px;">
          ${{isCached ? '• Excluded from CSP middleware; cached at Cloudflare edge locations via Cache API.' : '• Enforced by src/middleware.ts. Injected with CSP nonce and X-Request-ID.'}}
        </div>
      </div>
    </div>

    <div class="detail-item">
      <div class="detail-label">Cloudflare Bindings & External Services</div>
      <div class="detail-box" style="display: flex; flex-wrap: wrap; gap: 6px;">
        ${{r.bindings.map(b => `<span class="badge" style="background: rgba(99, 102, 241, 0.2); color: #c7d2fe; padding: 4px 8px;">${{escapeHtml(b)}}</span>`).join('')}}
      </div>
    </div>

    <div class="detail-item">
      <div class="detail-label">Production Telemetry (D1 pylabs-logs)</div>
      <div class="detail-box mono" style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
        <div>Total Invocations: <strong>${{r.telemetry.count.toLocaleString()}}</strong></div>
        <div>Average CPU: <strong>${{r.telemetry.avg_cpu}} ms</strong></div>
        <div>Average Wall: <strong>${{r.telemetry.avg_wall}} ms</strong></div>
        <div>CPU Exceeded Kills: <strong style="color: ${{r.telemetry.cpu_exceeded > 0 ? '#f87171' : '#34d399'}};">${{r.telemetry.cpu_exceeded}}</strong></div>
      </div>
    </div>

    <div class="detail-item">
      <div class="detail-label">Performance & CPU Risk Profile</div>
      <div class="detail-box" style="color: #cbd5e1;">
        ${{escapeHtml(r.cpu_risk)}}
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

function exportData(format) {{
  if (format === 'csv') {{
    let csv = 'Path,Type,Category,Render,Cache,Auth,Bindings,Invocations,AvgCPU_ms,CPU_Kills,File\\n';
    for (const r of filteredRoutes) {{
      const b = r.bindings.join('; ');
      csv += `"${{r.path}}","${{r.type}}","${{r.category}}","${{r.render}}","${{r.cache}}","${{r.auth}}","${{b}}",${{r.telemetry.count}},${{r.telemetry.avg_cpu}},${{r.telemetry.cpu_exceeded}},"${{r.file}}"\\n`;
    }}
    downloadFile(csv, 'pylabs_routes_manifest.csv', 'text/csv');
    showToast(`Exported ${{filteredRoutes.length}} routes to CSV`);
  }} else {{
    downloadFile(JSON.stringify(filteredRoutes, null, 2), 'pylabs_routes_manifest.json', 'application/json');
    showToast(`Exported ${{filteredRoutes.length}} routes to JSON`);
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

function escapeHtml(str) {{
  if (!str) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}}
</script>
</body>
</html>
"""

    with open(output_path, "w", encoding="utf-8") as f:
        f.write(html_content)

    with open("routes-manifest.html", "w", encoding="utf-8") as f:
        f.write(html_content)

    print(f"Generated {output_path} and routes-manifest.html successfully!")

if __name__ == "__main__":
    generate_html()
