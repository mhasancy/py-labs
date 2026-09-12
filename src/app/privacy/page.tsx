import type { Metadata } from "next";
import { Lock, Shield, Cpu, CheckCircle2 } from "lucide-react";
import { Card, PageHeader } from "@/components/ui";
import { PrivacyContact } from "@/components/privacy-contact";
import { PageVisitTracker } from "@/components/page-visit-tracker";

export const metadata: Metadata = {
  title: "Privacy Policy | PyLabs",
  description:
    "PyLabs Privacy Policy: transparent data practices, client-side Python execution, zero ad tracking, and user data rights.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <PageHeader
        eyebrow="Legal & Privacy"
        title="Privacy Policy"
        lead="Last updated: September 12, 2026. How your learning information is used and removed."
      />

      <Card className="p-6 sm:p-8 space-y-6">
        {/* Core Principles */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-4">
            <Shield size={20} className="text-primary mb-2" />
            <h2 className="font-semibold text-fg text-sm">No Data Selling</h2>
            <p className="mt-1 text-xs text-muted-fg">
              We never sell, rent, or monetize your personal information or learning data to advertisers or third parties.
            </p>
          </div>
          <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-4">
            <Cpu size={20} className="text-good mb-2" />
            <h2 className="font-semibold text-fg text-sm">Client-Side Execution</h2>
            <p className="mt-1 text-xs text-muted-fg">
              Python execution takes place in an isolated browser worker using WebAssembly (Pyodide). Code you submit as an exercise or save as a file is transmitted to PyLabs and stored with your account.
            </p>
          </div>
          <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-4">
            <Lock size={20} className="text-warn mb-2" />
            <h2 className="font-semibold text-fg text-sm">Optional Email</h2>
            <p className="mt-1 text-xs text-muted-fg">
              You can create an account with just a username and password. An email address is never required to learn.
            </p>
          </div>
        </div>

        <section className="space-y-3 pt-2">
          <h2 className="text-lg font-bold text-fg">1. Information We Collect</h2>
          <p className="text-sm leading-relaxed text-muted-fg">
            We use the following information to provide accounts, learning progress, sharing and support:
          </p>
          <ul className="list-disc pl-5 space-y-2 text-xs leading-relaxed text-muted-fg">
            <li>
              <strong className="text-fg">Account Identification:</strong> A unique username and securely hashed password (using industry-standard cryptographic algorithms). If you choose to link Google OAuth or provide an email, we store it solely for account access and recovery.
            </li>
            <li>
              <strong className="text-fg">Profile Details:</strong> Your chosen display name, optional school/institution, and optional daily learning goal.
            </li>
            <li>
              <strong className="text-fg">Learning Progress:</strong> Lessons completed, quiz answers, test scores, exercise submissions, earned XP, daily streak counters, and certificates issued. Coding results record self-reported practice; final exams are scored on the server and are unproctored.
            </li>
            <li>
              <strong className="text-fg">User Files & Notes:</strong> Code files saved from the Playground, personal markdown notes, and files you upload to PyLabs Cloud Drive.
            </li>
            <li>
              <strong className="text-fg">Feedback:</strong> Your message, optional screenshot, account association when signed in, and basic diagnostic information (browser and operating-system family, device type, language, viewport and a redacted route). Do not include passwords, recovery codes or sensitive learner information. We remove image metadata before storage and do not retain raw IP addresses, precise location, full user-agent strings or URL query strings in feedback.
            </li>
            <li>
              <strong className="text-fg">Operational diagnostics:</strong> When the app or Python runtime fails to initialize, a small anonymous report contains a fixed event type, app release and optional framework diagnostic ID. It excludes error text, stacks, code, input and page URLs. Aggregate error counts are retained for seven days. Hosting logs have separately configured retention and access controls.
            </li>
            <li>
              <strong className="text-fg">Abuse prevention:</strong> Short-lived keyed hashes of request identifiers and attempt counters enforce login, recovery and feedback limits; raw identifiers are not stored in those counters.
            </li>
            <li>
              <strong className="text-fg">Recovery Data:</strong> If opted in, hashed answers to security questions or a verified phone number used exclusively for one-time SMS verification.
            </li>
          </ul>
        </section>

        <section className="space-y-3 border-t border-border/60 pt-6">
          <h2 className="text-lg font-bold text-fg">2. How We Execute Your Python Code</h2>
          <p className="text-sm leading-relaxed text-muted-fg">
            PyLabs uses <strong>Pyodide (WebAssembly)</strong> to run Python directly inside your web browser sandbox:
          </p>
          <div className="rounded-xl border border-good/20 bg-good/5 p-4 text-xs text-muted-fg leading-relaxed">
            <strong className="text-fg font-semibold flex items-center gap-1.5 mb-1">
              <CheckCircle2 size={14} className="text-good" />
              Local execution, explicit saving
            </strong>
            Running code uses a separate execution origin in your browser; the execution bridge receives only code and input, without your account session. Submitting an exercise sends your code and practice result to PyLabs. Saving in Playground uploads your file. Pyodide assets are downloaded from the configured runtime host. Python is never executed on the PyLabs application server.
          </div>
        </section>

        <section className="space-y-3 border-t border-border/60 pt-6">
          <h2 className="text-lg font-bold text-fg">3. Infrastructure & Data Storage Security</h2>
          <p className="text-sm leading-relaxed text-muted-fg">
            PyLabs is built on modern, secure cloud infrastructure:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-xs text-muted-fg">
            <li>
              <strong className="text-fg">Cloudflare D1:</strong> Encrypted SQLite database engine storing relational progress and user records.
            </li>
            <li>
              <strong className="text-fg">Cloudflare R2:</strong> S3-compatible private object storage for user-uploaded code and assets, protected with strict access control.
            </li>
            <li>
              <strong className="text-fg">Encryption in Transit:</strong> Production web traffic uses HTTPS. Your browser and the hosting service negotiate the supported TLS version.
            </li>
          </ul>
        </section>

        <section className="space-y-3 border-t border-border/60 pt-6">
          <h2 className="text-lg font-bold text-fg">4. Cookies & Session Management</h2>
          <p className="text-sm leading-relaxed text-muted-fg">
            We use <strong>first-party authentication and temporary sign-in cookies</strong> to maintain sessions and complete account recovery or Google sign-in. A preference cookie remembers your selected theme:
          </p>
          <p className="text-xs text-muted-fg">
            We do not use third-party tracking pixels, cross-site trackers, or marketing cookies. Signing out invalidates the session on the current browser. Password resets, account deletion and the “sign out all devices” action revoke all account sessions.
          </p>
        </section>

        <section className="space-y-3 border-t border-border/60 pt-6">
          <h2 className="text-lg font-bold text-fg">5. Your Data Rights & Deletion</h2>
          <p className="text-sm leading-relaxed text-muted-fg">
            You can manage your information through these controls:
          </p>
          <ul className="list-disc pl-5 space-y-1 text-xs text-muted-fg">
            <li>Export or download your code files from PyLabs Drive at any time.</li>
            <li>Change your display name, username, or linked recovery channels in Account Settings.</li>
            <li>
              Delete a learner account through Account Settings after a recent sign-in and explicit confirmation, or contact the platform administrator. Deletion removes your profile, learning records, certificates, sessions, shares, personal notifications and account-linked feedback. Stored files are queued for deletion with retries. Failed object deletions remain tracked until resolved. The operator account requires an operator transfer process before erasure.
            </li>
          </ul>
        </section>

        <section className="space-y-3 border-t border-border/60 pt-6">
          <h2 className="text-lg font-bold text-fg">6. Retention and recovery copies</h2>
          <p className="text-sm leading-relaxed text-muted-fg">
            Feedback messages and screenshots are scheduled for deletion after 30 days by an hourly retention job. Administrators monitor and retry failed cleanup. Account-linked feedback is erased when the account is deleted. Anonymous feedback cannot reliably be linked to an account and expires under the same policy. Account and learning records are retained while the account is active. Public certificate verification shows only the recorded recipient name, course, issue date and validity; account deletion removes the issuance record.
          </p>
          <p className="text-sm leading-relaxed text-muted-fg">
            Per-account daily learning summaries and leaderboard entries are removed with the account.
            Platform-wide daily counts may remain without your account ID, name, code or message.
            Storage accounting keeps object identifiers and consumed-operation totals after deletion
            so cleanup and capacity controls remain accurate; the account link is removed. These
            operational records are restricted, and an object identifier alone is not treated as
            proof that all possible links to a person have disappeared.
          </p>
          <p className="text-xs leading-relaxed text-muted-fg">
            Hosting logs and database recovery copies have separately configured retention periods. They are not immediately overwritten by account deletion. Administrators restrict access, let recovery copies expire under the deployment retention policy, and must reapply deletion records before making a restored database live. The deployment checklist requires documenting the hosting retention settings and testing deletion jobs before launch.
          </p>
        </section>

        <section className="space-y-3 border-t border-border/60 pt-6">
          <h2 className="text-lg font-bold text-fg">7. Providers and institutional use</h2>
          <p className="text-sm leading-relaxed text-muted-fg">
            Cloudflare hosts application requests, database records, saved files and execution assets.
            If you choose Google sign-in, Google processes the sign-in and sends the verified identity
            information needed for your account. If you choose phone recovery, the configured SMS
            provider receives your phone number and verification message. Contacting WhatsApp Support
            also uses WhatsApp&apos;s service. Provider processing and recovery-copy retention depend on
            the operator&apos;s deployment and agreements.
          </p>
          <p className="text-sm leading-relaxed text-muted-fg">
            Independent registration is for adults. Learners aged 13–17 need appropriate parent or
            guardian authorization where permitted. Accounts for children under 13 and institutional
            deployments requiring verified parental consent are not currently supported. Schools must
            contact the operator before uploading student rosters or other student information; the
            site does not provide a verified parental-consent workflow or an institutional agreement
            merely by creating an account.
          </p>
        </section>

        <section className="space-y-3 border-t border-border/60 pt-6">
          <h2 className="text-lg font-bold text-fg">8. Contact and privacy requests</h2>
          <PrivacyContact />
        </section>
      </Card>
      <PageVisitTracker rewardKey="first_privacy" />
    </div>
  );
}
