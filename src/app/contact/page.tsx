import type { Metadata } from "next";
import Link from "@/components/link";
import { PageHero } from "@/components/run-it";
import { CONTACT_EMAIL, CONTACT_MAILTO } from "@/lib/contact";

const PATH = "/contact";
const TITLE = "Contact PyLabs";
const DESCRIPTION = "How to reach Mahadi Hasan, who makes PyLabs: email for questions, schools and privacy requests, and the Feedback button for bugs and ideas.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, url: PATH },
};

export default function ContactPage() {
  return (
    <div className="page-stack">
      <PageHero id="contact-title" title="Contact" lede="PyLabs is made by one teacher, Mahadi Hasan. Email is the way to reach him." />

      <section aria-labelledby="contact-email" className="measure space-y-3">
        <h2 id="contact-email" className="text-title">
          Email
        </h2>
        <p className="text-base">
          Write to{" "}
          <a href={CONTACT_MAILTO} className="text-link" data-testid="link-contact-email">
            {CONTACT_EMAIL}
          </a>{" "}
          for questions about the courses, using PyLabs with a school or class, or a privacy request. Never send a password or a
          sign-in code by email.
        </p>
      </section>

      <section aria-labelledby="contact-feedback" className="measure space-y-3">
        <h2 id="contact-feedback" className="text-title">
          A bug or an idea
        </h2>
        <p className="text-base">
          Use the Feedback button at the bottom of any page. It can include a screenshot, and it reaches the same person. How
          everything works is in{" "}
          <Link href="/guide" className="text-link">
            the guide
          </Link>
          , and how your data is handled is in the{" "}
          <Link href="/privacy" className="text-link">
            privacy policy
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
