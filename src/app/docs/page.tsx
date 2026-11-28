import type { Metadata } from "next";
import { headers } from "next/headers";
import { DocsClient } from "@/components/docs-client";
import { FAQ_ITEMS } from "@/lib/faq";
import { docsFacts } from "@/lib/docs-facts";

export const metadata: Metadata = {
  title: "Documentation & User Guide | PyLabs",
  description:
    "Guide to PyLabs: Python courses, in-browser playground, Drive file saving, Lab practice, quizzes and exams, XP seasons, certificates, and shortcuts.",
  keywords: [
    "Python documentation",
    "PyLabs guide",
    "learn python in browser",
    "python playground docs",
    "python certificate",
    "python practice exercises",
  ],
  openGraph: {
    title: "Documentation & User Guide | PyLabs",
    description:
      "Everything you can do on PyLabs: interactive lessons, Lab practice, playground saving, quizzes, exams, XP seasons, certificates, and shortcuts.",
    type: "article",
    url: "https://pylabs.mahadi.net/docs",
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

export default async function DocsPage() {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <>
      <script
        type="application/ld+json"
        nonce={nonce}
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <DocsClient facts={docsFacts()} faq={FAQ_ITEMS} />
    </>
  );
}

