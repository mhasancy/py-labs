import type { Metadata } from "next";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Cookie,
  Cpu,
  Database,
  Eye,
  FileCode,
  HardDrive,
  KeyRound,
  Lock,
  Server,
  Shield,
  Trophy,
  UserCheck,
  UserX,
} from "lucide-react";
import {
  LegalBox,
  LegalCode,
  LegalHero,
  LegalList,
  LegalPrinciple,
  LegalPrinciples,
  LegalSection,
  type LegalSectionLink,
} from "@/components/legal";
import { PrivacyContact } from "@/components/privacy-contact";

export const metadata: Metadata = {
  title: "Privacy Policy | PyLabs",
  description:
    "PyLabs Privacy Policy: transparent data practices, client-side Python execution, zero ad tracking, and user data rights.",
};

const SECTIONS: LegalSectionLink[] = [
  { id: "information-we-collect", title: "Information We Collect" },
  { id: "code-execution", title: "How We Execute Your Python Code" },
  { id: "infrastructure", title: "Infrastructure & Data Storage Security" },
  { id: "cookies", title: "Cookies & Session Management" },
  { id: "data-rights", title: "Your Data Rights & Self-Service Erasure" },
  { id: "retention", title: "Data Retention & Recovery Lifecycle" },
  { id: "providers", title: "Providers & Age Eligibility" },
  { id: "contact", title: "Contact & Privacy Requests" },
];

/** Section props by position, so the contents window and the headings cannot drift. */
function section(index: number) {
  const { id, title } = SECTIONS[index];
  return { id, title, index };
}

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-10">
      <LegalHero
        id="privacy-title"
        eyebrow="Legal & Privacy"
        title="Privacy Policy"
        updated="November 28, 2026"
        lede="A clear, transparent breakdown of how your learning data is handled, protected, and removed."
        sections={SECTIONS}
      />

      <LegalPrinciples label="Our privacy commitments">
        <LegalPrinciple icon={Shield} tone="primary" badge="Guaranteed" badgeTone="good" title="No Data Selling">
          We never sell, rent, monetize, or share your personal information or learning activity with advertisers or data brokers.
        </LegalPrinciple>
        <LegalPrinciple icon={Cpu} tone="success" badge="Local Pyodide" badgeTone="good" title="Client-Side Execution">
          Python scripts run locally inside your browser via WebAssembly. Unsaved code runs on an isolated origin and never touches our servers.
        </LegalPrinciple>
        <LegalPrinciple icon={Lock} tone="warning" badge="Privacy First" title="Optional Email">
          Register with just a unique username and password. An email address is entirely optional and never required to learn or earn certificates.
        </LegalPrinciple>
      </LegalPrinciples>

      <LegalSection
        {...section(0)}
        lede="We only collect data necessary to maintain your account, track progress, and support your learning:"
        badge="Data Inventory"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <LegalBox icon={UserCheck} title="Account & Profile">
            <LegalList>
              <li>Unique username &amp; industry-standard hashed passwords (PBKDF2).</li>
              <li>Optional display name, institution, and daily learning goal.</li>
              <li>Optional Google OAuth identity or email used strictly for sign-in/recovery.</li>
            </LegalList>
          </LegalBox>
          <LegalBox icon={ClipboardList} iconTone="success" title="Learning Progress & Records">
            <LegalList>
              <li>Completed lessons, streak counters, and achievements.</li>
              <li>Quiz answers and server-scored exam submissions, plus a spaced review schedule for questions you missed.</li>
              <li>Lab practice results you save (self-reported, they earn no XP).</li>
              <li>An XP history: one record per award (lesson, quiz or exam), with the season and course it counted toward.</li>
              <li>Season leaderboard standings: your season XP and, once a season closes, your final rank on each board.</li>
              <li>Cryptographically verified graduation certificates issued to your name.</li>
            </LegalList>
          </LegalBox>
          <LegalBox icon={FileCode} title="Saved Files & Notes">
            <LegalList>
              <li>Python scripts saved from the Playground into PyLabs Cloud Drive.</li>
              <li>Personal markdown notes written alongside curriculum lessons.</li>
              <li>Explicitly uploaded project datasets and reference files within your 100 MiB allowance.</li>
            </LegalList>
          </LegalBox>
          <LegalBox icon={KeyRound} iconTone="warning" title="Security, Telemetry & Feedback">
            <LegalList>
              <li>Hashed security question answers and optional SMS phone number for account recovery.</li>
              <li>User-submitted feedback: message text, optional screenshot image, and device telemetry (OS, browser, screen resolution, viewport, IP, and page URL) retained for 30 days solely for debugging.</li>
              <li>Display &amp; accessibility preferences: text zoom level (global and per-page) stored in local browser storage and synced to your profile.</li>
              <li>Anonymous 7-day aggregate runtime crash counters (excludes learner code and stacks).</li>
            </LegalList>
          </LegalBox>
        </div>
      </LegalSection>

      <LegalSection
        {...section(1)}
        lede="Complete isolation between code execution and your account credentials:"
        badge="Browser WebAssembly"
        badgeTone="good"
      >
        <LegalBox icon={CheckCircle2} tone="success" title="Local Execution, Explicit Persistence">
          <ol className="grid gap-3 pt-1 sm:grid-cols-3">
            <li className="space-y-1 rounded-lg border border-border-subtle bg-card p-3">
              <span className="block font-semibold text-foreground">1. Sandboxed Worker</span>
              <p>Code runs in a disposable Web Worker inside an independent runner origin iframe. It cannot access your session cookies or tokens.</p>
            </li>
            <li className="space-y-1 rounded-lg border border-border-subtle bg-card p-3">
              <span className="block font-semibold text-foreground">2. Zero Server Execution</span>
              <p>PyLabs never executes student Python scripts on application backend servers, eliminating arbitrary execution telemetry.</p>
            </li>
            <li className="space-y-1 rounded-lg border border-border-subtle bg-card p-3">
              <span className="block font-semibold text-foreground">3. Explicit Saving</span>
              <p>Running code alone does not transmit it. Code is only uploaded when you explicitly click Save or submit a practice challenge.</p>
            </li>
          </ol>
        </LegalBox>
      </LegalSection>

      <LegalSection
        {...section(2)}
        lede="Built on modern, serverless edge infrastructure with strict encryption:"
        badge="Edge Secured"
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <LegalBox icon={Database} title="Cloudflare D1 Database">
            <p>Encrypted SQLite database engine storing relational progress, quiz attempts, and user credentials with strict parameterized query boundaries.</p>
          </LegalBox>
          <LegalBox icon={HardDrive} title="Cloudflare R2 Storage">
            <p>Private, S3-compatible encrypted object storage for Cloud Drive scripts and files. Downloads require authenticated authorization checks.</p>
          </LegalBox>
          <LegalBox icon={Server} title="Encrypted in Transit">
            <p>All production traffic requires HTTPS with modern TLS cipher suites. Client-forwarded IP headers are not trusted; Cloudflare supplies the connecting IP used for rate limits.</p>
          </LegalBox>
        </div>
      </LegalSection>

      <LegalSection
        {...section(3)}
        lede="Minimal, first-party functional cookies with zero advertising tracking:"
        badge="No Ad Trackers"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <LegalBox icon={Cookie} tone="success" title="What We Use (Essential & Accessibility Only)">
            <LegalList>
              <li><strong>Session Cookie:</strong> Host-only, <LegalCode>Secure</LegalCode>, <LegalCode>HttpOnly</LegalCode>, <LegalCode>SameSite=Lax</LegalCode> token for authenticated access.</li>
              <li><strong>Theme Preference:</strong> A cookie that stores your chosen theme (<LegalCode>light</LegalCode> or <LegalCode>dark</LegalCode>).</li>
              <li><strong>Pause Motion:</strong> A cookie that remembers when you pause page animations.</li>
              <li><strong>Accessibility &amp; Font Size:</strong> Stores your text zoom scaling factor in a cookie and <LegalCode>localStorage</LegalCode> and syncs it to your account so pages render at your preferred reading size.</li>
              <li><strong>Lesson Activity Ticks:</strong> Which lesson activities you finished, kept only in this browser&apos;s <LegalCode>localStorage</LegalCode>; never sent to our servers.</li>
              <li><strong>Sign-Out Invalidation:</strong> Signing out revokes tokens immediately; &quot;Sign out all devices&quot; revokes all bearer sessions.</li>
              <li><strong>Device Labels:</strong> Each sign-in stores a short device name, device type, operating system and browser (for example &quot;iPhone, Mobile, iOS 17.4, Safari&quot;) so you can recognise it under Active Logins &amp; Sessions. The full browser identification string is not stored, and the labels are deleted with the session.</li>
            </LegalList>
          </LegalBox>
          <LegalBox icon={AlertTriangle} iconTone="warning" title="What We NEVER Use">
            <LegalList>
              <li><strong>No Marketing Pixels:</strong> Zero Facebook, Google Ads, TikTok, or Twitter tracking tags.</li>
              <li><strong>No Cross-Site Profiling:</strong> We do not track what you do on external websites or apps.</li>
              <li><strong>No Fingerprinting:</strong> We do not construct hardware or canvas device fingerprint profiles.</li>
            </LegalList>
          </LegalBox>
        </div>
      </LegalSection>

      <LegalSection
        {...section(4)}
        lede="You retain complete ownership over your files, personal notes, and account:"
        badge="Full Control"
        badgeTone="good"
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <LegalBox icon={HardDrive} title="Export Anytime">
            <p>Download your saved scripts and files from PyLabs Drive at any time, and read every lesson note on your Notes page.</p>
          </LegalBox>
          <LegalBox icon={UserCheck} title="Manage Identity">
            <p>Update your display name, security questions, or linked Google sign-in at any time in Account Settings. To change your username, contact the operator.</p>
          </LegalBox>
          <LegalBox icon={UserX} tone="danger" title="Self-Service Deletion">
            <p>Delete your account in Account Settings with recent authentication. Permanently erases your profile, progress, XP history, season standings, certs, and queues files for R2 purge.</p>
          </LegalBox>
        </div>
      </LegalSection>

      <LegalSection
        {...section(5)}
        lede="Automated lifecycle jobs ensure stale data is continuously expunged:"
        badge="Lifecycle Rules"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <LegalBox icon={Clock} title="30-Day Feedback Purge" tag={{ label: "Hourly Sweeper" }}>
            <p>User feedback submissions and attached screenshots are automatically deleted after 30 days by a scheduled background sweeper. Account-linked feedback is purged immediately upon account deletion.</p>
          </LegalBox>
          <LegalBox icon={Server} title="7-Day Diagnostic Window" tag={{ label: "Anonymized" }}>
            <p>Runtime failure event logs contain only anonymous release IDs and error types (no user code, inputs, or URLs) and automatically expire after 7 days.</p>
          </LegalBox>
          <LegalBox icon={ClipboardList} title="Active Learning Records" tag={{ label: "Duration of Account" }}>
            <p>Progress records, your XP history, and certificates remain intact while your account is active. Public verification records show only recipient name, course, issue date, and hash.</p>
          </LegalBox>
          <LegalBox icon={Trophy} title="Season Final Standings" tag={{ label: "Duration of Account" }}>
            <p>When a season ends, its final standings are archived with your account ID, rank, and season XP only, never your name. Names come from your current profile, so a rename, an exclusion, or account deletion also applies to past seasons. Deleting your account removes your archived rows; other learners keep their original ranks.</p>
          </LegalBox>
          <LegalBox icon={Eye} title="Leaderboard Visibility" tag={{ label: "Public Boards" }}>
            <p>Season and all-time leaderboards are public, including to visitors who are not signed in, and show your display name, XP, and rank. Season badges are shown from the archived standings. You can ask the operator (section 8) to exclude your account from every board, current and past.</p>
          </LegalBox>
          <LegalBox icon={Database} title="Backup Retention" tag={{ label: "Isolated Archive" }}>
            <p>Database recovery snapshots expire under deployment retention policies. When a database restore is rehearsed, user erasure records are reapplied before making any restored database live.</p>
          </LegalBox>
        </div>
      </LegalSection>

      <LegalSection
        {...section(6)}
        lede="Our trusted infrastructure processors and learner age requirements:"
        badge="Compliance"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <LegalBox title="Infrastructure Providers">
            <LegalList>
              <li><strong>Cloudflare:</strong> Edge Workers, D1 database, R2 file storage, static assets, and optional cookieless Web Analytics (performance beacon only, no advertising identifiers).</li>
              <li><strong>Google OAuth (Optional):</strong> Only when you choose to connect Google sign-in.</li>
              <li><strong>SMS Gateway (Optional):</strong> Receives phone numbers solely to transmit password reset OTPs.</li>
              <li><strong>WhatsApp Support:</strong> Directly handles learner inquiries when initiated.</li>
            </LegalList>
          </LegalBox>
          <LegalBox title="Supported Learner Ages">
            <LegalList>
              <li><strong>Adults (18+):</strong> Full self-service account registration.</li>
              <li><strong>Teens (13–17):</strong> Permitted with appropriate parent or guardian authorization.</li>
              <li><strong>Under 13:</strong> Accounts for children under 13 are not supported; we do not provide verified parental consent workflows.</li>
              <li><strong>Schools &amp; Institutions:</strong> Must contact the platform operator prior to uploading student rosters.</li>
            </LegalList>
          </LegalBox>
        </div>
      </LegalSection>

      <LegalSection
        {...section(7)}
        lede="Have questions or need assistance with your data? Reach out directly:"
        badge="Operator Support"
        badgeTone="primary"
      >
        <div className="rounded-xl border border-primary-border bg-card p-5 shadow-card">
          <PrivacyContact />
        </div>
      </LegalSection>
    </div>
  );
}
