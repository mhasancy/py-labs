import os
import glob
import re
import sqlite3
import json

def build_routes_manifest():
    print("Reading tail logs for production metrics...")
    conn = sqlite3.connect(":memory:")
    with open("tail-logger/pylabs-logs-export.sql", "r", encoding="utf-8") as f:
        conn.executescript(f.read())
    c = conn.cursor()

    # Aggregate by path
    c.execute("""
        SELECT path, count(*), avg(cpu_ms), avg(wall_ms),
               sum(case when outcome = 'exceededCpu' then 1 else 0 end),
               sum(case when status >= 400 and status < 500 then 1 else 0 end),
               sum(case when status >= 500 then 1 else 0 end)
        FROM req_log
        WHERE path IS NOT NULL
        GROUP BY path
    """)
    telemetry = {}
    for r in c.fetchall():
        telemetry[r[0]] = {
            "count": r[1],
            "avg_cpu": round(r[2] or 0, 1),
            "avg_wall": round(r[3] or 0, 1),
            "cpu_exceeded": r[4],
            "c4xx": r[5],
            "c5xx": r[6]
        }

    # Helper to find metrics for a route pattern
    def get_route_telemetry(pattern):
        # exact match
        if pattern in telemetry:
            return telemetry[pattern]
        
        # dynamic match like /lesson/[id] -> sum of /lesson/*
        if "[" in pattern:
            prefix = pattern.split("[")[0]
            matched_count = 0
            cpu_sum = 0
            wall_sum = 0
            cpu_ex = 0
            c4 = 0
            c5 = 0
            for path, data in telemetry.items():
                if path.startswith(prefix):
                    matched_count += data["count"]
                    cpu_sum += data["avg_cpu"] * data["count"]
                    wall_sum += data["avg_wall"] * data["count"]
                    cpu_ex += data["cpu_exceeded"]
                    c4 += data["c4xx"]
                    c5 += data["c5xx"]
            if matched_count > 0:
                return {
                    "count": matched_count,
                    "avg_cpu": round(cpu_sum / matched_count, 1),
                    "avg_wall": round(wall_sum / matched_count, 1),
                    "cpu_exceeded": cpu_ex,
                    "c4xx": c4,
                    "c5xx": c5
                }

        return {"count": 0, "avg_cpu": 0, "avg_wall": 0, "cpu_exceeded": 0, "c4xx": 0, "c5xx": 0}

    # All routes definitions
    routes = [
        # --- PUBLIC CURRICULUM & CONTENT ---
        {
            "path": "/",
            "file": "src/app/page.tsx",
            "type": "Page",
            "category": "Curriculum & Public",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Public / Optional",
            "auth_desc": "Public landing page. If logged in, displays resume-learning button and current user progress.",
            "bindings": ["DB", "ASSETS"],
            "description": "Main landing page showcasing course syllabus, syllabus highlights, and dynamic call-to-actions.",
            "cpu_risk": "Moderate (164.6ms avg CPU in tail logs; cold starts parse hero components)"
        },
        {
            "path": "/course",
            "file": "src/app/course/page.tsx",
            "type": "Page",
            "category": "Curriculum & Public",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Public / Optional",
            "auth_desc": "Open syllabus. Shows lesson completion checks if signed in.",
            "bindings": ["DB", "ASSETS"],
            "description": "Full course overview with 12 modules, lesson checklists, module progress badges, and prerequisites.",
            "cpu_risk": "Moderate (Recently split in perf/free-plan-cpu so lesson bodies load lazily; 53.3ms avg CPU)"
        },
        {
            "path": "/module/[id]",
            "file": "src/app/module/[id]/page.tsx",
            "type": "Page",
            "category": "Curriculum & Public",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Public / Optional",
            "auth_desc": "Open module outline. Tracks completed lesson badges for signed-in learners.",
            "bindings": ["DB", "ASSETS"],
            "description": "Deep-dive module page displaying lessons, practice labs, module exam requirements, and estimated completion time.",
            "cpu_risk": "Low (Fast module index render; ~45ms avg CPU)"
        },
        {
            "path": "/lesson/[id]",
            "file": "src/app/lesson/[id]/page.tsx",
            "type": "Page",
            "category": "Interactive Learning",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Public / Optional",
            "auth_desc": "Open reading & practice. Guests can read and run code, but exercise completion and XP require sign-in.",
            "bindings": ["DB", "ASSETS", "Python Runner iframe"],
            "description": "Primary interactive lesson view with embedded CodeMirror editor, Python Pyodide runner iframe, bespoke interactive diagrams, exercises, and study timer.",
            "cpu_risk": "Moderate (Loads bespoke lesson view chunks; ~45ms avg CPU; sandbox warms in iframe)"
        },
        {
            "path": "/docs",
            "file": "src/app/docs/page.tsx",
            "type": "Page",
            "category": "Documentation",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Public",
            "auth_desc": "Publicly accessible documentation for platform architecture, Python runner, and features.",
            "bindings": ["ASSETS"],
            "description": "Platform documentation, keyboard shortcuts, FAQ, and runner architecture guide.",
            "cpu_risk": "Low (Static markdown/text; 30.8ms avg CPU)"
        },
        {
            "path": "/cheatsheets",
            "file": "src/app/cheatsheets/page.tsx",
            "type": "Page",
            "category": "Reference",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Public",
            "auth_desc": "Public directory of Python cheatsheets.",
            "bindings": ["ASSETS"],
            "description": "Visual directory of quick-reference guides across data structures, OOP, strings, and standard library.",
            "cpu_risk": "Low (Fast static index; ~25ms avg CPU)"
        },
        {
            "path": "/cheatsheet/[id]",
            "file": "src/app/cheatsheet/[id]/page.tsx",
            "type": "Page",
            "category": "Reference",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Public / Optional",
            "auth_desc": "Public cheatsheet view. Bookmarking available for signed-in learners.",
            "bindings": ["ASSETS", "DB (optional bookmark)"],
            "description": "Formatted cheatsheet page with printable syntax tables, code examples, and copy-to-clipboard.",
            "cpu_risk": "Low (~28ms avg CPU)"
        },
        {
            "path": "/reference",
            "file": "src/app/reference/page.tsx",
            "type": "Page",
            "category": "Reference",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Public",
            "auth_desc": "Public standard library and built-ins reference hub.",
            "bindings": ["ASSETS"],
            "description": "Complete Python 3 reference categories (Built-ins, Dict, List, String, Set, File, Math, etc.).",
            "cpu_risk": "Low (~30ms avg CPU)"
        },
        {
            "path": "/reference/[category]",
            "file": "src/app/reference/[category]/page.tsx",
            "type": "Page",
            "category": "Reference",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Public",
            "auth_desc": "Public method listing for a category.",
            "bindings": ["ASSETS"],
            "description": "Category method overview (e.g. all 40 string methods, all dict methods).",
            "cpu_risk": "Low (~35ms avg CPU)"
        },
        {
            "path": "/reference/[category]/[id]",
            "file": "src/app/reference/[category]/[id]/page.tsx",
            "type": "Page",
            "category": "Reference",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Public / Optional",
            "auth_desc": "Public method reference documentation. Bookmarks tracked if logged in.",
            "bindings": ["ASSETS", "DB (optional bookmark)"],
            "description": "Detailed method reference with signatures, parameter tables, interactive example runner, and complexity analysis.",
            "cpu_risk": "Moderate (Some complex reference pages like /reference/set/set-intersection hit 1200ms+ wall time; ~50-80ms CPU)"
        },
        {
            "path": "/search",
            "file": "src/app/search/page.tsx",
            "type": "Page",
            "category": "Search",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Public / Optional",
            "auth_desc": "Public search. Tracks recent searches if signed in.",
            "bindings": ["ASSETS", "DB (optional history)"],
            "description": "Instant search across all 72 lessons, 1080 quiz questions, and reference articles with keyword indexing.",
            "cpu_risk": "Low (~35ms avg CPU)"
        },
        {
            "path": "/privacy",
            "file": "src/app/privacy/page.tsx",
            "type": "Page",
            "category": "Legal",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Public",
            "auth_desc": "Public privacy policy and GDPR/CCPA data retention terms.",
            "bindings": ["ASSETS"],
            "description": "Privacy policy, cookie disclosures, data retention rules, and self-service account deletion policy.",
            "cpu_risk": "Low (26.9ms avg CPU)"
        },
        {
            "path": "/terms",
            "file": "src/app/terms/page.tsx",
            "type": "Page",
            "category": "Legal",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Public",
            "auth_desc": "Public terms of service.",
            "bindings": ["ASSETS"],
            "description": "Platform terms of service and acceptable use policy.",
            "cpu_risk": "Low (23.7ms avg CPU)"
        },

        # --- PRACTICE & ASSESSMENTS ---
        {
            "path": "/playground",
            "file": "src/app/playground/page.tsx",
            "type": "Page",
            "category": "Interactive Practice",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Public / Optional",
            "auth_desc": "Open Python editor. Cloud autosave and saved snippets require signed-in session.",
            "bindings": ["ASSETS", "Python Runner iframe", "DB (optional autosave)"],
            "description": "Browser-based Python IDE with multi-file tabs, stdout/stderr terminal, JSPI live input, and shareable snippet links.",
            "cpu_risk": "Low-Moderate (36.1ms avg CPU; highly active with 3,692 requests)"
        },
        {
            "path": "/practice",
            "file": "src/app/practice/page.tsx",
            "type": "Page",
            "category": "Interactive Practice",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Public / Optional",
            "auth_desc": "Guests see prompts behind sign-in lock; signed-in learners unlock practice exercises.",
            "bindings": ["DB", "ASSETS"],
            "description": "Practice catalog with graded coding exercises, difficulty filters, and module progression status.",
            "cpu_risk": "Low (47.0ms avg CPU)"
        },
        {
            "path": "/practice/[moduleId]",
            "file": "src/app/practice/[moduleId]/page.tsx",
            "type": "Page",
            "category": "Interactive Practice",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Signed-in Learner",
            "auth_desc": "Requires signed-in learner and all module lessons completed before labs unlock.",
            "bindings": ["DB", "ASSETS", "Python Runner iframe"],
            "description": "Module lab workspace with automated test-case runner, feedback modal, and practice submission.",
            "cpu_risk": "Low (~45ms avg CPU)"
        },
        {
            "path": "/quizzes",
            "file": "src/app/quizzes/page.tsx",
            "type": "Page",
            "category": "Assessment",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Public / Optional",
            "auth_desc": "Directory of all quizzes. Shows attempt history and scores for signed-in learners.",
            "bindings": ["DB", "ASSETS"],
            "description": "Quizzes index across all lessons with verified score stars, attempt counts, and best scores.",
            "cpu_risk": "Low (~40ms avg CPU)"
        },
        {
            "path": "/quiz/[lessonId]",
            "file": "src/app/quiz/[lessonId]/page.tsx",
            "type": "Page",
            "category": "Assessment",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Public / Optional",
            "auth_desc": "Guests can take quiz with 0 XP; signed-in learners earn verified XP with atomic one-time finalization.",
            "bindings": ["DB", "ASSETS"],
            "description": "Interactive multiple-choice assessment with instant explanation, option randomization, and server-side scoring.",
            "cpu_risk": "Low-Moderate (~50-80ms avg CPU)"
        },
        {
            "path": "/exam/module/[id]",
            "file": "src/app/exam/module/[id]/page.tsx",
            "type": "Page",
            "category": "Assessment",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Signed-in Learner",
            "auth_desc": "Requires sign-in and completion of all lessons in the module.",
            "bindings": ["DB", "ASSETS"],
            "description": "Comprehensive module exam with timed questions, randomized choice sets, and module mastery badge unlock.",
            "cpu_risk": "Moderate (~70ms avg CPU)"
        },
        {
            "path": "/exam/final",
            "file": "src/app/exam/final/page.tsx",
            "type": "Page",
            "category": "Assessment",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Signed-in Learner",
            "auth_desc": "Requires 100% curriculum completion. 80%+ passing score required for certificate.",
            "bindings": ["DB", "ASSETS"],
            "description": "Final comprehensive exam covering all 12 modules. Successfully passing issues a cryptographic certificate record.",
            "cpu_risk": "Moderate (~80ms avg CPU)"
        },
        {
            "path": "/flashcards",
            "file": "src/app/flashcards/page.tsx",
            "type": "Page",
            "category": "Study Tools",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Public / Optional",
            "auth_desc": "Open flashcard deck. Personal schedule saved for signed-in learners.",
            "bindings": ["DB", "ASSETS"],
            "description": "Interactive digital flashcards for Python syntax, built-ins, and data structures with 3D flip animation.",
            "cpu_risk": "Low (~30ms avg CPU)"
        },
        {
            "path": "/review",
            "file": "src/app/review/page.tsx",
            "type": "Page",
            "category": "Study Tools",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Signed-in Learner (Strict)",
            "auth_desc": "Requires sign-in via requireUser. Redirects to /signin.",
            "bindings": ["DB", "ASSETS"],
            "description": "Spaced repetition (SM-2 based) review queue surfacing due quiz questions and syntax cards.",
            "cpu_risk": "Low-Moderate (~50ms avg CPU)"
        },
        {
            "path": "/leaderboard",
            "file": "src/app/leaderboard/page.tsx",
            "type": "Page",
            "category": "Social & Ranking",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Public / Optional",
            "auth_desc": "Publicly viewable top-20 ranking. Highlights current user position if signed in.",
            "bindings": ["DB (user_learning_stats)", "ASSETS"],
            "description": "Global XP leaderboard. Optimized in perf/free-plan-cpu to top-20 on a 2-hour window per isolate to avoid heavy table scans.",
            "cpu_risk": "Reduced (Previously expensive full table scan; now capped top-20 with 2hr window)"
        },
        {
            "path": "/certificate",
            "file": "src/app/certificate/page.tsx",
            "type": "Page",
            "category": "Certification",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Signed-in Learner",
            "auth_desc": "Requires signed-in learner with verified passing final exam.",
            "bindings": ["DB", "ASSETS"],
            "description": "Personal certificate dashboard showing issuance status, verification link, and PDF download button.",
            "cpu_risk": "Low (15.7ms avg CPU)"
        },
        {
            "path": "/certificate/verify",
            "file": "src/app/certificate/verify/page.tsx",
            "type": "Page",
            "category": "Certification",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Public",
            "auth_desc": "Public certificate search input form.",
            "bindings": ["ASSETS"],
            "description": "Public certificate verification search box to validate certificate hashes.",
            "cpu_risk": "Low (25.0ms avg CPU)"
        },
        {
            "path": "/certificate/verify/[id]",
            "file": "src/app/certificate/verify/[id]/page.tsx",
            "type": "Page",
            "category": "Certification",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Public",
            "auth_desc": "Public verification page. Returns minimal metadata (recipient name, issue date, validity status).",
            "bindings": ["DB", "ASSETS"],
            "description": "Public certificate proof page with tamper-evident cryptographic hash badge.",
            "cpu_risk": "Low (~25ms avg CPU)"
        },

        # --- USER WORKSPACE & PROGRESS ---
        {
            "path": "/dashboard",
            "file": "src/app/dashboard/page.tsx",
            "type": "Page",
            "category": "Personal Workspace",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Signed-in Learner (Strict)",
            "auth_desc": "Requires valid session cookie. Redirects unauthenticated users to /signin.",
            "bindings": ["DB", "ASSETS"],
            "description": "Main learner hub showing current module progress, continue-learning shortcut, XP velocity, streaks, and bookmarks.",
            "cpu_risk": "HIGH (22 CPU limit exceeded incidents in tail logs! Complex aggregation of streaks and stats)"
        },
        {
            "path": "/account",
            "file": "src/app/account/page.tsx",
            "type": "Page",
            "category": "Personal Workspace",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Signed-in Learner (Strict)",
            "auth_desc": "Requires valid session. Re-authenticates for destructive erasure.",
            "bindings": ["DB", "R2", "ASSETS"],
            "description": "User profile settings: name updates, password changes, Google account linking, storage quotas, and self-service account deletion.",
            "cpu_risk": "HIGH (15 CPU limit exceeded incidents; password re-hash and deletion flows)"
        },
        {
            "path": "/xp",
            "file": "src/app/xp/page.tsx",
            "type": "Page",
            "category": "Personal Workspace",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Signed-in Learner",
            "auth_desc": "Requires session. Shows personal XP ledger.",
            "bindings": ["DB", "ASSETS"],
            "description": "Detailed XP breakdown: daily streak calendar, module completion awards, quiz XP, and ranking eligibility.",
            "cpu_risk": "Low (25.0ms avg CPU)"
        },
        {
            "path": "/achievements",
            "file": "src/app/achievements/page.tsx",
            "type": "Page",
            "category": "Personal Workspace",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Signed-in Learner",
            "auth_desc": "Requires session to view unlocked badges.",
            "bindings": ["DB", "ASSETS"],
            "description": "Visual trophy cabinet with unlocked achievement badges, criteria, and completion dates.",
            "cpu_risk": "Low (~30ms avg CPU)"
        },
        {
            "path": "/bookmarks",
            "file": "src/app/bookmarks/page.tsx",
            "type": "Page",
            "category": "Personal Workspace",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Signed-in Learner",
            "auth_desc": "Requires session to load saved bookmarks.",
            "bindings": ["DB", "ASSETS"],
            "description": "Personal library of bookmarked lessons, cheatsheets, and reference methods with quick navigation.",
            "cpu_risk": "Low (~35ms avg CPU)"
        },
        {
            "path": "/notes",
            "file": "src/app/notes/page.tsx",
            "type": "Page",
            "category": "Personal Workspace",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Signed-in Learner",
            "auth_desc": "Requires session to view and edit notes.",
            "bindings": ["DB", "ASSETS"],
            "description": "Personal markdown study notes organizer linked to specific lessons and modules.",
            "cpu_risk": "Low (~30ms avg CPU)"
        },
        {
            "path": "/saved",
            "file": "src/app/saved/page.tsx",
            "type": "Page",
            "category": "Personal Workspace",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Signed-in Learner",
            "auth_desc": "Requires session to load saved code snippets.",
            "bindings": ["DB", "ASSETS"],
            "description": "Saved Python code snippets and playground scripts catalog.",
            "cpu_risk": "Low (~28ms avg CPU)"
        },
        {
            "path": "/files",
            "file": "src/app/files/page.tsx",
            "type": "Page",
            "category": "Personal Workspace",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Signed-in Learner",
            "auth_desc": "Requires session to manage uploaded files.",
            "bindings": ["DB", "R2", "ASSETS"],
            "description": "File manager: upload datasets (CSV, JSON, TXT up to 10MB), view storage quota (100MB per learner), download and share files.",
            "cpu_risk": "Low (27.1ms avg CPU; R2 operations stream independently)"
        },
        {
            "path": "/notifications",
            "file": "src/app/notifications/page.tsx",
            "type": "Page",
            "category": "Personal Workspace",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Signed-in Learner",
            "auth_desc": "Requires session to view unread alerts and mark read.",
            "bindings": ["DB", "ASSETS"],
            "description": "System release announcements, course version updates, and achievement notifications.",
            "cpu_risk": "Low (~25ms avg CPU)"
        },

        # --- AUTHENTICATION FLOW ---
        {
            "path": "/signin",
            "file": "src/app/signin/page.tsx",
            "type": "Page",
            "category": "Authentication",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Guest Only",
            "auth_desc": "Accessible only when logged out. Redirects authenticated users to /dashboard.",
            "bindings": ["DB", "Turnstile", "ASSETS"],
            "description": "Sign-in portal with email/password authentication, Google OAuth button, and Turnstile CAPTCHA bot protection.",
            "cpu_risk": "CRITICAL (31 CPU limit kills in tail logs! PBKDF2 hash verification consumes 161.7ms avg CPU)"
        },
        {
            "path": "/signup",
            "file": "src/app/signup/page.tsx",
            "type": "Page",
            "category": "Authentication",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Guest Only",
            "auth_desc": "Accessible only when logged out. Redirects authenticated users to /dashboard.",
            "bindings": ["DB", "Turnstile", "ASSETS"],
            "description": "Learner registration form with password complexity validation, Turnstile challenge, and automatic session issuance.",
            "cpu_risk": "CRITICAL (39 CPU limit kills in tail logs! PBKDF2 600,000-round hashing reaches 203.5ms avg CPU)"
        },
        {
            "path": "/forgot",
            "file": "src/app/forgot/page.tsx",
            "type": "Page",
            "category": "Authentication",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Guest Only",
            "auth_desc": "Accessible only when logged out. Redirects authenticated users to /dashboard.",
            "bindings": ["DB", "Turnstile", "ASSETS"],
            "description": "Password recovery initiation form generating secure recovery tokens.",
            "cpu_risk": "Moderate (~50ms avg CPU)"
        },

        # --- ADMIN & MODERATION ---
        {
            "path": "/admin",
            "file": "src/app/admin/page.tsx",
            "type": "Page",
            "category": "Administration",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Administrator Only",
            "auth_desc": "Strict requireAdmin() gate; matches exact ADMIN_EMAIL with primary database CAS.",
            "bindings": ["DB", "R2", "ASSETS"],
            "description": "Executive administration console: user stats, storage consumption, active sessions, and system metrics.",
            "cpu_risk": "HIGH (20 CPU limit kills in tail logs! Complex admin dashboard queries)"
        },
        {
            "path": "/admin/activity",
            "file": "src/app/admin/activity/page.tsx",
            "type": "Page",
            "category": "Administration",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Administrator Only",
            "auth_desc": "Strict requireAdmin() check.",
            "bindings": ["DB", "ASSETS"],
            "description": "Real-time platform activity log showing logins, completed lessons, exam submissions, and security events.",
            "cpu_risk": "Moderate (~60ms avg CPU)"
        },
        {
            "path": "/admin/feedback",
            "file": "src/app/admin/feedback/page.tsx",
            "type": "Page",
            "category": "Administration",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Administrator Only",
            "auth_desc": "Strict requireAdmin() check.",
            "bindings": ["DB", "ASSETS"],
            "description": "Moderation inbox for student feedback, bug reports, and lesson ratings.",
            "cpu_risk": "Low (~35ms avg CPU)"
        },
        {
            "path": "/admin/files",
            "file": "src/app/admin/files/page.tsx",
            "type": "Page",
            "category": "Administration",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Administrator Only",
            "auth_desc": "Strict requireAdmin() check.",
            "bindings": ["DB", "R2", "ASSETS"],
            "description": "Global storage audit: file quarantine management, abuse reports, and forced R2 deletions.",
            "cpu_risk": "Moderate (~45ms avg CPU)"
        },
        {
            "path": "/admin/learners",
            "file": "src/app/admin/learners/page.tsx",
            "type": "Page",
            "category": "Administration",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Administrator Only",
            "auth_desc": "Strict requireAdmin() check.",
            "bindings": ["DB", "ASSETS"],
            "description": "Directory of registered learners with pagination, search by email/username, and status toggles.",
            "cpu_risk": "Moderate (~50ms avg CPU)"
        },
        {
            "path": "/admin/notifications",
            "file": "src/app/admin/notifications/page.tsx",
            "type": "Page",
            "category": "Administration",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Administrator Only",
            "auth_desc": "Strict requireAdmin() check.",
            "bindings": ["DB", "ASSETS"],
            "description": "Broadcast notification authoring tool to broadcast release notes to all learners.",
            "cpu_risk": "Low (~30ms avg CPU)"
        },
        {
            "path": "/admin/recovery",
            "file": "src/app/admin/recovery/page.tsx",
            "type": "Page",
            "category": "Administration",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Administrator Only",
            "auth_desc": "Strict requireAdmin() check.",
            "bindings": ["DB", "ASSETS"],
            "description": "Manual account recovery authorization workflow for locked-out learners.",
            "cpu_risk": "Low (~35ms avg CPU)"
        },
        {
            "path": "/admin/reports",
            "file": "src/app/admin/reports/page.tsx",
            "type": "Page",
            "category": "Administration",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Administrator Only",
            "auth_desc": "Strict requireAdmin() check.",
            "bindings": ["DB", "R2", "ASSETS"],
            "description": "System health and telemetry audit reports, storage limits, and D1 cost reports.",
            "cpu_risk": "Moderate (~60ms avg CPU)"
        },
        {
            "path": "/admin/users/[id]",
            "file": "src/app/admin/users/[id]/page.tsx",
            "type": "Page",
            "category": "Administration",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Administrator Only",
            "auth_desc": "Strict requireAdmin() check.",
            "bindings": ["DB", "R2", "ASSETS"],
            "description": "Detailed learner profile inspector: session revocations, role promotion/demotion, and force-name-change flags.",
            "cpu_risk": "Moderate (~50ms avg CPU)"
        },
        {
            "path": "/admin/users/[id]/timers",
            "file": "src/app/admin/users/[id]/timers/page.tsx",
            "type": "Page",
            "category": "Administration",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Administrator Only",
            "auth_desc": "Strict requireAdmin() check.",
            "bindings": ["DB", "ASSETS"],
            "description": "Manage per-lesson study timers for a specific learner.",
            "cpu_risk": "Low (~30ms avg CPU)"
        },
        {
            "path": "/_logs",
            "file": "src/app/_logs/page.tsx",
            "type": "Page",
            "category": "Administration",
            "render": "Dynamic SSR",
            "cache": "Private, no-store",
            "auth": "Administrator Only",
            "auth_desc": "Access restricted to administrators.",
            "bindings": ["LOGDB / DB"],
            "description": "Built-in application request and error log viewer.",
            "cpu_risk": "Moderate (~40ms avg CPU)"
        },

        # --- API ENDPOINTS ---
        {
            "path": "/api/curriculum/[version]",
            "file": "src/app/api/curriculum/[version]/route.ts",
            "type": "API Route",
            "category": "Curriculum API",
            "render": "Content-Addressed Dynamic",
            "cache": "PUBLIC IMMUTABLE (1 Year) + SWR (86,400s)",
            "auth": "Public",
            "auth_desc": "Cookie-free public catalog. Excluded from CSP middleware to allow edge caching.",
            "bindings": ["Cloudflare Cache API"],
            "description": "Immutable public curriculum metadata (modules and lesson titles). Content-addressed by SHA-256 hash. Returns 304 if ETag matches.",
            "cpu_risk": "Minimal (Served directly from Cloudflare Edge Cache)"
        },
        {
            "path": "/api/curriculum/latest",
            "file": "src/app/api/curriculum/latest/route.ts",
            "type": "API Route",
            "category": "Curriculum API",
            "render": "Dynamic API",
            "cache": "PUBLIC (60s) + SWR (60s)",
            "auth": "Public",
            "auth_desc": "Cookie-free pointer to latest curriculum SHA-256 version.",
            "bindings": ["Cloudflare Cache API"],
            "description": "Returns current active curriculum version hash and URL. Cached at edge for 60 seconds.",
            "cpu_risk": "Minimal (Lightweight pointer; edge cached)"
        },
        {
            "path": "/api/certificate/verify/[id]",
            "file": "src/app/api/certificate/verify/[id]/route.ts",
            "type": "API Route",
            "category": "Certification API",
            "render": "Dynamic API",
            "cache": "Private, no-store",
            "auth": "Public",
            "auth_desc": "Publicly accessible by certificate ID. Does not require cookies.",
            "bindings": ["DB"],
            "description": "Validates certificate issuance record by ID. Returns JSON with valid status, recipient, course name, and timestamp.",
            "cpu_risk": "Low (Fast single-row D1 indexed lookup; ~15ms avg CPU)"
        },
        {
            "path": "/api/files/upload",
            "file": "src/app/api/files/upload/route.ts",
            "type": "API Route",
            "category": "Storage API",
            "render": "Dynamic API",
            "cache": "Private, no-store",
            "auth": "Signed-in Learner (Strict)",
            "auth_desc": "Requires valid session cookie AND exact matching Origin header (CSRF defense).",
            "bindings": ["DB", "R2 (BUCKET)"],
            "description": "Streams raw file uploads directly to R2 after atomic quota check (max 10MB per file, 100MB per learner). Whitelist of 56 safe file types.",
            "cpu_risk": "Low (Direct binary stream; no heavy memory buffering)"
        },
        {
            "path": "/api/files/[id]",
            "file": "src/app/api/files/[id]/route.ts",
            "type": "API Route",
            "category": "Storage API",
            "render": "Dynamic API",
            "cache": "Private, no-store",
            "auth": "Owner or Authorized Recipient",
            "auth_desc": "Requires session cookie; checks ownership and active share grants.",
            "bindings": ["DB", "R2 (BUCKET)"],
            "description": "Authenticates learner, validates authorization, and streams byte ranges directly from Cloudflare R2 bucket with attachment disposition.",
            "cpu_risk": "Low (Streamed HTTP response with 200 or 206 byte-range)"
        },
        {
            "path": "/api/auth/google",
            "file": "src/app/api/auth/google/route.ts",
            "type": "API Route",
            "category": "Authentication API",
            "render": "Dynamic API",
            "cache": "Private, no-store",
            "auth": "Public / Linked Account",
            "auth_desc": "Sign-in mode is open; link mode requires active session.",
            "bindings": ["Google OAuth credentials", "Cookies"],
            "description": "Initiates Google OAuth 2.0 flow: generates cryptographic PKCE verifier, nonce, and state cookie, then 307 redirects to Google.",
            "cpu_risk": "Low (~15ms avg CPU; fast crypto redirect)"
        },
        {
            "path": "/api/auth/google/callback",
            "file": "src/app/api/auth/google/callback/route.ts",
            "type": "API Route",
            "category": "Authentication API",
            "render": "Dynamic API",
            "cache": "Private, no-store",
            "auth": "OAuth State Bearer",
            "auth_desc": "Validates state/PKCE cookie against Google code; mints authenticated session cookie.",
            "bindings": ["DB", "Google OAuth credentials"],
            "description": "Exchanges authorization code for Google ID token, verifies user claims, creates or matches learner record, and sets session cookie.",
            "cpu_risk": "Moderate (Network roundtrip to Google + D1 user touch; ~60ms avg CPU)"
        },
        {
            "path": "/api/health",
            "file": "src/app/api/health/route.ts",
            "type": "API Route",
            "category": "Operations API",
            "render": "Dynamic API",
            "cache": "Private, no-store",
            "auth": "Public (liveness) / Token (readiness)",
            "auth_desc": "GET /api/health is unauthenticated liveness (200 OK). GET /api/health?ready=1 requires HEALTH_CHECK_TOKEN bearer header.",
            "bindings": ["DB", "R2 (binding presence)"],
            "description": "Cloudflare Worker liveness & protected readiness probe. Protected mode tests D1 and R2 binding presence without logging sensitive data.",
            "cpu_risk": "Minimal (Zero I/O on liveness; <2ms CPU)"
        },
        {
            "path": "/api/internal/maintenance",
            "file": "src/app/api/internal/maintenance/route.ts",
            "type": "API Route",
            "category": "Operations API",
            "render": "Dynamic API",
            "cache": "Private, no-store",
            "auth": "Machine Token Bearer (Strict)",
            "auth_desc": "Requires CRON_SECRET bearer authorization header.",
            "bindings": ["DB", "R2"],
            "description": "Triggered by hourly Cloudflare cron trigger: purges deleted object cleanup queue, sweeps stale sessions, and refreshes daily summary leases.",
            "cpu_risk": "Low (Bounded batched deletes; ~20ms CPU)"
        },
        {
            "path": "/api/telemetry",
            "file": "src/app/api/telemetry/route.ts",
            "type": "API Route",
            "category": "Operations API",
            "render": "Dynamic API",
            "cache": "Private, no-store",
            "auth": "Exact Origin Header",
            "auth_desc": "Requires matching app Origin header. Enforces distributed rate budgets.",
            "bindings": ["Telemetry event logger"],
            "description": "Ingests anonymous client-side error digests and performance milestones (capped at 1KiB per event).",
            "cpu_risk": "Minimal (<5ms CPU)"
        },

        # --- STATIC & INFRASTRUCTURE ---
        {
            "path": "/_next/static/**",
            "file": "Emitted build chunks (.next/static)",
            "type": "Static Asset",
            "category": "Static Infrastructure",
            "render": "Precompiled Static",
            "cache": "PUBLIC IMMUTABLE (1 Year)",
            "auth": "Public",
            "auth_desc": "Unrestricted static content. Served with Access-Control-Allow-Origin: *.",
            "bindings": ["ASSETS"],
            "description": "Fingerprinted client JavaScript bundles, CSS stylesheets, and precompiled media.",
            "cpu_risk": "Zero worker execution (Direct Cloudflare edge asset serve)"
        },
        {
            "path": "/icon.svg, /favicon.svg, /apple-icon.svg",
            "file": "public/favicon.svg, public/icon.svg",
            "type": "Static Asset",
            "category": "Static Infrastructure",
            "render": "Static File",
            "cache": "PUBLIC (Edge Cached)",
            "auth": "Public",
            "auth_desc": "Unrestricted browser asset.",
            "bindings": ["ASSETS"],
            "description": "Platform favicon and touch icons. Excluded from CSP middleware.",
            "cpu_risk": "Zero worker execution"
        },
        {
            "path": "/llms.txt",
            "file": "public/llms.txt",
            "type": "Static Asset",
            "category": "Static Infrastructure",
            "render": "Static File",
            "cache": "PUBLIC (Edge Cached)",
            "auth": "Public",
            "auth_desc": "Publicly accessible text file for LLM documentation indexing.",
            "bindings": ["ASSETS"],
            "description": "Machine-readable platform guide formatted for LLM agent discovery.",
            "cpu_risk": "Zero worker execution"
        },
        {
            "path": "/robots.txt",
            "file": "src/lib/seo.ts & public",
            "type": "Static Asset",
            "category": "Static Infrastructure",
            "render": "Static / Dynamic Generator",
            "cache": "Public",
            "auth": "Public",
            "auth_desc": "Search engine crawler instructions.",
            "bindings": ["ASSETS"],
            "description": "Controls search engine crawler indexing rules and sitemap pointers.",
            "cpu_risk": "Low (170ms in tail logs due to initial generation)"
        }
    ]

    # Populate telemetry
    for r in routes:
        t = get_route_telemetry(r["path"])
        r["telemetry"] = t

    return routes

if __name__ == "__main__":
    r = build_routes_manifest()
    print(f"Built manifest with {len(r)} comprehensive route entries.")
