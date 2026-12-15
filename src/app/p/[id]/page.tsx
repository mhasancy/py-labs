import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHero } from "@/components/run-it";
import { PythonCode } from "@/components/python-code";
import { PublicLinkReport } from "@/components/public-link-report";
import { ButtonLink } from "@/components/ui";
import Link from "@/components/link";
import { LESSONS } from "@/content";
import { readPublicCode } from "@/lib/public-link-read";
import { pathForLesson } from "@/lib/routes";
import { currentUser, signInPath } from "@/lib/session";
import { publicLinkPath } from "@/lib/public-links";
import { publicName } from "@/lib/public-name";

/**
 * A public read-only code link (improvement guide WI-19 step 2). Anyone with
 * the address can read the code, signed in or not. Nothing runs here: "Open a
 * copy" loads the code into the reader's own Playground as an unsaved file.
 * Never indexed (this metadata, and X-Robots-Tag from the middleware through
 * src/lib/seo.ts); private, no-store like every page.
 */
export const metadata: Metadata = {
  title: "Shared Python code",
  robots: { index: false, follow: false },
};

export default async function PublicCodePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const read = await readPublicCode(id);
  if (read.status === "missing") notFound();
  if (read.status === "limited") {
    return (
      <div className="page-stack">
        <PageHero
          id="public-code-title"
          title="Too many opens"
          lede="This connection has opened a lot of shared code in the last hour. Please try again later."
        />
      </div>
    );
  }
  const { link, code } = read;
  const user = await currentUser();
  // A public name only: a username here would let any reader share files with the owner.
  const owner = link.ownerName ? publicName(link.ownerName) : "a PyLabs learner";

  return (
    <div className="page-stack">
      <PageHero
        id="public-code-title"
        title={<span className="font-mono break-all">{link.fileName}</span>}
        lede={`Shared by ${owner}. You can read it here; nothing runs on this page. PyLabs does not check code that learners share.`}
        actions={
          <ButtonLink href={`/playground?link=${link.id}`} data-testid="link-open-public-copy">
            Open a copy in the Playground
          </ButtonLink>
        }
      />
      <section aria-label="Code" data-testid="public-code">
        <PythonCode code={code} label="Shared code" />
      </section>
      <p className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        {user ? (
          <PublicLinkReport linkId={link.id} />
        ) : (
          <Link href={await signInPath(publicLinkPath(link.id))} className="text-link" data-testid="link-signin-to-report">
            Sign in to report this code
          </Link>
        )}
      </p>
      {user ? null : (
        <section aria-labelledby="public-code-invite" className="measure space-y-2" data-testid="public-code-invite">
          <h2 id="public-code-invite" className="text-subtitle">
            Made on PyLabs
          </h2>
          <p className="text-base text-muted-foreground">
            Learn Python free, with nothing to install. Start with{" "}
            <Link href={pathForLesson(LESSONS[0].id)} className="text-link" data-testid="link-public-first-lesson">
              the first lesson
            </Link>
            , or write your own program in{" "}
            <Link href="/playground" className="text-link" data-testid="link-public-playground">
              the Playground
            </Link>
            .
          </p>
        </section>
      )}
    </div>
  );
}
