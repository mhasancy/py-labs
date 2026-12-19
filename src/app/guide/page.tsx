import type { Metadata } from "next";
import { headers } from "next/headers";
import { GuideClient } from "@/components/guide-client";
import { FAQ_ITEMS } from "@/lib/faq";
import { docsFacts } from "@/lib/docs-facts";
import { guideLimits } from "@/lib/guide/limits";
import { WHATS_NEW } from "@/lib/guide/whats-new";
import Link from "@/components/link";

export const metadata: Metadata = {
  title: "Guide: how to use PyLabs",
  description:
    "How to use every PyLabs feature, step by step: lessons, the Lab, the playground, your Drive and notes, quizzes, classes, XP and certificates.",
  keywords: [
    "Python documentation",
    "PyLabs guide",
    "learn python in browser",
    "python playground docs",
    "python certificate",
    "python practice exercises",
  ],
  openGraph: {
    title: "Guide: how to use PyLabs",
    description:
      "Everything you can do on PyLabs: interactive lessons, Lab practice, playground saving, quizzes, exams, XP seasons, certificates, and shortcuts.",
    type: "article",
    url: "https://pylabs.mahadi.net/guide",
  },
};

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ_ITEMS.map((faq) => ({
    "@type": "Question",
    name: faq.q,
    acceptedAnswer: { "@type": "Answer", text: faq.a },
  })),
};

/** Dated changes, shown under the guide's title so the page heading comes first. */
const whatsNew = (
  <section aria-labelledby="whats-new" className="space-y-3" data-testid="whats-new">
    <h2 id="whats-new" className="text-title">
      What&apos;s new
    </h2>
    <ul className="border-b border-border-subtle">
      {WHATS_NEW.map((item, index) => (
        <li key={`${item.date}-${item.entryId}-${index}`} className="border-t border-border-subtle">
          <Link href={`/guide#f-${item.entryId}`} className="row-link flex flex-wrap items-baseline gap-x-4 py-3 hover:bg-muted">
            <span className="text-sm tabular-nums text-muted-foreground">{item.date}</span>
            <span className="min-w-0 flex-1 text-base">{item.text}</span>
          </Link>
        </li>
      ))}
    </ul>
  </section>
);

export default async function GuidePage() {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <>
      <script
        type="application/ld+json"
        nonce={nonce}
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <GuideClient facts={docsFacts()} faq={FAQ_ITEMS} limits={guideLimits()} whatsNew={whatsNew} />
    </>
  );
}

