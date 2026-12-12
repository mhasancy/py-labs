import type { Metadata } from "next";
import {
  LegalPage,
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
  { id: "agreement", title: "Agreement to terms" },
  { id: "accounts", title: "Account registration and security" },
  { id: "code-execution", title: "Code execution and sandboxing" },
  { id: "storage", title: "Cloud Drive and storage fair use" },
  { id: "xp-leaderboards", title: "XP, seasons and leaderboards" },
  { id: "intellectual-property", title: "Intellectual property rights" },
  { id: "disclaimers", title: "Disclaimers and limitation of liability" },
  { id: "modifications", title: "Modifications to terms" },
  { id: "contact", title: "Questions and support contact" },
];

/** Section props by position, so the contents window and the headings cannot drift. */
function section(index: number) {
  const { id, title } = SECTIONS[index];
  return { id, title, index };
}

export default function TermsPage() {
  return (
    <LegalPage>
      <LegalHero
        id="terms-title"
        title="Terms and Conditions"
        updated="December 12, 2026"
        lede="Clear, fair, and learner-first rules for using the PyLabs interactive platform."
        sections={SECTIONS}
      />

      <LegalPrinciples label="Our commitments to learners">
        <LegalPrinciple title="Free education">
          PyLabs is freely accessible for all learners. No hidden costs, mandatory subscriptions, or paywalls for core Python lessons.
        </LegalPrinciple>
        <LegalPrinciple title="You own your code">
          Any Python script, algorithm, or project you author on PyLabs belongs entirely and exclusively to you.
        </LegalPrinciple>
        <LegalPrinciple title="Fair and safe use">
          Do not use PyLabs to store malicious software, abuse capacity budgets, or compromise sandbox security.
        </LegalPrinciple>
      </LegalPrinciples>

      <LegalSection {...section(0)} lede="Our mutual commitment when you access PyLabs:">
        <LegalBox>
          <p>
            By accessing or using PyLabs (accessible at <span className="font-mono text-foreground">https://pylabs.mahadi.net</span> and associated platform domains), you agree to be bound by these Terms and Conditions. If you do not agree with any part of these terms, you may not access or use our services.
          </p>
        </LegalBox>
      </LegalSection>

      <LegalSection
        {...section(1)}
        lede="Account ownership, learner age guidelines, and password safety:"
      >
        <div className="grid gap-x-column gap-y-block lg:grid-cols-2">
          <LegalBox title="Age and authorization">
            <p>Independent registration requires age 18 or above. Learners aged 13–17 must have parent or guardian authorization. Under-13 accounts are not supported; schools must contact the operator before institutional use.</p>
          </LegalBox>
          <LegalBox title="Credential confidentiality">
            <p>You can register with a unique username and password. You are responsible for safeguarding your credentials. Never share passwords or OTP codes with others.</p>
          </LegalBox>
          <LegalBox title="Configuring recovery">
            <p>We strongly advise setting up at least one recovery channel (security questions or Google OAuth) to avoid losing access to your learning progress. SMS phone recovery is paused.</p>
          </LegalBox>
          <LegalBox title="Profile names and fair play">
            <p>Your display name appears on your profile and certificates, so choose a name you are happy to share. One account per learner; duplicate accounts or bot automation to manipulate XP are prohibited.</p>
          </LegalBox>
          <LegalBox title="Classes">
            <p>Any signed-in learner can make a class and share its code. Share a code only with your own learners, and use what a class shows you only to support their learning. A class is not an agreement with a school or an institution, and PyLabs does not check who makes one.</p>
            <p>Teachers and learners in a class can share their own files, Playground programs and notes with it. Share only your own work, and only what you are happy for everyone in the class to see. Do not share anything that breaks these terms; the teacher can remove any shared item.</p>
          </LegalBox>
        </div>
      </LegalSection>

      <LegalSection
        {...section(2)}
        lede="Rules governing the in-browser WebAssembly Python runtime:"
      >
        <div className="grid gap-x-column gap-y-block lg:grid-cols-2">
          <LegalBox title="Sandbox integrity">
            <p>Execution occurs in an isolated browser Web Worker on an independent runner origin. You agree not to attempt to craft scripts designed to exploit browser memory or escape the execution sandbox.</p>
          </LegalBox>
          <LegalBox title="Execution timeouts and local copies">
            <p>Programs have a 5-second active execution budget, a 120-second wait for each input, and a 300-second limit for the whole program. Suspended tabs or browser memory pressure may interrupt sessions; always keep offline copies of critical scripts.</p>
          </LegalBox>
          <LegalBox title="AI hints">
            <p>When AI hints are switched on, a Lab task can give a short hint written by an AI model. AI hints can be wrong, never earn XP and are limited each day. If one does not help, use the written hints or the solution.</p>
          </LegalBox>
        </div>
      </LegalSection>

      <LegalSection
        {...section(3)}
        lede="Capacity limits, file formats, and moderation policies for PyLabs Drive:"
      >
        <div className="grid gap-x-column gap-y-block lg:grid-cols-2">
          <LegalBox title="Capacity limits" tag={{ label: "25 MB / 100 MB" }}>
            <p>Upload up to 10 files and 25 MB at a time; one file can be at most 25 MB. Each learner has a 100 MB retained storage allowance covering active files, pending uploads, and items queued for deletion.</p>
          </LegalBox>
          <LegalBox title="Supported formats" tag={{ label: "56 extensions", tone: "good" }}>
            <p>Accepted types include Python scripts, notebooks, datasets (JSON/CSV), documents, web assets, and archives. Uploaded files are not scanned for malware; execute untrusted files with caution.</p>
          </LegalBox>
          <LegalBox title="Prohibited content" tag={{ label: "Zero tolerance", tone: "warn" }}>
            <p>You may not store or share malware, pirated code, copyrighted assets without authorization, or unlawful material. Abusive accounts may be throttled or suspended.</p>
          </LegalBox>
          <LegalBox title="Moderation and sharing" tag={{ label: "Report system" }}>
            <p>Shared files open in read-only mode for named recipients. You may also make a public link to one of your own Python files; anyone with that link can read it, so share only code you wrote or may share, with no passwords, keys or other people&apos;s personal details in it. Recipients and readers can report inappropriate content; administrators may quarantine files, turn off public links or revoke sharing privileges upon review.</p>
          </LegalBox>
        </div>
      </LegalSection>

      <LegalSection
        {...section(4)}
        lede="How XP is earned and how rankings work:"
      >
        <div className="grid gap-x-column gap-y-block lg:grid-cols-2">
          <LegalBox title="Verified learning only">
            <p>XP comes only from completing lessons and from server-scored lesson quizzes, module exams and course finals. A retake earns only the improvement over your best. Lab tasks, streaks and achievements earn no XP, and XP is never taken away.</p>
          </LegalBox>
          <LegalBox title="Seasons">
            <p>Seasons run January to April, May to August and September to December (UTC). When a season ends, its final standings are archived and do not change afterwards.</p>
          </LegalBox>
          <LegalBox title="Public leaderboards">
            <p>Season and all-time leaderboards are public and show your first name and last initial (from your display name), XP and rank, never your username or full name. You can leave every board yourself from your account page, or ask the operator to exclude your account.</p>
          </LegalBox>
          <LegalBox title="No manipulation">
            <p>Duplicate accounts, scripted answers or any other attempt to inflate XP or rank are prohibited. The operator may exclude such accounts from leaderboards or suspend them.</p>
          </LegalBox>
        </div>
      </LegalSection>

      <LegalSection
        {...section(5)}
        lede="Clarity on what belongs to you versus what belongs to the platform:"
      >
        <div className="grid gap-x-column gap-y-block lg:grid-cols-2">
          <LegalBox tone="success" title="Your code and projects">
            <p>
              You retain <strong>100% intellectual property rights</strong> to all code, text notes, and files you create or upload on PyLabs. We claim zero ownership or licensing rights over your work.
            </p>
          </LegalBox>
          <LegalBox title="PyLabs curriculum and platform">
            <p>Course lessons, quiz items, challenge solutions, branding, and custom UI components are protected by copyright. Automated scraping or commercial redistribution is strictly prohibited.</p>
          </LegalBox>
        </div>
      </LegalSection>

      <LegalSection {...section(6)} lede="Educational scope and warranty disclaimers:">
        <LegalBox>
          <p>
            Service availability and capacity depend on cloud deployment health and your local device. No explicit uptime guarantee is created by this platform. Always maintain offline copies of your important scripts.
          </p>
          <p>
            Quiz and course certificates describe unproctored educational completion based on server-scored assessments. In-browser Lab and exercise completion reflects self-reported practice and is not independent proof of professional software engineering competency. Nothing in these terms excludes rights or liabilities that applicable law prohibits from exclusion.
          </p>
        </LegalBox>
      </LegalSection>

      <LegalSection {...section(7)} lede="How updates to our terms are communicated:">
        <p className="max-w-3xl text-base text-muted-foreground">
          We may revise these Terms periodically. When meaningful updates occur, we will tell signed-in learners in a one-time message in PyLabs and update the &quot;Last updated&quot; timestamp at the top of this document. Continued use of PyLabs following published changes constitutes agreement to the modified terms.
        </p>
      </LegalSection>

      <LegalSection
        {...section(8)}
        lede="Have questions regarding these terms or moderation decisions?"
      >
        <div className="border-t border-border-subtle pt-4">
          <PrivacyContact />
        </div>
      </LegalSection>
    </LegalPage>
  );
}
