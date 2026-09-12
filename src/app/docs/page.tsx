import type { Metadata } from "next";
import { DocsClient } from "@/components/docs-client";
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
    url: "https://mahadi.net/docs",
  },
};

export default async function DocsPage() {
  const user = await currentUser();
  return <DocsClient signedIn={Boolean(user)} />;
}

