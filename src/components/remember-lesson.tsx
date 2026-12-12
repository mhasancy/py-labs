"use client";

/** Writes this lesson as the one to continue from. Renders nothing. */
import { useEffect } from "react";
import { rememberLesson } from "@/lib/last-lesson";

export function RememberLesson({ href, title }: { href: string; title: string }) {
  useEffect(() => {
    rememberLesson({ href, title });
  }, [href, title]);
  return null;
}
