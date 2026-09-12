import type { Metadata } from "next";
import { ShieldAlert, CheckCircle, Scale } from "lucide-react";
import { Card, PageHeader } from "@/components/ui";
import { PrivacyContact } from "@/components/privacy-contact";
import { PageVisitTracker } from "@/components/page-visit-tracker";

export const metadata: Metadata = {
  title: "Terms and Conditions | PyLabs",
  description:
    "PyLabs Terms of Service and Conditions: educational guidelines, code ownership, fair use, and platform safety rules.",
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <PageHeader
        eyebrow="Legal & Terms"
        title="Terms and Conditions"
        lead="Last updated: September 12, 2026. Fair, simple rules for learning Python."
      />

      <Card className="p-6 sm:p-8 space-y-6">
        {/* Core Principles */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-4">
            <CheckCircle size={20} className="text-good mb-2" />
            <h2 className="font-semibold text-fg text-sm">Free Education</h2>
            <p className="mt-1 text-xs text-muted-fg">
              PyLabs is freely accessible for all learners. No hidden costs or paywalls for core Python learning.
            </p>
          </div>
          <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-4">
            <Scale size={20} className="text-primary mb-2" />
            <h2 className="font-semibold text-fg text-sm">You Own Your Code</h2>
            <p className="mt-1 text-xs text-muted-fg">
              Any Python script or project you write on PyLabs belongs exclusively to you.
            </p>
          </div>
          <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-4">
            <ShieldAlert size={20} className="text-warn mb-2" />
            <h2 className="font-semibold text-fg text-sm">Fair & Safe Use</h2>
            <p className="mt-1 text-xs text-muted-fg">
              Do not use PyLabs to store harmful files, attempt denial-of-service, or harass other community learners.
            </p>
          </div>
        </div>

        <section className="space-y-3 pt-2">
          <h2 className="text-lg font-bold text-fg">1. Agreement to Terms</h2>
          <p className="text-sm leading-relaxed text-muted-fg">
            By accessing or using PyLabs (accessible at https://mahadi.net and associated domains), you agree to be bound by these Terms and Conditions. If you do not agree with any part of these terms, you may not use our services.
          </p>
        </section>

        <section className="space-y-3 border-t border-border/60 pt-6">
          <h2 className="text-lg font-bold text-fg">2. Account Registration and Security</h2>
          <ul className="list-disc pl-5 space-y-2 text-xs leading-relaxed text-muted-fg">
            <li>
              <strong className="text-fg">Age and Authorization:</strong> Independent registration requires age 18 or above.
              Learners aged 13–17 must have appropriate parent or guardian authorization where permitted.
              Under-13 accounts are not supported. The service does not verify age or provide a parental-consent workflow;
              a school or guardian must contact the operator before any institutional use requiring one.
            </li>
            <li>
              <strong className="text-fg">Account Creation:</strong> You may register using a unique username and password. You are responsible for maintaining the confidentiality of your credentials.
            </li>
            <li>
              <strong className="text-fg">Account Recovery:</strong> You are encouraged to configure at least one recovery method (security questions, phone verification, or Google OAuth) to avoid losing access to your learning progress.
            </li>
            <li>
              <strong className="text-fg">One Person, One Account:</strong> Do not create automated or spam accounts. Accounts found to be abusing the platform may be deactivated.
            </li>
          </ul>
        </section>

        <section className="space-y-3 border-t border-border/60 pt-6">
          <h2 className="text-lg font-bold text-fg">3. Code Execution and Sandboxing</h2>
          <p className="text-sm leading-relaxed text-muted-fg">
            Python code execution within PyLabs occurs client-side in your web browser via WebAssembly (Pyodide):
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-xs text-muted-fg">
            <li>You agree not to attempt to craft scripts designed to exploit browser vulnerabilities or escape client-side sandboxes.</li>
            <li>Each run uses a disposable worker on a separate execution origin. Use Stop to end execution. Execution timeouts are enforced, but browser memory pressure or a suspended tab can still interrupt your session. Keep a local copy of important code.</li>
          </ul>
        </section>

        <section className="space-y-3 border-t border-border/60 pt-6">
          <h2 className="text-lg font-bold text-fg">4. Cloud Drive & Storage Fair Use</h2>
          <p className="text-sm leading-relaxed text-muted-fg">
            PyLabs Drive provides cloud storage for your Python scripts and related educational assets:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-xs text-muted-fg">
            <li>
              <strong className="text-fg">File Size Limit:</strong> Individual files are limited to 10 MiB (10,485,760 bytes). Each learner has a 100 MiB retained-storage allowance, including pending uploads and files awaiting physical deletion.
            </li>
            <li>
              <strong className="text-fg">Prohibited Content:</strong> You may not upload malware, pirated software, copyrighted material without permission, or unlawful content.
            </li>
            <li>
              <strong className="text-fg">Quotas:</strong> Accounts abusing storage capacity or generating excessive API bandwidth may have their upload privileges throttled or suspended.
            </li>
            <li>
              <strong className="text-fg">Supported Formats:</strong> The file types listed in Drive are accepted, including source, notebooks, data, documents, images, web files and archives. Files are downloaded as attachments; uploaded documents are not scanned for malware. Existing quarantines remain subject to review. Sharing permits only the chosen recipient or an explicit administrator grant; downloading a shared file does not transfer ownership.
            </li>
            <li>
              <strong className="text-fg">Moderation:</strong> Authorized recipients can report a file. Administrators may quarantine reported content, revoke access or suspend abusive accounts. A report does not automatically disclose an unshared file to administrators. Contact support to request review of a moderation decision.
            </li>
          </ul>
        </section>

        <section className="space-y-3 border-t border-border/60 pt-6">
          <h2 className="text-lg font-bold text-fg">5. Intellectual Property Rights</h2>
          <ul className="list-disc pl-5 space-y-2 text-xs leading-relaxed text-muted-fg">
            <li>
              <strong className="text-fg">Your Content:</strong> You retain 100% intellectual property ownership of any code, text, or files you create or upload to PyLabs.
            </li>
            <li>
              <strong className="text-fg">Platform Content:</strong> PyLabs curriculum text, quizzes, exercises, branding, logos, and custom UI components are protected by copyright and intellectual property laws. You may not scrape, clone, or redistribute the curriculum for commercial resale without prior written authorization.
            </li>
          </ul>
        </section>

        <section className="space-y-3 border-t border-border/60 pt-6">
          <h2 className="text-lg font-bold text-fg">6. Disclaimers & Limitation of Liability</h2>
          <p className="text-sm leading-relaxed text-muted-fg">
            Availability and capacity depend on the deployed service and your device. No uptime guarantee is created by this page. Keep local copies of important work. Quiz certificates describe unproctored course completion based on server-scored assessments; browser exercise checks record practice and are not independent proof of programming mastery. Nothing here excludes rights or responsibilities that applicable law does not allow to be excluded.
          </p>
        </section>

        <section className="space-y-3 border-t border-border/60 pt-6">
          <h2 className="text-lg font-bold text-fg">7. Modifications to Terms</h2>
          <p className="text-sm leading-relaxed text-muted-fg">
            We may revise these Terms from time to time. When significant updates occur, we will notify learners via our in-app notification center and update the &quot;Last updated&quot; date above.
          </p>
        </section>

        <section className="space-y-3 border-t border-border/60 pt-6">
          <h2 className="text-lg font-bold text-fg">8. Questions & Contact</h2>
          <PrivacyContact />
        </section>
      </Card>
      <PageVisitTracker rewardKey="first_terms" />
    </div>
  );
}
