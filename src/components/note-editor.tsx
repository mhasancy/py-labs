"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "@/components/link";
import { ButtonLink } from "@/components/ui";
import { updateNote } from "@/app/actions/learn";

type NoteEditorProps = {
  lessonId: string;
  initialNote: string;
  signedIn: boolean;
};

export function NoteEditor({
  lessonId,
  initialNote,
  signedIn,
}: NoteEditorProps) {
  const here = usePathname() || "/notes";
  const [body, setBody] = useState(initialNote);
  const [status, setStatus] = useState<"saved" | "saving" | "error">("saved");
  const savedBody = useRef(initialNote);
  const latestBody = useRef(initialNote);
  const [isPending, startTransition] = useTransition();

  const save = useCallback(
    (nextBody: string) => {
      if (nextBody === savedBody.current) return;

      setStatus("saving");
      startTransition(async () => {
        const result = await updateNote(lessonId, nextBody);
        if (!result.ok) {
          setStatus("error");
          return;
        }

        savedBody.current = nextBody;
        // A response for an older draft must not mark a newer draft as saved.
        if (latestBody.current === nextBody) setStatus("saved");
      });
    },
    [lessonId, startTransition],
  );

  useEffect(() => {
    latestBody.current = body;
    if (body === savedBody.current) {
      setStatus("saved");
      return;
    }

    // Debouncing preserves the familiar editor feel without writing every key.
    const timer = window.setTimeout(() => save(body), 1500);
    return () => window.clearTimeout(timer);
  }, [body, save]);

  if (!signedIn) {
    return (
      // A quiet row, not a full-width call to action: notes are optional and sit beside the lesson's main steps.
      <div className="mt-section flex flex-col gap-4 border-y border-border py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-title">Your notes</h2>
          <p className="text-base text-muted-foreground">Sign in to keep private notes alongside this lesson.</p>
        </div>
        <ButtonLink href={`/signin?next=${encodeURIComponent(here)}`} size="sm" variant="outline" className="w-fit shrink-0">
          Sign in to take notes
        </ButtonLink>
      </div>
    );
  }

  const statusText = isPending || status === "saving" ? "Saving" : "Saved";

  return (
    <section className="mt-section border-t border-border pt-block">
      <div className="flex items-baseline justify-between gap-4">
        <div>
          <h2 className="text-title">Your notes</h2>
          <p className="text-base text-muted-foreground">
            Keep the details you want to revisit in one place.{" "}
            <Link href="/notes" className="text-link font-medium">
              All your notes
            </Link>
          </p>
        </div>
        <p
          className={
            status === "error"
              ? "shrink-0 text-xs font-medium text-danger-text"
              : "shrink-0 text-xs font-medium text-muted-foreground"
          }
          data-testid="text-note-status"
          role="status"
        >
          {status === "error" ? "Could not save" : statusText}
        </p>
      </div>
      <textarea
        value={body}
        onChange={(event) => {
          setBody(event.target.value);
          setStatus("saving");
        }}
        onBlur={() => save(body)}
        rows={7}
        maxLength={8000}
        placeholder="Write a note about this lesson…"
        className="mt-4 min-h-36 w-full resize-y rounded-md border border-input bg-popover px-4 py-3 text-base outline-none placeholder:text-muted-foreground hover:border-muted-foreground focus:border-primary"
        data-testid="input-note"
      />
    </section>
  );
}
