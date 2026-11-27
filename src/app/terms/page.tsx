import type { Metadata } from "next";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle,
  Clock,
  Cpu,
  FileCode,
  HardDrive,
  Lock,
  Scale,
  Shield,
  ShieldAlert,
  Trophy,
  UserCheck,
} from "lucide-react";
import {
  LegalBox,
  LegalHero,
  LegalPrinciple,
  LegalPrinciples,
  LegalSection,
  type LegalSectionLink,
} from "@/components/legal";
import { PrivacyContact } from "@/components/privacy-contact";

export const metadata: Metadata = {
  title: "Terms and Conditions | PyLabs",
  description:
    "PyLabs Terms of Service and Conditions: educational guidelines, code ownership, fair use, and platform safety rules.",
};

const SECTIONS: LegalSectionLink[] = [
  { id: "agreement", title: "Agreement to Terms" },
  { id: "accounts", title: "Account Registration & Security" },
  { id: "code-execution", title: "Code Execution & Sandboxing" },
  { id: "storage", title: "Cloud Drive & Storage Fair Use" },
  { id: "xp-leaderboards", title: "XP, Seasons & Leaderboards" },
  { id: "intellectual-property", title: "Intellectual Property Rights" },
  { id: "disclaimers", title: "Disclaimers & Limitation of Liability" },
  { id: "modifications", title: "Modifications to Terms" },
  { id: "contact", title: "Questions & Support Contact" },
];

/** Section props by position, so the contents window and the headings cannot drift. */
function section(index: number) {
  const { id, title } = SECTIONS[index];
  return { id, title, index };
}

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-10">
      <LegalHero
        id="terms-title"
        eyebrow="Legal & Terms"
        title="Terms and Conditions"
        updated="November 28, 2026"
        lede="Clear, fair, and learner-first rules for using the PyLabs interactive platform."
        sections={SECTIONS}
      />

      <LegalPrinciples label="Our commitments to learners">
        <LegalPrinciple icon={CheckCircle} tone="success" badge="Free Access" badgeTone="good" title="Free Education">
          PyLabs is freely accessible for all learners. No hidden costs, mandatory subscriptions, or paywalls for core Python lessons.
        </LegalPrinciple>
        <LegalPrinciple icon={Scale} tone="primary" badge="100% Yours" badgeTone="primary" title="You Own Your Code">
          Any Python script, algorithm, or project you author on PyLabs belongs entirely and exclusively to you.
        </LegalPrinciple>
        <LegalPrinciple icon={ShieldAlert} tone="warning" badge="Community Safety" title="Fair & Safe Use">
          Do not use PyLabs to store malicious software, abuse capacity budgets, or compromise sandbox security.
        </LegalPrinciple>
      </LegalPrinciples>

      <LegalSection {...section(0)} lede="Our mutual commitment when you access PyLabs:" badge="Binding Agreement">
        <LegalBox>
          <p>
            By accessing or using PyLabs (accessible at <span className="font-mono text-foreground">https://pylabs.mahadi.net</span> and associated platform domains), you agree to be bound by these Terms and Conditions. If you do not agree with any part of these terms, you may not access or use our services.
          </p>
        </LegalBox>
      </LegalSection>

      <LegalSection
        {...section(1)}
        lede="Account ownership, learner age guidelines, and password safety:"
        badge="Learner Account"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <LegalBox icon={UserCheck} title="Age & Authorization">
            <p>Independent registration requires age 18 or above. Learners aged 13–17 must have parent or guardian authorization. Under-13 accounts are not supported; schools must contact the operator before institutional use.</p>
          </LegalBox>
          <LegalBox icon={Lock} title="Credential Confidentiality">
            <p>You can register with a unique username and password. You are responsible for safeguarding your credentials. Never share passwords or OTP codes with others.</p>
          </LegalBox>
          <LegalBox icon={Shield} title="Configuring Recovery">
            <p>We strongly advise setting up at least one recovery channel (security questions, SMS phone verification, or Google OAuth) to avoid losing access to your learning progress.</p>
          </LegalBox>
          <LegalBox icon={AlertTriangle} iconTone="warning" title="Profile Names & Fair Play">
            <p>Your display name appears on your profile, leaderboards and certificates, so choose a name you are happy to share. One account per learner; duplicate accounts or bot automation to manipulate XP are prohibited.</p>
          </LegalBox>
        </div>
      </LegalSection>

      <LegalSection
        {...section(2)}
        lede="Rules governing the in-browser WebAssembly Python runtime:"
        badge="Pyodide Sandbox"
        badgeTone="good"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <LegalBox icon={Cpu} title="Sandbox Integrity">
            <p>Execution occurs in an isolated browser Web Worker on an independent runner origin. You agree not to attempt to craft scripts designed to exploit browser memory or escape the execution sandbox.</p>
          </LegalBox>
          <LegalBox icon={Clock} title="Execution Timeouts & Local Copies">
            <p>Programs have a 5-second active execution budget, a 120-second wait for each input, and a 300-second limit for the whole program. Suspended tabs or browser memory pressure may interrupt sessions; always keep offline copies of critical scripts.</p>
          </LegalBox>
        </div>
      </LegalSection>

      <LegalSection
        {...section(3)}
        lede="Capacity limits, file formats, and moderation policies for PyLabs Drive:"
        badge="Storage Rules"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <LegalBox icon={HardDrive} title="Capacity Limits" tag={{ label: "10 MiB / 100 MiB" }}>
            <p>Individual files are capped at 10 MiB. Each learner has a 100 MiB retained storage allowance covering active files, pending uploads, and items queued for deletion.</p>
          </LegalBox>
          <LegalBox icon={FileCode} title="Supported Formats" tag={{ label: "56 Extensions", tone: "good" }}>
            <p>Accepted types include Python scripts, notebooks, datasets (JSON/CSV), documents, web assets, and archives. Uploaded files are not scanned for malware; execute untrusted files with caution.</p>
          </LegalBox>
          <LegalBox icon={AlertTriangle} iconTone="warning" title="Prohibited Content" tag={{ label: "Zero Tolerance", tone: "warn" }}>
            <p>You may not store or share malware, pirated code, copyrighted assets without authorization, or unlawful material. Abusive accounts may be throttled or suspended.</p>
          </LegalBox>
          <LegalBox icon={ShieldAlert} title="Moderation & Sharing" tag={{ label: "Report System" }}>
            <p>Shared files open in read-only mode for named recipients. Recipients can report inappropriate content; administrators may quarantine files or revoke sharing privileges upon review.</p>
          </LegalBox>
        </div>
      </LegalSection>

      <LegalSection
        {...section(4)}
        lede="How XP is earned and how rankings work:"
        badge="Fair Play"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <LegalBox icon={Trophy} title="Verified Learning Only">
            <p>XP comes only from completing lessons and from server-scored lesson quizzes, module exams and course finals. A retake earns only the improvement over your best. Lab tasks, streaks and achievements earn no XP, and XP is never taken away.</p>
          </LegalBox>
          <LegalBox icon={Clock} title="Seasons">
            <p>Seasons run January to April, May to August and September to December (UTC). When a season ends, its final standings are archived and do not change afterwards.</p>
          </LegalBox>
          <LegalBox icon={UserCheck} title="Public Leaderboards">
            <p>Season and all-time leaderboards are public and show your display name, XP and rank. You can ask the operator to exclude your account from every board.</p>
          </LegalBox>
          <LegalBox icon={AlertTriangle} iconTone="warning" title="No Manipulation">
            <p>Duplicate accounts, scripted answers or any other attempt to inflate XP or rank are prohibited. The operator may exclude such accounts from leaderboards or suspend them.</p>
          </LegalBox>
        </div>
      </LegalSection>

      <LegalSection
        {...section(5)}
        lede="Clarity on what belongs to you versus what belongs to the platform:"
        badge="Ownership"
        badgeTone="primary"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <LegalBox icon={CheckCircle} tone="success" title="Your Code & Projects">
            <p>
              You retain <strong>100% intellectual property rights</strong> to all code, text notes, and files you create or upload on PyLabs. We claim zero ownership or licensing rights over your work.
            </p>
          </LegalBox>
          <LegalBox icon={BookOpen} title="PyLabs Curriculum & Platform">
            <p>Course lessons, quiz items, challenge solutions, branding, and custom UI components are protected by copyright. Automated scraping or commercial redistribution is strictly prohibited.</p>
          </LegalBox>
        </div>
      </LegalSection>

      <LegalSection {...section(6)} lede="Educational scope and warranty disclaimers:" badge="Disclaimer">
        <LegalBox>
          <p>
            Service availability and capacity depend on cloud deployment health and your local device. No explicit uptime guarantee is created by this platform. Always maintain offline copies of your important scripts.
          </p>
          <p>
            Quiz and course certificates describe unproctored educational completion based on server-scored assessments. In-browser Lab and exercise completion reflects self-reported practice and is not independent proof of professional software engineering competency. Nothing in these terms excludes rights or liabilities that applicable law prohibits from exclusion.
          </p>
        </LegalBox>
      </LegalSection>

      <LegalSection {...section(7)} lede="How updates to our terms are communicated:" badge="Updates">
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
          We may revise these Terms periodically. When meaningful updates occur, we will notify learners through our in-app notification center and update the &quot;Last updated&quot; timestamp at the top of this document. Continued use of PyLabs following published changes constitutes agreement to the modified terms.
        </p>
      </LegalSection>

      <LegalSection
        {...section(8)}
        lede="Have questions regarding these terms or moderation decisions?"
        badge="Support"
        badgeTone="primary"
      >
        <div className="rounded-xl border border-primary-border bg-card p-5 shadow-card">
          <PrivacyContact />
        </div>
      </LegalSection>
    </div>
  );
}
