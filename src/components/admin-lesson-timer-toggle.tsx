"use client";

import { useState, useTransition } from "react";
import { setLessonTimer } from "@/app/actions/admin";

export function AdminLessonTimerToggle({
  userId,
  lessonId,
  lessonTitle,
  initialOn,
}: {
  userId: number;
  lessonId: string;
  lessonTitle: string;
  initialOn: boolean;
}) {
  const [on, setOn] = useState(initialOn);
  const [pending, startTransition] = useTransition();

  const toggle = () => {
    const next = !on;
    setOn(next);
    startTransition(async () => {
      const res = await setLessonTimer(userId, lessonId, next);
      if (!res.ok) setOn(!next);
    });
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={`Study timer for ${lessonTitle}`}
      disabled={pending}
      onClick={toggle}
      data-testid={`toggle-timer-${lessonId}`}
      className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60 ${
        on ? "border-good/40 bg-good/10 text-good" : "border-warn/40 bg-warn/10 text-warn"
      }`}
    >
      Timer {on ? "on" : "off"}
    </button>
  );
}
