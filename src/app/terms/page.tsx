import type { Metadata } from "next";
import { ShieldAlert, CheckCircle, Scale } from "lucide-react";
import { Card, PageHeader } from "@/components/ui";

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
        lead="Last updated: September 3, 2026. Fair, simple rules for learning Python."
      />

      <Card className="p-6 sm:p-8 space-y-6">
        {/* Core Principles */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-4">
            <CheckCircle size={20} className="text-emerald-500 mb-2" />
            <h3 className="font-semibold text-fg text-sm">Free Education</h3>
            <p className="mt-1 text-xs text-muted-fg">
              PyLabs is freely accessible for all learners. No hidden costs or paywalls for core Python learning.
            </p>
          </div>
          <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-4">
            <Scale size={20} className="text-primary mb-2" />
            <h3 className="font-semibold text-fg text-sm">You Own Your Code</h3>
            <p className="mt-1 text-xs text-muted-fg">
              Any Python script or project you write on PyLabs belongs exclusively to you.
            </p>
          </div>
          <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-4">
            <ShieldAlert size={20} className="text-amber-500 mb-2" />
            <h3 className="font-semibold text-fg text-sm">Fair & Safe Use</h3>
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
            <li>Because execution runs on your device, heavy infinite loops may freeze your browser tab. Use the Reset or Clear buttons if needed.</li>
          </ul>
        </section>

        <section className="space-y-3 border-t border-border/60 pt-6">
          <h2 className="text-lg font-bold text-fg">4. Cloud Drive & Storage Fair Use</h2>
          <p className="text-sm leading-relaxed text-muted-fg">
            PyLabs Drive provides cloud storage for your Python scripts and related educational assets:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-xs text-muted-fg">
            <li>
              <strong className="text-fg">File Size Limit:</strong> Individual files are limited to 10 MB.
            </li>
            <li>
              <strong className="text-fg">Prohibited Content:</strong> You may not upload malware, pirated software, copyrighted material without permission, or unlawful content.
            </li>
            <li>
              <strong className="text-fg">Quotas:</strong> Accounts abusing storage capacity or generating excessive API bandwidth may have their upload privileges throttled or suspended.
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
            PyLabs is provided &quot;AS IS&quot; and &quot;AS AVAILABLE&quot; without warranties of any kind. While we strive for 99.9% uptime and data persistence, PyLabs will not be held liable for any loss of code, data corruption, or temporary service interruptions. We recommend keeping local copies of important work.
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
          <p className="text-sm leading-relaxed text-muted-fg">
            For questions regarding these Terms, reach out to{" "}
            <a
              href="https://wa.me/+8801621737078"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline font-medium"
            >
              Mahadi Hasan on WhatsApp
            </a>{" "}
            or use the on-site feedback button.
          </p>
        </section>
      </Card>
    </div>
  );
}
