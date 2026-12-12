import Link from "@/components/link";
import { Library, Search } from "lucide-react";
import { Button, ButtonLink, inputClass } from "@/components/ui";
import { Pointer } from "@/components/run-it";

/**
 * Not found, told as a traceback: the last line says what went wrong, which is
 * the first thing a learner is taught to read.
 */
export default function NotFound() {
  return (
    <div className="page-center">
      <div className="max-w-4xl">
        <pre className="font-mono text-code whitespace-pre-wrap text-muted-foreground" aria-hidden="true">
          {"Traceback (most recent call last):\n"}
          {'  File "browser", line 1, in <module>\n'}
          {"    open(this_address)\n"}
          <span className="text-danger-text">PageNotFoundError</span>: 404
        </pre>
        <h1 className="mt-4 text-page">That page is not here</h1>
        <p className="mt-3 max-w-xl text-lede text-muted-foreground">
          The address may be outdated, or the page may have moved. You can pick a course or look something up instead.
        </p>
        {/* A search box, as W3Schools and MDN give a lost reader (2026-12-12). */}
        <form action="/search" role="search" className="mt-block max-w-xl" data-testid="not-found-search">
          <label htmlFor="not-found-q" className="text-base font-semibold">
            Search lessons
          </label>
          <div className="mt-2 flex gap-2">
            <input id="not-found-q" name="q" type="search" autoComplete="off" className={inputClass} />
            <Button type="submit" variant="outline" className="shrink-0">
              <Search aria-hidden="true" /> Search
            </Button>
          </div>
        </form>
        <div className="mt-block flex flex-wrap gap-2">
          <ButtonLink href="/courses" size="lg">
            <Pointer /> Browse courses
          </ButtonLink>
          <ButtonLink href="/reference" size="lg" variant="outline">
            <Library aria-hidden="true" /> Reference library
          </ButtonLink>
        </div>
        <Link href="/" className="tap mt-block inline-flex min-h-8 items-center text-base font-semibold underline underline-offset-4">
          Back to the home page
        </Link>
      </div>
    </div>
  );
}
