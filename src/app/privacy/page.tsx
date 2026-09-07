import type { Metadata } from "next";
import { Lock, Shield, Cpu, CheckCircle2 } from "lucide-react";
import { Card, PageHeader } from "@/components/ui";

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
        lead="Last updated: September 3, 2026. Clear, transparent, and learner-first."
      />

      <Card className="p-6 sm:p-8 space-y-6">
        {/* Core Principles */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-4">
            <Shield size={20} className="text-primary mb-2" />
            <h3 className="font-semibold text-fg text-sm">No Data Selling</h3>
            <p className="mt-1 text-xs text-muted-fg">
              We never sell, rent, or monetize your personal information or learning data to advertisers or third parties.
            </p>
          </div>
          <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-4">
            <Cpu size={20} className="text-emerald-500 mb-2" />
            <h3 className="font-semibold text-fg text-sm">Client-Side Execution</h3>
            <p className="mt-1 text-xs text-muted-fg">
              Your Python code executes 100% locally in your browser via WebAssembly (Pyodide). Your code is not sent to external servers.
            </p>
          </div>
          <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-4">
            <Lock size={20} className="text-amber-500 mb-2" />
            <h3 className="font-semibold text-fg text-sm">Optional Email</h3>
            <p className="mt-1 text-xs text-muted-fg">
              You can create an account with just a username and password. An email address is never required to learn.
            </p>
          </div>
        </div>

        <section className="space-y-3 pt-2">
          <h2 className="text-lg font-bold text-fg">1. Information We Collect</h2>
          <p className="text-sm leading-relaxed text-muted-fg">
            We collect only the minimum necessary information to provide you with an interactive learning platform:
          </p>
          <ul className="list-disc pl-5 space-y-2 text-xs leading-relaxed text-muted-fg">
            <li>
              <strong className="text-fg">Account Identification:</strong> A unique username and securely hashed password (using industry-standard cryptographic algorithms). If you choose to link Google OAuth or provide an email, we store it solely for account access and recovery.
            </li>
            <li>
              <strong className="text-fg">Profile Details:</strong> Your chosen display name, optional school/institution, and optional daily learning goal.
            </li>
            <li>
              <strong className="text-fg">Learning Progress:</strong> Lessons completed, quiz answers, test scores, exercise submissions, earned XP, daily streak counters, and certificates issued.
            </li>
            <li>
              <strong className="text-fg">User Files & Notes:</strong> Code files saved from the Playground, personal markdown notes, and files you upload to PyLabs Cloud Drive.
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
          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-xs text-muted-fg leading-relaxed">
            <strong className="text-fg font-semibold flex items-center gap-1.5 mb-1">
              <CheckCircle2 size={14} className="text-emerald-500" />
              Local WebAssembly Execution
            </strong>
            When you run code in lessons or the Playground, the Python interpreter runs 100% locally in your browser memory via WebAssembly (Pyodide). Your code is never sent to third-party execution servers or AI training pipelines. When you explicitly choose to save files to PyLabs Drive or submit graded exercises, your code, progress records, and diagnostics are safely stored in our encrypted cloud storage and database.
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
              <strong className="text-fg">Encryption in Transit:</strong> All web traffic is strictly encrypted using TLS 1.3 / HTTPS.
            </li>
          </ul>
        </section>

        <section className="space-y-3 border-t border-border/60 pt-6">
          <h2 className="text-lg font-bold text-fg">4. Cookies & Session Management</h2>
          <p className="text-sm leading-relaxed text-muted-fg">
            We use only <strong>essential, first-party authentication cookies</strong> to maintain your signed-in session securely:
          </p>
          <p className="text-xs text-muted-fg">
            We do not use third-party tracking pixels, cross-site trackers, or marketing cookies. You can sign out at any time to invalidate your session token across all devices.
          </p>
        </section>

        <section className="space-y-3 border-t border-border/60 pt-6">
          <h2 className="text-lg font-bold text-fg">5. Your Data Rights & Deletion</h2>
          <p className="text-sm leading-relaxed text-muted-fg">
            You have full ownership of your data. You may:
          </p>
          <ul className="list-disc pl-5 space-y-1 text-xs text-muted-fg">
            <li>Export or download your code files from PyLabs Drive at any time.</li>
            <li>Change your display name, username, or linked recovery channels in Account Settings.</li>
            <li>
              Request complete account deletion and data purging by contacting platform administrators or submitting a request via our on-site feedback button.
            </li>
          </ul>
        </section>

        <section className="space-y-3 border-t border-border/60 pt-6">
          <h2 className="text-lg font-bold text-fg">6. Contact Us</h2>
          <p className="text-sm leading-relaxed text-muted-fg">
            If you have questions about this Privacy Policy or your data, please contact:
          </p>
          <p className="text-xs text-muted-fg">
            <strong>Mahadi Hasan</strong> · Platform Administrator & Creator<br />
            Official Support:{" "}
            <a
              href="https://wa.me/+8801621737078"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline"
            >
              WhatsApp Support
            </a>{" "}
            or via the on-site feedback widget.
          </p>
        </section>
      </Card>
    </div>
  );
}
