import type { Metadata } from "next";
import { headers } from "next/headers";
import { GuideClient } from "@/components/guide-client";
import { FAQ_ITEMS } from "@/lib/faq";
import { docsFacts } from "@/lib/docs-facts";
import { guideLimits } from "@/lib/guide/limits";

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

export default async function GuidePage() {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <>
      <script
        type="application/ld+json"
        nonce={nonce}
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <GuideClient facts={docsFacts()} faq={FAQ_ITEMS} limits={guideLimits()} />
    </>
  );
}

