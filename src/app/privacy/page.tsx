import type { Metadata } from "next";
import {
  Lock,
  Shield,
  Cpu,
  CheckCircle2,
  Database,
  HardDrive,
  Cookie,
  KeyRound,
  UserX,
  Clock,
  Server,
  UserCheck,
  AlertTriangle,
  FileCode,
  Sparkles,
} from "lucide-react";
import { Card, PageHeader, Badge } from "@/components/ui";
import { PrivacyContact } from "@/components/privacy-contact";
import { PageVisitTracker } from "@/components/page-visit-tracker";

export const metadata: Metadata = {
  title: "Privacy Policy | PyLabs",
  description:
    "PyLabs Privacy Policy: transparent data practices, client-side Python execution, zero ad tracking, and user data rights.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <PageHeader
        eyebrow="Legal & Privacy"
        title="Privacy Policy"
        lead="Last updated: September 14, 2026. A clear, transparent breakdown of how your learning data is handled, protected, and removed."
      />

      {/* Core Principles */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border/80 bg-gradient-to-b from-card to-bg-subtle/30 p-5 space-y-2.5 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Shield size={18} />
            </div>
            <Badge tone="good" className="text-[10px] font-semibold">Guaranteed</Badge>
          </div>
          <h2 className="font-bold text-fg text-sm">No Data Selling</h2>
          <p className="text-xs text-muted-fg leading-relaxed">
            We never sell, rent, monetize, or share your personal information or learning activity with advertisers or data brokers.
          </p>
        </div>

        <div className="rounded-2xl border border-border/80 bg-gradient-to-b from-card to-bg-subtle/30 p-5 space-y-2.5 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex size-9 items-center justify-center rounded-xl bg-good/10 text-good">
              <Cpu size={18} />
            </div>
            <Badge tone="good" className="text-[10px] font-semibold">Local Pyodide</Badge>
          </div>
          <h2 className="font-bold text-fg text-sm">Client-Side Execution</h2>
          <p className="text-xs text-muted-fg leading-relaxed">
            Python scripts run locally inside your browser via WebAssembly. Unsaved code runs on an isolated origin and never touches our servers.
          </p>
        </div>

        <div className="rounded-2xl border border-border/80 bg-gradient-to-b from-card to-bg-subtle/30 p-5 space-y-2.5 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex size-9 items-center justify-center rounded-xl bg-warn/10 text-warn">
              <Lock size={18} />
            </div>
            <Badge tone="neutral" className="text-[10px] font-semibold">Privacy First</Badge>
          </div>
          <h2 className="font-bold text-fg text-sm">Optional Email</h2>
          <p className="text-xs text-muted-fg leading-relaxed">
            Register with just a unique username and password. An email address is entirely optional and never required to learn or earn certificates.
          </p>
        </div>
      </div>

      <Card className="p-6 sm:p-8 space-y-8">
        {/* Section 1: Information We Collect */}
        <section className="space-y-4">
          <div className="flex items-center justify-between border-b border-border/60 pb-3">
            <div>
              <h2 className="text-lg font-bold text-fg">1. Information We Collect</h2>
              <p className="text-xs text-muted-fg mt-0.5">
                We only collect data necessary to maintain your account, track progress, and support your learning:
              </p>
            </div>
            <Badge tone="neutral" className="text-xs">Data Inventory</Badge>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            {/* Box 1: Account & Profile */}
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
              <div className="flex items-center gap-2 text-fg font-semibold">
                <UserCheck size={16} className="text-primary" />
                <span>Account &amp; Profile</span>
              </div>
              <ul className="space-y-1.5 text-muted-fg leading-relaxed">
                <li>• Unique username &amp; industry-standard hashed passwords (PBKDF2).</li>
                <li>• Optional display name, institution, and daily learning goal.</li>
                <li>• Optional Google OAuth identity or email used strictly for sign-in/recovery.</li>
              </ul>
            </div>

            {/* Box 2: Learning Progress */}
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
              <div className="flex items-center gap-2 text-fg font-semibold">
                <Sparkles size={16} className="text-good" />
                <span>Learning Progress &amp; Records</span>
              </div>
              <ul className="space-y-1.5 text-muted-fg leading-relaxed">
                <li>• Completed lessons, reading duration timer verifications, and streak counters.</li>
                <li>• Quiz answers, server-scored final exam submissions, and earned XP.</li>
                <li>• Cryptographically verified graduation certificates issued to your name.</li>
              </ul>
            </div>

            {/* Box 3: Files & Cloud Drive */}
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
              <div className="flex items-center gap-2 text-fg font-semibold">
                <FileCode size={16} className="text-primary" />
                <span>Saved Files &amp; Notes</span>
              </div>
              <ul className="space-y-1.5 text-muted-fg leading-relaxed">
                <li>• Python scripts saved from the Playground into PyLabs Cloud Drive.</li>
                <li>• Personal markdown notes written alongside curriculum lessons.</li>
                <li>• Explicitly uploaded project datasets and reference files within your 100 MiB allowance.</li>
              </ul>
            </div>

            {/* Box 4: Security, Telemetry & Diagnostics */}
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
              <div className="flex items-center gap-2 text-fg font-semibold">
                <KeyRound size={16} className="text-warn" />
                <span>Security, Telemetry &amp; Feedback</span>
              </div>
              <ul className="space-y-1.5 text-muted-fg leading-relaxed">
                <li>• Hashed security question answers and optional SMS phone number for account recovery.</li>
                <li>• User-submitted feedback: message text, optional screenshot image, and device telemetry (OS, browser, screen resolution, viewport, IP, and page URL) retained for 30 days solely for debugging.</li>
                <li>• Display &amp; accessibility preferences: text zoom level (global and per-page) stored in local browser storage and synced to your profile.</li>
                <li>• Anonymous 7-day aggregate runtime crash counters (excludes learner code and stacks).</li>
              </ul>
            </div>
          </div>
        </section>

        {/* Section 2: Code Execution */}
        <section className="space-y-4 border-t border-border/60 pt-6">
          <div className="flex items-center justify-between border-b border-border/60 pb-3">
            <div>
              <h2 className="text-lg font-bold text-fg">2. How We Execute Your Python Code</h2>
              <p className="text-xs text-muted-fg mt-0.5">
                Complete isolation between code execution and your account credentials:
              </p>
            </div>
            <Badge tone="good" className="text-xs">Browser WebAssembly</Badge>
          </div>

          <div className="rounded-2xl border border-good/30 bg-good/5 p-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="flex size-8 items-center justify-center rounded-lg bg-good/10 text-good">
                <CheckCircle2 size={18} />
              </div>
              <h3 className="font-bold text-sm text-fg">Local Execution, Explicit Persistence</h3>
            </div>
            <div className="grid gap-3 sm:grid-cols-3 text-xs text-muted-fg leading-relaxed pt-1">
              <div className="rounded-xl border border-border/60 bg-card p-3 space-y-1">
                <span className="font-semibold text-fg block">1. Sandboxed Worker</span>
                <p>Code runs in a disposable Web Worker inside an independent runner origin iframe. It cannot access your session cookies or tokens.</p>
              </div>
              <div className="rounded-xl border border-border/60 bg-card p-3 space-y-1">
                <span className="font-semibold text-fg block">2. Zero Server Execution</span>
                <p>PyLabs never executes student Python scripts on application backend servers, eliminating arbitrary execution telemetry.</p>
              </div>
              <div className="rounded-xl border border-border/60 bg-card p-3 space-y-1">
                <span className="font-semibold text-fg block">3. Explicit Saving</span>
                <p>Running code alone does not transmit it. Code is only uploaded when you explicitly click Save or submit a practice challenge.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Infrastructure Security */}
        <section className="space-y-4 border-t border-border/60 pt-6">
          <div className="flex items-center justify-between border-b border-border/60 pb-3">
            <div>
              <h2 className="text-lg font-bold text-fg">3. Infrastructure &amp; Data Storage Security</h2>
              <p className="text-xs text-muted-fg mt-0.5">
                Built on modern, serverless edge infrastructure with strict encryption:
              </p>
            </div>
            <Badge tone="neutral" className="text-xs">Edge Secured</Badge>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-fg">
                <Database size={16} className="text-primary" />
                <span>Cloudflare D1 Database</span>
              </div>
              <p className="text-muted-fg leading-relaxed">
                Encrypted SQLite database engine storing relational progress, quiz attempts, and user credentials with strict parameterized query boundaries.
              </p>
            </div>

            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-fg">
                <HardDrive size={16} className="text-primary" />
                <span>Cloudflare R2 Storage</span>
              </div>
              <p className="text-muted-fg leading-relaxed">
                Private, S3-compatible encrypted object storage for Cloud Drive scripts and files. Downloads require authenticated authorization checks.
              </p>
            </div>

            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-fg">
                <Server size={16} className="text-primary" />
                <span>Encrypted in Transit</span>
              </div>
              <p className="text-muted-fg leading-relaxed">
                All production traffic requires HTTPS with modern TLS cipher suites. Client-forwarded IP headers are untrusted; edge WAF protects against abuse.
              </p>
            </div>
          </div>
        </section>

        {/* Section 4: Cookies */}
        <section className="space-y-4 border-t border-border/60 pt-6">
          <div className="flex items-center justify-between border-b border-border/60 pb-3">
            <div>
              <h2 className="text-lg font-bold text-fg">4. Cookies &amp; Session Management</h2>
              <p className="text-xs text-muted-fg mt-0.5">
                Minimal, first-party functional cookies with zero advertising tracking:
              </p>
            </div>
            <Badge tone="neutral" className="text-xs">No Ad Trackers</Badge>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            <div className="rounded-xl border border-good/20 bg-good/5 p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-good">
                <Cookie size={16} />
                <span>What We Use (Essential &amp; Accessibility Only)</span>
              </div>
              <ul className="space-y-1.5 text-muted-fg leading-relaxed">
                <li>• <strong>Session Cookie:</strong> Host-only, <kbd className="font-mono text-[11px]">Secure</kbd>, <kbd className="font-mono text-[11px]">HttpOnly</kbd>, <kbd className="font-mono text-[11px]">SameSite=Lax</kbd> token for authenticated access.</li>
                <li>• <strong>Theme Preference:</strong> Stores your chosen theme (<kbd className="font-mono text-[11px]">light</kbd> or <kbd className="font-mono text-[11px]">dark</kbd>) locally.</li>
                <li>• <strong>Accessibility &amp; Font Size:</strong> Stores your text zoom scaling factor in <kbd className="font-mono text-[11px]">localStorage</kbd> and syncs to your account so pages render at your preferred comfortable reading size.</li>
                <li>• <strong>Sign-Out Invalidation:</strong> Signing out revokes tokens immediately; &quot;Sign out all devices&quot; revokes all bearer sessions.</li>
              </ul>
            </div>

            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-fg">
                <AlertTriangle size={16} className="text-warn" />
                <span>What We NEVER Use</span>
              </div>
              <ul className="space-y-1.5 text-muted-fg leading-relaxed">
                <li>• <strong>No Marketing Pixels:</strong> Zero Facebook, Google Ads, TikTok, or Twitter tracking tags.</li>
                <li>• <strong>No Cross-Site Profiling:</strong> We do not track what you do on external websites or apps.</li>
                <li>• <strong>No Fingerprinting:</strong> We do not construct hardware or canvas device fingerprint profiles.</li>
              </ul>
            </div>
          </div>
        </section>

        {/* Section 5: Data Rights & Deletion */}
        <section className="space-y-4 border-t border-border/60 pt-6">
          <div className="flex items-center justify-between border-b border-border/60 pb-3">
            <div>
              <h2 className="text-lg font-bold text-fg">5. Your Data Rights &amp; Self-Service Erasure</h2>
              <p className="text-xs text-muted-fg mt-0.5">
                You retain complete ownership over your files, personal notes, and account:
              </p>
            </div>
            <Badge tone="good" className="text-xs">Full Control</Badge>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-fg">
                <HardDrive size={16} className="text-primary" />
                <span>Export Anytime</span>
              </div>
              <p className="text-muted-fg leading-relaxed">
                Download all your Python scripts, notes, and datasets from PyLabs Drive whenever you need offline backups.
              </p>
            </div>

            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-fg">
                <UserCheck size={16} className="text-primary" />
                <span>Manage Identity</span>
              </div>
              <p className="text-muted-fg leading-relaxed">
                Update your display name, username, security questions, or linked OAuth identity at any time in Account Settings.
              </p>
            </div>

            <div className="rounded-xl border border-bad/30 bg-bad/5 p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-bad">
                <UserX size={16} />
                <span>Self-Service Deletion</span>
              </div>
              <p className="text-muted-fg leading-relaxed">
                Delete your account in Account Settings with recent authentication. Permanently erases your profile, progress, certs, and queues files for R2 purge.
              </p>
            </div>
          </div>
        </section>

        {/* Section 6: Retention Timeline */}
        <section className="space-y-4 border-t border-border/60 pt-6">
          <div className="flex items-center justify-between border-b border-border/60 pb-3">
            <div>
              <h2 className="text-lg font-bold text-fg">6. Data Retention &amp; Recovery Lifecycle</h2>
              <p className="text-xs text-muted-fg mt-0.5">
                Automated lifecycle jobs ensure stale data is continuously expunged:
              </p>
            </div>
            <Badge tone="neutral" className="text-xs">Lifecycle Rules</Badge>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-fg flex items-center gap-1.5">
                  <Clock size={15} className="text-primary" /> 30-Day Feedback Purge
                </span>
                <Badge tone="neutral" className="text-[10px]">Hourly Sweeper</Badge>
              </div>
              <p className="text-muted-fg leading-relaxed">
                User feedback submissions and attached screenshots are automatically deleted after 30 days by a scheduled background sweeper. Account-linked feedback is purged immediately upon account deletion.
              </p>
            </div>

            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-fg flex items-center gap-1.5">
                  <Server size={15} className="text-primary" /> 7-Day Diagnostic Window
                </span>
                <Badge tone="neutral" className="text-[10px]">Anonymized</Badge>
              </div>
              <p className="text-muted-fg leading-relaxed">
                Runtime failure event logs contain only anonymous release IDs and error types (no user code, inputs, or URLs) and automatically expire after 7 days.
              </p>
            </div>

            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-fg flex items-center gap-1.5">
                  <Sparkles size={15} className="text-primary" /> Active Learning Records
                </span>
                <Badge tone="neutral" className="text-[10px]">Duration of Account</Badge>
              </div>
              <p className="text-muted-fg leading-relaxed">
                Progress records, earned XP, and certificates remain intact while your account is active. Public verification records show only recipient name, course, issue date, and hash.
              </p>
            </div>

            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-fg flex items-center gap-1.5">
                  <Database size={15} className="text-primary" /> Backup Retention
                </span>
                <Badge tone="neutral" className="text-[10px]">Isolated Archive</Badge>
              </div>
              <p className="text-muted-fg leading-relaxed">
                Database recovery snapshots expire under deployment retention policies. When a database restore is rehearsed, user erasure records are reapplied before making any restored database live.
              </p>
            </div>
          </div>
        </section>

        {/* Section 7: Providers & Age Policy */}
        <section className="space-y-4 border-t border-border/60 pt-6">
          <div className="flex items-center justify-between border-b border-border/60 pb-3">
            <div>
              <h2 className="text-lg font-bold text-fg">7. Providers &amp; Age Eligibility</h2>
              <p className="text-xs text-muted-fg mt-0.5">
                Our trusted infrastructure processors and learner age requirements:
              </p>
            </div>
            <Badge tone="neutral" className="text-xs">Compliance</Badge>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
              <h3 className="font-semibold text-fg">Infrastructure Providers</h3>
              <ul className="space-y-1.5 text-muted-fg leading-relaxed">
                <li>• <strong>Cloudflare:</strong> Edge Workers, D1 database, R2 file storage, static assets, and optional cookieless Web Analytics (performance beacon only, no advertising identifiers).</li>
                <li>• <strong>Google OAuth (Optional):</strong> Only when you choose to connect Google sign-in.</li>
                <li>• <strong>SMS Gateway (Optional):</strong> Receives phone numbers solely to transmit password reset OTPs.</li>
                <li>• <strong>WhatsApp Support:</strong> Directly handles learner inquiries when initiated.</li>
              </ul>
            </div>

            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
              <h3 className="font-semibold text-fg">Supported Learner Ages</h3>
              <ul className="space-y-1.5 text-muted-fg leading-relaxed">
                <li>• <strong>Adults (18+):</strong> Full self-service account registration.</li>
                <li>• <strong>Teens (13–17):</strong> Permitted with appropriate parent or guardian authorization.</li>
                <li>• <strong>Under 13:</strong> Accounts for children under 13 are not supported; we do not provide verified parental consent workflows.</li>
                <li>• <strong>Schools &amp; Institutions:</strong> Must contact the platform operator prior to uploading student rosters.</li>
              </ul>
            </div>
          </div>
        </section>

        {/* Section 8: Contact & Support */}
        <section className="space-y-4 border-t border-border/60 pt-6">
          <div className="flex items-center justify-between border-b border-border/60 pb-3">
            <div>
              <h2 className="text-lg font-bold text-fg">8. Contact &amp; Privacy Requests</h2>
              <p className="text-xs text-muted-fg mt-0.5">
                Have questions or need assistance with your data? Reach out directly:
              </p>
            </div>
            <Badge tone="primary" className="text-xs">Operator Support</Badge>
          </div>

          <div className="rounded-xl border border-border/70 bg-card p-5 space-y-3">
            <PrivacyContact />
          </div>
        </section>
      </Card>

      <PageVisitTracker rewardKey="first_privacy" />
    </div>
  );
}

