import { GuideLink } from "@/components/guide-link";
import type { Metadata } from "next";
import Link from "@/components/link";
import { pathForLesson } from "@/lib/routes";
import { PlaygroundClient } from "@/components/playground-client";
import { PlaygroundExampleIcon } from "@/components/playground-example-icon";
import { currentUser } from "@/lib/session";
import { loadPlaygroundFile } from "@/app/actions/playground";
import { cheatSheetSnippet } from "@/lib/cheatsheet-snippet";
import { PLAYGROUND_TEMPLATES, playgroundTemplate, templateHref } from "@/lib/playground-templates";
import { readPublicCode } from "@/lib/public-link-read";
import { MadeByLearners } from "./made-by-learners";
import { JsonLd } from "@/components/json-ld";
import { canonicalUrl } from "@/lib/seo";

type PlaygroundSearch = { fileId?: string; snippet?: string | string[]; link?: string; template?: string | string[] };

const TITLE = "Free online Python compiler and playground";
const DESCRIPTION =
  "Write and run Python 3 online for free, right in your browser: no install, no sign-up to run code, input() support, and saving to your own Drive.";

/**
 * The blank Playground is indexable. Opened with a saved file, a cheat sheet
 * snippet, a starter template or a public code link it shows a copy of other
 * code, so it carries noindex, matching the middleware's X-Robots-Tag (isNoIndexUrl).
 */
export async function generateMetadata({ searchParams }: { searchParams?: Promise<PlaygroundSearch> }): Promise<Metadata> {
  const params = searchParams ? await searchParams : undefined;
  const opened = Boolean(params && (params.fileId || params.snippet || params.link || params.template));
  return {
    title: TITLE,
    description: DESCRIPTION,
    openGraph: { title: TITLE, description: DESCRIPTION, url: "/playground" },
    ...(opened ? { robots: { index: false, follow: false } } : {}),
  };
}

/**
 * The blank Playground described as a free web app, so search and AI answers
 * for "online Python compiler" can name it. Matches the page's title and
 * description; the page itself is the app.
 */
function playgroundJsonLd() {
  const url = canonicalUrl("/playground");
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "@id": `${url}#app`,
    url,
    name: TITLE,
    description: DESCRIPTION,
    applicationCategory: "EducationalApplication",
    operatingSystem: "Any web browser",
    browserRequirements: "Requires JavaScript and WebAssembly",
    isAccessibleForFree: true,
    inLanguage: "en",
    offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
    provider: { "@id": "https://pylabs.mahadi.net/#organization" },
  };
}

/** The keys the playground answers to (`playground-client.tsx`); shown, never bound here. */
const KEYS: { keys: string[]; does: string }[] = [
  { keys: ["Ctrl", "Enter"], does: "Run" },
  { keys: ["Ctrl", "S"], does: "Save to Drive" },
  { keys: ["F"], does: "Fullscreen" },
  { keys: ["Esc"], does: "Leave fullscreen" },
];

export default async function PlaygroundPage({
  searchParams,
}: {
  searchParams?: Promise<PlaygroundSearch>;
}) {
  const user = await currentUser();
  const params = searchParams ? await searchParams : undefined;
  const rawFileId = params?.fileId ? Number(params.fileId) : undefined;

  let initialFile: { id: number; name: string; code: string; version: number; readOnly: boolean; folder?: string } | undefined;
  if (user && rawFileId && Number.isSafeInteger(rawFileId)) {
    const result = await loadPlaygroundFile(rawFileId);
    if (result.ok) initialFile = { id: result.fileId, name: result.filename, code: result.code, version: result.version, readOnly: result.readOnly, folder: result.folder };
  }
  // "Open a copy" from a public code link (WI-19): the code arrives as a
  // read-only original, so Save makes the reader's own copy and never touches
  // the owner's file. Guests can read and run it; saving needs sign-in.
  if (!initialFile && params?.link) {
    const shared = await readPublicCode(params.link);
    if (shared.status === "ok") initialFile = { id: shared.link.fileId, name: shared.link.fileName, code: shared.code, version: 1, readOnly: true };
  }
  // A cheat sheet row or a starter template, looked up by id; an unknown id opens the usual blank file.
  const initialSnippet = initialFile ? null : (cheatSheetSnippet(params?.snippet) ?? playgroundTemplate(params?.template));
  // The editor keeps its code in state, so a link from one example or file to
  // another on this page would otherwise leave the old code in place. A new key
  // per opened item gives the editor a fresh start.
  const editorKey = initialFile ? `file-${initialFile.id}` : initialSnippet ? `snippet-${initialSnippet.name}` : "blank";

  return (
    <div className="bench-wide">
      <JsonLd data={playgroundJsonLd()} />
      <h1 id="playground-title" className="sr-only">
        {TITLE}
      </h1>
      {/* Starter programs, above the editor so a visitor sees turtle, charts and
          NumPy before writing a line (WP-21; moved up 2026-12-20, owner). Each
          opens as a new, unsaved file. */}
      <section aria-labelledby="playground-examples" className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2" data-testid="playground-examples">
        <h2 id="playground-examples" className="text-item font-semibold">
          Start from an example
        </h2>
        {/* On a phone the examples are one row that scrolls sideways, so the editor
            starts on the first screen; a shade on the side says there is more. */}
        <ul className="flex gap-2 max-sm:w-full max-sm:scroll-cue max-sm:pb-1 sm:flex-wrap">
          {PLAYGROUND_TEMPLATES.map((template) => (
            <li key={template.id} className="shrink-0">
              <Link
                href={templateHref(template.id)}
                title={template.about}
                className="row-link tap inline-flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-sm font-medium text-foreground hover:border-foreground hover:bg-muted"
                data-testid={`link-template-${template.id}`}
              >
                <PlaygroundExampleIcon id={template.id} className="size-4 shrink-0 text-primary-text" />
                {template.label}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <PlaygroundClient
        key={editorKey}
        user={user ? { id: user.id, name: user.name, email: user.email } : null}
        initialFile={initialFile}
        initialSnippet={initialSnippet}
      />
      <div className="mt-3 grid gap-x-column gap-y-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <p className="text-sm text-muted-foreground">
          input() asks in the output pane. <GuideLink id="playground" label="How the playground works" />
        </p>
        <ul className="flex flex-wrap gap-x-block gap-y-2 max-lg:hidden" aria-label="Keyboard shortcuts" data-testid="playground-keys">
          {KEYS.map((item) => (
            <li key={item.does} className="flex items-center gap-2 text-sm">
              <span className="flex items-center gap-1">
                {item.keys.map((key) => (
                  <kbd key={key} className="rounded-sm border border-border px-1.5 py-0.5 font-mono text-xs text-foreground">
                    {key}
                  </kbd>
                ))}
              </span>
              <span className="text-muted-foreground">{item.does}</span>
            </li>
          ))}
        </ul>
      </div>
      {/* Plain words for people who searched "online Python compiler": what this is and what it can do. */}
      <section aria-labelledby="playground-about" className="mt-section measure space-y-3" data-testid="playground-about">
        <h2 id="playground-about" className="text-item font-semibold">
          A free online Python compiler
        </h2>
        <p className="text-base text-muted-foreground">
          The Playground runs real Python 3 inside your browser tab, so nothing needs installing and your code never waits for a
          server. It works on a laptop, a tablet or a shared school computer.
        </p>
        <ul className="list-disc space-y-1 pl-block text-base text-muted-foreground">
          <li>Type on the left and press Run. Output, error messages and input() questions appear on the right.</li>
          <li>The standard library is there, including math, random, datetime, json, re and collections.</li>
          <li>Draw with turtle: import turtle and the drawing appears beside the output.</li>
          <li>NumPy and Matplotlib are there too: work on whole arrays, and plt.show() draws a chart under the output.</li>
          <li>Open, read and write files with open(), as on a computer: press Files to add text or CSV files, or a whole folder.</li>
          <li>Step through a program one line at a time and watch each name change.</li>
          <li>Running code needs no account. Sign in free to save programs to your Drive and share them with a link or a class.</li>
          <li>Share a read-only link, or embed the program on your own web page.</li>
        </ul>
        <p className="text-base text-muted-foreground">
          New to Python?{" "}
          <Link href={pathForLesson("what-is-python")} className="text-link">
            Start with the first lesson
          </Link>
          , then come back here to try your own ideas.
        </p>
      </section>
      {/* Loads in the browser near the page end: built copies hold no database data. */}
      <MadeByLearners />
    </div>
  );
}
