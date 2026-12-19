import type { Metadata } from "next";
import Link from "@/components/link";
import { JsonLd } from "@/components/json-ld";
import { PageHero } from "@/components/run-it";
import { STATS } from "@/content/stats";
import { canonicalUrl } from "@/lib/seo";

/*
 * DRAFT for the owner to check before it goes live (growth plan, 2026-12-12).
 * Every fact here is one the owner has stated or the site already shows; the
 * school's name is left out until he says it may be named.
 */

const PATH = "/about";
const TITLE = "About PyLabs and its teacher, Mahadi Hasan";
const DESCRIPTION =
  "PyLabs is a free Python course made by Mahadi Hasan, a computing teacher. Why it exists, how lessons and quizzes are checked, and how to reach him.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, url: PATH },
};

export default function AboutPage() {
  const url = canonicalUrl(PATH);
  const structured = {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    "@id": `${url}#page`,
    url,
    name: TITLE,
    mainEntity: {
      "@type": "Person",
      "@id": `${url}#mahadi`,
      name: "Mahadi Hasan",
      jobTitle: "Computing teacher",
      knowsAbout: ["Python", "Computer science", "IGCSE ICT", "IGCSE Computer Science", "IAL IT", "IAL Computer Science"],
      url: "https://mahadi.net",
      sameAs: ["https://github.com/mhasancy"],
    },
  };

  return (
    <div className="page-stack">
      <JsonLd data={structured} />
      <PageHero
        id="about-title"
        title="About PyLabs"
        lede="PyLabs is made by one teacher, Mahadi Hasan, for anyone who wants to learn Python by writing it."
      />

      <section aria-labelledby="about-who" className="measure space-y-3">
        <h2 id="about-who" className="text-title">
          Who makes it
        </h2>
        <p className="text-base">
          Mahadi Hasan teaches IGCSE ICT and Computer Science, and IAL IT and Computer Science. He wrote PyLabs so that his students, and anyone else, could
          practise Python the way it is learned best: by typing a program, running it, reading the error and fixing it.
        </p>
      </section>

      <section aria-labelledby="about-what" className="measure space-y-3">
        <h2 id="about-what" className="text-title">
          What you get, free
        </h2>
        <p className="text-base">
          Three courses, from your first <code className="font-mono">print()</code> to classes and generators: {STATS.lessons} lessons,{" "}
          {STATS.labTasks} Lab tasks and {STATS.questions} quiz questions. Lessons, the{" "}
          <Link href="/playground" className="text-link">
            Playground
          </Link>{" "}
          and the{" "}
          <Link href="/reference" className="text-link">
            reference
          </Link>{" "}
          open without an account. A free ID needs no email address and keeps your progress, marks and files.
        </p>
      </section>

      <section aria-labelledby="about-checked" className="measure space-y-3">
        <h2 id="about-checked" className="text-title">
          How the content is checked
        </h2>
        <p className="text-base">
          Python runs in your browser as real CPython, so every example behaves as it would on your own computer. Every code
          answer in a quiz was run in real Python before it was published, and quizzes are marked on the server, so the
          answer keys stay hidden until you finish.
        </p>
      </section>

      <section aria-labelledby="about-contact" className="measure space-y-3">
        <h2 id="about-contact" className="text-title">
          Get in touch
        </h2>
        <p className="text-base">
          Email Mahadi through the{" "}
          <Link href="/contact" className="text-link">
            contact page
          </Link>
          , or use the Feedback button on any page for a mistake or an idea. How everything works is in{" "}
          <Link href="/guide" className="text-link">
            the guide
          </Link>
          . How your data is handled is in the{" "}
          <Link href="/privacy" className="text-link">
            privacy policy
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
