"use client";

import { OnIntent } from "@/components/on-intent";
import { NotesTrigger } from "@/components/dock-triggers";

const load = () => import("./notes-panel").then((module) => module.NotesPanel);

/** The dock's notes button, for signed-in learners. The editor loads when it is reached for. */
export function NotesButton({ owner }: { owner: number }) {
  return (
    <OnIntent load={load} props={{ owner }}>
      <div>
        <NotesTrigger />
      </div>
    </OnIntent>
  );
}
