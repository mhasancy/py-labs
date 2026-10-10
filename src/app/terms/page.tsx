import type { Metadata } from "next";
import {
  CheckCircle,
  Scale,
  ShieldAlert,
  Shield,
  FileCode,
  HardDrive,
  Cpu,
  UserCheck,
  AlertTriangle,
  Lock,
  Clock,
  Sparkles,
} from "lucide-react";
import { Card, PageHeader, Badge } from "@/components/ui";
import { PrivacyContact } from "@/components/privacy-contact";
import { PageVisitTracker } from "@/components/page-visit-tracker";

export const metadata: Metadata = {
  title: "Terms and Conditions | PyLabs",
  description:
    "PyLabs Terms of Service and Conditions: educational guidelines, code ownership, fair use, and platform safety rules.",
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <PageHeader
        eyebrow="Legal & Terms"
        title="Terms and Conditions"
        lead="Last updated: September 14, 2026. Clear, fair, and learner-first rules for using the PyLabs interactive platform."
      />

      {/* Core Principles */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-gradient-to-b from-card to-muted p-5 space-y-2.5 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex size-9 items-center justify-center rounded-xl bg-success-subtle text-success-text">
              <CheckCircle size={18} />
            </div>
            <Badge tone="good" className="text-3xs font-semibold">Free Access</Badge>
          </div>
          <h2 className="font-bold text-foreground text-sm">Free Education</h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            PyLabs is freely accessible for all learners. No hidden costs, mandatory subscriptions, or paywalls for core Python lessons.
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-gradient-to-b from-card to-muted p-5 space-y-2.5 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex size-9 items-center justify-center rounded-xl bg-primary-subtle text-primary-text">
              <Scale size={18} />
            </div>
            <Badge tone="primary" className="text-3xs font-semibold">100% Yours</Badge>
          </div>
          <h2 className="font-bold text-foreground text-sm">You Own Your Code</h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Any Python script, algorithm, or project you author on PyLabs belongs entirely and exclusively to you.
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-gradient-to-b from-card to-muted p-5 space-y-2.5 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex size-9 items-center justify-center rounded-xl bg-warning-subtle text-warning-text">
              <ShieldAlert size={18} />
            </div>
            <Badge tone="neutral" className="text-3xs font-semibold">Community Safety</Badge>
          </div>
          <h2 className="font-bold text-foreground text-sm">Fair &amp; Safe Use</h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Do not use PyLabs to store malicious software, abuse capacity budgets, or compromise sandbox security.
          </p>
        </div>
      </div>

      <Card className="p-6 sm:p-8 space-y-8">
        {/* Section 1: Agreement to Terms */}
        <section className="space-y-3">
          <div className="flex items-center justify-between border-b border-border-subtle pb-3">
            <div>
              <h2 className="text-lg font-bold text-foreground">1. Agreement to Terms</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Our mutual commitment when you access PyLabs:
              </p>
            </div>
            <Badge tone="neutral" className="text-xs">Binding Agreement</Badge>
          </div>
          <div className="rounded-xl border border-border bg-muted p-4 text-xs text-muted-foreground leading-relaxed">
            By accessing or using PyLabs (accessible at <span className="font-mono text-foreground">https://pylabs.mahadi.net</span> and associated platform domains), you agree to be bound by these Terms and Conditions. If you do not agree with any part of these terms, you may not access or use our services.
          </div>
        </section>

        {/* Section 2: Account Registration & Security */}
        <section className="space-y-4 border-t border-border-subtle pt-6">
          <div className="flex items-center justify-between border-b border-border-subtle pb-3">
            <div>
              <h2 className="text-lg font-bold text-foreground">2. Account Registration &amp; Security</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Account ownership, learner age guidelines, and password safety:
              </p>
            </div>
            <Badge tone="neutral" className="text-xs">Learner Account</Badge>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <UserCheck size={16} className="text-primary-text" />
                <span>Age &amp; Authorization</span>
              </div>
              <p className="text-muted-foreground leading-relaxed">
                Independent registration requires age 18 or above. Learners aged 13–17 must have parent or guardian authorization. Under-13 accounts are not supported; schools must contact the operator before institutional use.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <Lock size={16} className="text-primary-text" />
                <span>Credential Confidentiality</span>
              </div>
              <p className="text-muted-foreground leading-relaxed">
                You can register with a unique username and password. You are responsible for safeguarding your credentials. Never share passwords or OTP codes with others.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <Shield size={16} className="text-primary-text" />
                <span>Configuring Recovery</span>
              </div>
              <p className="text-muted-foreground leading-relaxed">
                We strongly advise setting up at least one recovery channel (security questions, SMS phone verification, or Google OAuth) to avoid losing access to your learning progress.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <AlertTriangle size={16} className="text-warning-text" />
                <span>Authentic Identity &amp; Profile Names</span>
              </div>
              <p className="text-muted-foreground leading-relaxed">
                Certificates and rankings require real, meaningful names. Cartoon or anime characters, fake handles, spam patterns, animals, places, and programming keywords are blocked by automated validation. One real account per learner; duplicate accounts or bot automation to manipulate XP are prohibited.
              </p>
            </div>
          </div>
        </section>

        {/* Section 3: Code Execution & Sandboxing */}
        <section className="space-y-4 border-t border-border-subtle pt-6">
          <div className="flex items-center justify-between border-b border-border-subtle pb-3">
            <div>
              <h2 className="text-lg font-bold text-foreground">3. Code Execution &amp; Sandboxing</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Rules governing the in-browser WebAssembly Python runtime:
              </p>
            </div>
            <Badge tone="good" className="text-xs">Pyodide Sandbox</Badge>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <Cpu size={16} className="text-primary-text" />
                <span>Sandbox Integrity</span>
              </div>
              <p className="text-muted-foreground leading-relaxed">
                Execution occurs in an isolated browser Web Worker on an independent runner origin. You agree not to attempt to craft scripts designed to exploit browser memory or escape the execution sandbox.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <Clock size={16} className="text-primary-text" />
                <span>Execution Timeouts &amp; Local Copies</span>
              </div>
              <p className="text-muted-foreground leading-relaxed">
                Programs enforce a 5-second active execution budget and 120-second input wait. Suspended tabs or browser memory pressure may interrupt sessions; always keep offline copies of critical scripts.
              </p>
            </div>
          </div>
        </section>

        {/* Section 4: Cloud Drive & Storage Fair Use */}
        <section className="space-y-4 border-t border-border-subtle pt-6">
          <div className="flex items-center justify-between border-b border-border-subtle pb-3">
            <div>
              <h2 className="text-lg font-bold text-foreground">4. Cloud Drive &amp; Storage Fair Use</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Capacity limits, file formats, and moderation policies for PyLabs Drive:
              </p>
            </div>
            <Badge tone="neutral" className="text-xs">Storage Rules</Badge>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-foreground flex items-center gap-1.5">
                  <HardDrive size={15} className="text-primary-text" /> Capacity Limits
                </span>
                <Badge tone="neutral" className="text-3xs">10 MiB / 100 MiB</Badge>
              </div>
              <p className="text-muted-foreground leading-relaxed">
                Individual files are capped at 10 MiB. Each learner has a 100 MiB retained storage allowance covering active files, pending uploads, and items queued for deletion.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-foreground flex items-center gap-1.5">
                  <FileCode size={15} className="text-primary-text" /> Supported Formats
                </span>
                <Badge tone="good" className="text-3xs">56 Extensions</Badge>
              </div>
              <p className="text-muted-foreground leading-relaxed">
                Accepted types include Python scripts, notebooks, datasets (JSON/CSV), documents, web assets, and archives. Uploaded files are not scanned for malware; execute untrusted files with caution.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-foreground flex items-center gap-1.5">
                  <AlertTriangle size={15} className="text-warning-text" /> Prohibited Content
                </span>
                <Badge tone="warn" className="text-3xs">Zero Tolerance</Badge>
              </div>
              <p className="text-muted-foreground leading-relaxed">
                You may not store or share malware, pirated code, copyrighted assets without authorization, or unlawful material. Abusive accounts may be throttled or suspended.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-foreground flex items-center gap-1.5">
                  <ShieldAlert size={15} className="text-primary-text" /> Moderation &amp; Sharing
                </span>
                <Badge tone="neutral" className="text-3xs">Report System</Badge>
              </div>
              <p className="text-muted-foreground leading-relaxed">
                Shared files open in read-only mode for named recipients. Recipients can report inappropriate content; administrators may quarantine files or revoke sharing privileges upon review.
              </p>
            </div>
          </div>
        </section>

        {/* Section 5: Intellectual Property */}
        <section className="space-y-4 border-t border-border-subtle pt-6">
          <div className="flex items-center justify-between border-b border-border-subtle pb-3">
            <div>
              <h2 className="text-lg font-bold text-foreground">5. Intellectual Property Rights</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Clarity on what belongs to you versus what belongs to the platform:
              </p>
            </div>
            <Badge tone="primary" className="text-xs">Ownership</Badge>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            <div className="rounded-xl border border-success-border bg-success-subtle p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-success-text">
                <CheckCircle size={16} />
                <span>Your Code &amp; Projects</span>
              </div>
              <p className="text-muted-foreground leading-relaxed">
                You retain <strong>100% intellectual property rights</strong> to all code, text notes, and files you create or upload on PyLabs. We claim zero ownership or licensing rights over your work.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <Sparkles size={16} className="text-primary-text" />
                <span>PyLabs Curriculum &amp; Platform</span>
              </div>
              <p className="text-muted-foreground leading-relaxed">
                Course lessons, quiz items, challenge solutions, branding, and custom UI components are protected by copyright. Automated scraping or commercial redistribution is strictly prohibited.
              </p>
            </div>
          </div>
        </section>

        {/* Section 6: Disclaimers */}
        <section className="space-y-3 border-t border-border-subtle pt-6">
          <div className="flex items-center justify-between border-b border-border-subtle pb-3">
            <div>
              <h2 className="text-lg font-bold text-foreground">6. Disclaimers &amp; Limitation of Liability</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Educational scope and warranty disclaimers:
              </p>
            </div>
            <Badge tone="neutral" className="text-xs">Disclaimer</Badge>
          </div>

          <div className="rounded-xl border border-border bg-muted p-4 text-xs text-muted-foreground leading-relaxed space-y-2">
            <p>
              Service availability and capacity depend on cloud deployment health and your local device. No explicit uptime guarantee is created by this platform. Always maintain offline copies of your important scripts.
            </p>
            <p>
              Quiz and course certificates describe unproctored educational completion based on server-scored assessments. In-browser exercise completion reflects self-reported practice and is not independent proof of professional software engineering competency. Nothing in these terms excludes rights or liabilities that applicable law prohibits from exclusion.
            </p>
          </div>
        </section>

        {/* Section 7: Modifications to Terms */}
        <section className="space-y-3 border-t border-border-subtle pt-6">
          <div className="flex items-center justify-between border-b border-border-subtle pb-3">
            <div>
              <h2 className="text-lg font-bold text-foreground">7. Modifications to Terms</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                How updates to our terms are communicated:
              </p>
            </div>
            <Badge tone="neutral" className="text-xs">Updates</Badge>
          </div>

          <p className="text-xs text-muted-foreground leading-relaxed">
            We may revise these Terms periodically. When meaningful updates occur, we will notify learners through our in-app notification center and update the &quot;Last updated&quot; timestamp at the top of this document. Continued use of PyLabs following published changes constitutes agreement to the modified terms.
          </p>
        </section>

        {/* Section 8: Questions & Contact */}
        <section className="space-y-4 border-t border-border-subtle pt-6">
          <div className="flex items-center justify-between border-b border-border-subtle pb-3">
            <div>
              <h2 className="text-lg font-bold text-foreground">8. Questions &amp; Support Contact</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Have questions regarding these terms or moderation decisions?
              </p>
            </div>
            <Badge tone="primary" className="text-xs">Support</Badge>
          </div>

          <div className="rounded-xl border border-border bg-card p-5 space-y-3">
            <PrivacyContact />
          </div>
        </section>
      </Card>

      <PageVisitTracker rewardKey="first_terms" />
    </div>
  );
}

