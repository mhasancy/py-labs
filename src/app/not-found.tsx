import Link from "@/components/link";
import { Library } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { Pointer } from "@/components/run-it";

/**
 * Not found, told as a traceback: the last line says what went wrong, which is
 * the first thing a learner is taught to read.
 */
export default function NotFound() {
  return (
    <div className="page-center">
      <div className="max-w-4xl">
        <pre className="font-mono text-code leading-relaxed whitespace-pre-wrap text-muted-foreground" aria-hidden="true">
          {"Traceback (most recent call last):\n"}
          {'  File "browser", line 1, in <module>\n'}
          {"    open(this_address)\n"}
          <span className="text-danger-text">PageNotFoundError</span>: 404
        </pre>
        <h1 className="mt-6 text-display">That page is not here</h1>
        <p className="mt-5 max-w-xl text-lede text-muted-foreground">
          The address may be outdated, or the page may have moved. You can pick a course or look something up instead.
        </p>
        <div className="mt-8 flex flex-wrap gap-2.5">
          <ButtonLink href="/courses" size="lg">
            <Pointer /> Browse courses
          </ButtonLink>
          <ButtonLink href="/reference" size="lg" variant="outline">
            <Library aria-hidden="true" /> Reference library
          </ButtonLink>
        </div>
        <Link href="/" className="tap mt-6 inline-flex min-h-8 items-center text-base font-semibold underline underline-offset-4">
          Back to the home page
        </Link>
      </div>
    </div>
  );
}
