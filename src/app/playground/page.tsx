import type { Metadata } from "next";
import { PlaygroundClient } from "@/components/playground-client";
import { currentUser } from "@/lib/session";
import { loadPlaygroundFile } from "@/app/actions/playground";
import { cheatSheetSnippet } from "@/lib/cheatsheet-snippet";
import { readPublicCode } from "@/lib/public-link-read";

export const metadata: Metadata = {
  title: "Python playground",
  description:
    "Write and run Python in your browser: code on the left, output on the right, resizable panes, and fullscreen.",
};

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
  searchParams?: Promise<{ fileId?: string; snippet?: string | string[]; link?: string }>;
}) {
  const user = await currentUser();
  const params = searchParams ? await searchParams : undefined;
  const rawFileId = params?.fileId ? Number(params.fileId) : undefined;

  let initialFile: { id: number; name: string; code: string; version: number; readOnly: boolean } | undefined;
  if (user && rawFileId && Number.isSafeInteger(rawFileId)) {
    const result = await loadPlaygroundFile(rawFileId);
    if (result.ok) initialFile = { id: result.fileId, name: result.filename, code: result.code, version: result.version, readOnly: result.readOnly };
  }
  // "Open a copy" from a public code link (WI-19): the code arrives as a
  // read-only original, so Save makes the reader's own copy and never touches
  // the owner's file. Guests can read and run it; saving needs sign-in.
  if (!initialFile && params?.link) {
    const shared = await readPublicCode(params.link);
    if (shared.status === "ok") initialFile = { id: shared.link.fileId, name: shared.link.fileName, code: shared.code, version: 1, readOnly: true };
  }
  // A cheat sheet row, looked up by id; an unknown id opens the usual blank file.
  const initialSnippet = initialFile ? null : cheatSheetSnippet(params?.snippet);

  return (
    <div className="bench-wide">
      <h1 id="playground-title" className="sr-only">
        Python playground
      </h1>
      <PlaygroundClient
        user={user ? { id: user.id, name: user.name, email: user.email } : null}
        initialFile={initialFile}
        initialSnippet={initialSnippet}
      />
      <div className="mt-3 grid gap-x-column gap-y-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <p className="text-sm text-muted-foreground">
          <strong className="font-semibold text-foreground">A blank file and a Run button.</strong> input() asks in the output pane.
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
    </div>
  );
}
