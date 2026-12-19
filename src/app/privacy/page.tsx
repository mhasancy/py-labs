import type { Metadata } from "next";
import { Cookie, Database, Server } from "lucide-react";
import {
  LegalBox,
  LegalCode,
  LegalHero,
  LegalList,
  LegalPage,
  LegalPrinciple,
  LegalPrinciples,
  LegalSection,
  type LegalSectionLink,
} from "@/components/legal";
import { PrivacyContact } from "@/components/privacy-contact";

export const metadata: Metadata = {
  title: "Privacy policy",
  description:
    "PyLabs Privacy Policy: transparent data practices, client-side Python execution, zero ad tracking, and user data rights.",
};

const SECTIONS: LegalSectionLink[] = [
  { id: "information-we-collect", title: "Information we collect" },
  { id: "code-execution", title: "How we execute your Python code" },
  { id: "infrastructure", title: "Infrastructure and data storage security" },
  { id: "cookies", title: "Cookies and session management" },
  { id: "data-rights", title: "Your data rights and self-service erasure" },
  { id: "retention", title: "Data retention and recovery lifecycle" },
  { id: "providers", title: "Providers and age eligibility" },
  { id: "contact", title: "Contact and privacy requests" },
];

/** Section props by position, so the contents window and the headings cannot drift. */
function section(index: number) {
  const { id, title } = SECTIONS[index];
  return { id, title, index };
}

export default function PrivacyPolicyPage() {
  return (
    <LegalPage>
      <LegalHero
        id="privacy-title"
        title="Privacy policy"
        updated="December 12, 2026"
        lede="A clear, transparent breakdown of how your learning data is handled, protected, and removed."
        sections={SECTIONS}
      />

      <LegalPrinciples label="Our privacy commitments">
        <LegalPrinciple title="No data selling">
          We never sell, rent, monetize, or share your personal information or learning activity with advertisers or data brokers.
        </LegalPrinciple>
        <LegalPrinciple title="Client-side execution">
          Python scripts run locally inside your browser via WebAssembly. Unsaved code runs on an isolated origin and never touches our servers.
        </LegalPrinciple>
        <LegalPrinciple title="Optional email">
          Register with just a unique username and password. An email address is entirely optional and never required to learn or earn certificates.
        </LegalPrinciple>
      </LegalPrinciples>

      <LegalSection
        {...section(0)}
        lede="We only collect data necessary to maintain your account, track progress, and support your learning:"
      >
        <div className="grid gap-x-column gap-y-block lg:grid-cols-2">
          <LegalBox title="Account and profile">
            <LegalList>
              <li>Unique username &amp; industry-standard hashed passwords (PBKDF2).</li>
              <li>Optional display name, institution, and daily learning goal.</li>
              <li>Optional Google OAuth identity or email used strictly for sign-in/recovery.</li>
            </LegalList>
          </LegalBox>
          <LegalBox title="Learning progress and records">
            <LegalList>
              <li>Completed lessons, streak counters, and achievements.</li>
              <li>Quiz answers and server-scored exam submissions, plus a spaced review schedule for questions you missed.</li>
              <li>Lab practice results you save (self-reported, they earn no XP).</li>
              <li>An XP history: one record per award (lesson, quiz or exam), with the season and course it counted toward.</li>
              <li>Season leaderboard standings: your season XP and, once a season closes, your final rank on each board.</li>
              <li>Classes you make or join: the class name, its join code, and who is in it. When you share one of your own files, Playground programs or notes with a class, we record that share, and everyone in the class and its teacher can open that item until you stop sharing it, leave the class, or the class is deleted. A teacher can also remove it from the class. A teacher can write a private comment on a file you shared, which only you and that teacher can read; it is deleted with the share. If the teacher turns on the class board, people in that class see your short name and this season's XP there, unless you turn off Show me on the leaderboard.</li>
              <li>Cryptographically verified graduation certificates issued to your name.</li>
            </LegalList>
          </LegalBox>
          <LegalBox title="Saved files and notes">
            <LegalList>
              <li>Python scripts saved from the Playground into PyLabs Cloud Drive.</li>
              <li>Personal notes you write, kept with the lesson, module or course they are about, or as a general note.</li>
              <li>Explicitly uploaded project datasets and reference files within your 100 MiB allowance.</li>
            </LegalList>
          </LegalBox>
          <LegalBox title="Security, telemetry and feedback">
            <LegalList>
              <li>Hashed security question answers for account recovery. SMS phone recovery is paused: no new numbers are collected, and numbers saved earlier are kept until you delete your account.</li>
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
      >
        <LegalBox tone="success" title="Local execution, explicit persistence">
          <ol className="grid max-w-none gap-x-column gap-y-block pt-2 sm:grid-cols-3">
            <li className="space-y-1 border-t border-border-subtle pt-4">
              <span className="block font-semibold text-foreground">1. Sandboxed worker</span>
              <p>Code runs in a disposable Web Worker inside an independent runner origin iframe. It cannot access your session cookies or tokens.</p>
            </li>
            <li className="space-y-1 border-t border-border-subtle pt-4">
              <span className="block font-semibold text-foreground">2. Zero server execution</span>
              <p>PyLabs never executes student Python scripts on application backend servers, eliminating arbitrary execution telemetry.</p>
            </li>
            <li className="space-y-1 border-t border-border-subtle pt-4">
              <span className="block font-semibold text-foreground">3. Explicit saving</span>
              <p>Running code alone does not transmit it. Code is only uploaded when you explicitly click Save, submit a practice challenge, or ask for an AI hint.</p>
            </li>
          </ol>
        </LegalBox>
      </LegalSection>

      <LegalSection
        {...section(2)}
        lede="Built on modern, serverless edge infrastructure with strict encryption:"
      >
        <div className="grid gap-x-column gap-y-block lg:grid-cols-3">
          <LegalBox title="Cloudflare D1 database">
            <p>Encrypted SQLite database engine storing relational progress, quiz attempts, and user credentials with strict parameterized query boundaries.</p>
          </LegalBox>
          <LegalBox title="Cloudflare R2 storage">
            <p>Private, S3-compatible encrypted object storage for Cloud Drive scripts and files. Downloads require authenticated authorization checks.</p>
          </LegalBox>
          <LegalBox title="Encrypted in transit">
            <p>All production traffic requires HTTPS with modern TLS cipher suites. Client-forwarded IP headers are not trusted; Cloudflare supplies the connecting IP used for rate limits.</p>
          </LegalBox>
        </div>
      </LegalSection>

      <LegalSection
        {...section(3)}
        lede="Minimal, first-party functional cookies with zero advertising tracking:"
      >
        <div className="grid gap-x-column gap-y-block lg:grid-cols-2">
          <LegalBox tone="success" title="What we use (essential and accessibility only)">
            <LegalList>
              <li><strong>Session cookie:</strong> Host-only, <LegalCode>Secure</LegalCode>, <LegalCode>HttpOnly</LegalCode>, <LegalCode>SameSite=Lax</LegalCode> token for authenticated access. It lasts 30 days from your last visit and renews while you use the site, so you stay signed in; after 30 days away you sign in again. A second cookie, kept for one day, only records that the session cookie was already renewed today.</li>
              <li><strong>Theme preference:</strong> A cookie that stores your chosen theme (<LegalCode>light</LegalCode> or <LegalCode>dark</LegalCode>).</li>
              <li><strong>Pause motion:</strong> A cookie that remembers when you pause page animations.</li>
              <li><strong>Accessibility and font size:</strong> Stores your text zoom scaling factor in a cookie and <LegalCode>localStorage</LegalCode> and syncs it to your account so pages render at your preferred reading size.</li>
              <li><strong>Lesson activity ticks:</strong> Which lesson activities you finished, kept only in this browser&apos;s <LegalCode>localStorage</LegalCode>; never sent to our servers.</li>
              <li><strong>Last lesson opened:</strong> The address and title of the last lesson you opened, kept only in this browser&apos;s <LegalCode>localStorage</LegalCode> so the Continue link can take you back to it; never sent to our servers.</li>
              <li><strong>Lab tasks tried without an account:</strong> Which Lab tasks you passed while signed out, kept only in this browser&apos;s <LegalCode>localStorage</LegalCode>. When you check a task, your code and output are sent once to be checked and are not stored; signing in does not copy these ticks into your account.</li>
              <li><strong>Lessons for reading offline:</strong> A copy of each lesson page you open is kept in this browser&apos;s cache so you can read it without a connection. It is the public version of the page, with no account details, progress or code of yours in it. The list of saved lessons shows which lessons were opened on this device; clearing this site&apos;s data in your browser removes it.</li>
              <li><strong>Sign-Out invalidation:</strong> Signing out revokes tokens immediately; &quot;Sign out all devices&quot; revokes all bearer sessions.</li>
              <li><strong>Device labels:</strong> Each sign-in stores a short device name, device type, operating system and browser (for example &quot;iPhone, Mobile, iOS 17.4, Safari&quot;) so you can recognise it under Active Logins &amp; Sessions. The full browser identification string is not stored, and the labels are deleted with the session.</li>
            </LegalList>
          </LegalBox>
          <LegalBox title="What we never use">
            <LegalList>
              <li><strong>No marketing pixels:</strong> Zero Facebook, Google Ads, TikTok, or Twitter tracking tags.</li>
              <li><strong>No cross-site profiling:</strong> We do not track what you do on external websites or apps.</li>
              <li><strong>No fingerprinting:</strong> We do not construct hardware or canvas device fingerprint profiles.</li>
            </LegalList>
          </LegalBox>
        </div>
      </LegalSection>

      <LegalSection
        {...section(4)}
        lede="You retain complete ownership over your files, personal notes, and account:"
      >
        <div className="grid gap-x-column gap-y-block lg:grid-cols-3">
          <LegalBox title="Export anytime">
            <p>Download your saved scripts and files from PyLabs Drive at any time, and read every lesson note on your Notes page.</p>
          </LegalBox>
          <LegalBox title="Manage identity">
            <p>Update your display name, security questions, or linked Google sign-in at any time in Account Settings. To change your username, contact the operator.</p>
          </LegalBox>
          <LegalBox tone="danger" title="Self-service deletion">
            <p>Delete your account in Account Settings with recent authentication. Permanently erases your profile, progress, XP history, season standings, certs, and queues files for R2 purge.</p>
          </LegalBox>
        </div>
      </LegalSection>

      <LegalSection
        {...section(5)}
        lede="Automated lifecycle jobs ensure stale data is continuously expunged:"
      >
        <div className="grid gap-x-column gap-y-block lg:grid-cols-2">
          <LegalBox title="30-day feedback purge" tag={{ label: "Hourly sweeper" }}>
            <p>User feedback submissions and attached screenshots are automatically deleted after 30 days by a scheduled background sweeper. Account-linked feedback is purged immediately upon account deletion.</p>
          </LegalBox>
          <LegalBox title="7-day diagnostic window" tag={{ label: "Anonymized" }}>
            <p>Runtime failure event logs contain only anonymous release IDs and error types (no user code, inputs, or URLs) and automatically expire after 7 days.</p>
          </LegalBox>
          <LegalBox title="Active learning records" tag={{ label: "Duration of account" }}>
            <p>Progress records, your XP history, and certificates remain intact while your account is active. Public verification records show only recipient name, course, issue date, and hash.</p>
          </LegalBox>
          <LegalBox title="Season final standings" tag={{ label: "Duration of account" }}>
            <p>When a season ends, its final standings are archived with your account ID, rank, and season XP only, never your name. Names come from your current profile, so a rename, an exclusion, or account deletion also applies to past seasons. Deleting your account removes your archived rows; other learners keep their original ranks.</p>
          </LegalBox>
          <LegalBox title="Leaderboard visibility" tag={{ label: "Public boards" }}>
            <p>Season and all-time leaderboards are public, including to visitors who are not signed in, and show your first name and the initial of your last name (taken from your display name), XP, and rank, never your username or full name. Season badges are shown from the archived standings. You can leave every board, current and past, yourself with "Show me on the leaderboard" on your account page, and turn it back on at any time; you can also ask the operator (section 8) to exclude your account.</p>
          </LegalBox>
          <LegalBox title="AI hint cache" tag={{ label: "30 days" }}>
            <p>An AI hint is stored for 30 days with the task and a fingerprint of the code it answered, never your account, so the same mistake gets the same hint. Old hints are deleted by the hourly sweeper.</p>
          </LegalBox>
          <LegalBox title="Public code links" tag={{ label: "Until you turn it off" }}>
            <p>When you make a public link to one of your Python files, anyone with the link can read that file, including visitors who are not signed in. The page shows the file name, the code as it is now and your first name and last initial, never your username, full name or email. Search engines are asked not to list it. The link works until you turn it off, delete or rename the file, or an administrator turns it off after a report; deleting your account removes your links at once.</p>
          </LegalBox>
          <LegalBox title="Classes" tag={{ label: "Shared with your teacher" }}>
            <p>When you join a class with its code, the learner who made the class sees your display name, your username, which lessons you have completed and your best score on each quiz and exam. They never see your code, notes, files, answers or account details. You can leave a class at any time, the teacher can remove you or delete the class, and deleting your account removes your classes and memberships at once.</p>
          </LegalBox>
          <LegalBox title="Backup retention" tag={{ label: "Isolated archive" }}>
            <p>Database recovery snapshots expire under deployment retention policies. When a database restore is rehearsed, user erasure records are reapplied before making any restored database live.</p>
          </LegalBox>
        </div>
      </LegalSection>

      <LegalSection
        {...section(6)}
        lede="Our trusted infrastructure processors and learner age requirements:"
      >
        <div className="grid gap-x-column gap-y-block lg:grid-cols-2">
          <LegalBox title="Infrastructure providers">
            <LegalList>
              <li><strong>Cloudflare:</strong> Edge Workers, D1 database, R2 file storage, static assets, and optional cookieless Web Analytics (performance beacon only, no advertising identifiers).</li>
              <li><strong>Cloudflare Workers AI (when AI hints are on):</strong> When you press Ask AI for a hint, the task, your code and its error are sent to an AI model that Cloudflare runs. Your name, email and account are not sent.</li>
              <li><strong>Google OAuth (Optional):</strong> Only when you choose to connect Google sign-in.</li>
              <li><strong>SMS gateway (optional):</strong> Receives phone numbers solely to transmit password reset OTPs. Phone recovery is paused, so no numbers are sent to it now.</li>
              <li><strong>Email support (Google Gmail):</strong> Receives the messages you choose to send to the contact address.</li>
            </LegalList>
          </LegalBox>
          <LegalBox title="Supported learner ages">
            <LegalList>
              <li><strong>Adults (18+):</strong> Full self-service account registration.</li>
              <li><strong>Teens (13–17):</strong> Permitted with appropriate parent or guardian authorization.</li>
              <li><strong>Under 13:</strong> Accounts for children under 13 are not supported; we do not provide verified parental consent workflows.</li>
              <li><strong>Schools and institutions:</strong> Must contact the platform operator prior to uploading student rosters.</li>
            </LegalList>
          </LegalBox>
        </div>
      </LegalSection>

      <LegalSection
        {...section(7)}
        lede="Have questions or need assistance with your data? Reach out directly:"
      >
        <div className="border-t border-border-subtle pt-4">
          <PrivacyContact />
        </div>
      </LegalSection>
    </LegalPage>
  );
}
