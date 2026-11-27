import type { Metadata } from "next";
import { headers } from "next/headers";
import { DocsClient } from "@/components/docs-client";
import { FAQ_ITEMS } from "@/lib/faq";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Documentation & User Guide | PyLabs",
  description:
    "Comprehensive guide to PyLabs: interactive Python curriculum, in-browser playground, cloud drive file saving, quizzes, practice challenges, certificates, and pro tips.",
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
      "Everything you can do on PyLabs: interactive lessons, playground cloud saving, quizzes, exams, certificates, and shortcuts.",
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
  const user = await currentUser();
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <>
      <script
        type="application/ld+json"
        nonce={nonce}
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <DocsClient signedIn={Boolean(user)} />
    </>
  );
}

