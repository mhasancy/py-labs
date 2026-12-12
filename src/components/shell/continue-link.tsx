"use client";

/**
 * "Continue": back to the last lesson opened in this browser, as Codecademy
 * and Duolingo offer (owner's yes, 2026-12-12). Hidden until there is a lesson
 * to go back to, and on that lesson itself. The name starts with the visible
 * word, so speech input that says "Continue" finds it.
 */
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { CornerDownRight } from "lucide-react";
import Link from "@/components/link";
import { buttonClass } from "@/components/ui";
import { cn } from "@/lib/utils";
import { LAST_LESSON_EVENT, LAST_LESSON_KEY, readLastLesson, type LastLesson } from "@/lib/last-lesson";

export function ContinueLink({ className }: { className?: string }) {
  const pathname = usePathname();
  const [lesson, setLesson] = useState<LastLesson | null>(null);

  useEffect(() => {
    const sync = () => setLesson(readLastLesson());
    sync();
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === LAST_LESSON_KEY) sync();
    };
    window.addEventListener(LAST_LESSON_EVENT, sync);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(LAST_LESSON_EVENT, sync);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  if (!lesson || lesson.href === pathname) return null;

  return (
    <Link
      href={lesson.href}
      aria-label={`Continue: ${lesson.title}`}
      title={`Continue: ${lesson.title}`}
      className={cn(buttonClass({ variant: "ghost", size: "sm" }), "gap-1.5", className)}
      data-testid="link-continue"
    >
      <CornerDownRight size={16} aria-hidden="true" />
      <span className="max-sm:sr-only">Continue</span>
    </Link>
  );
}
