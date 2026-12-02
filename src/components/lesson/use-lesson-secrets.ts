"use client";

import { useCallback, useRef, useState } from "react";
import { revealLessonSecret } from "@/app/actions/lesson-reveal";

/**
 * Fetches hints, solutions and quiz answers one request at a time. The public
 * lesson JSON no longer carries them, so a view asks only when the learner
 * clicks, and guests get a sign-in message instead of a value.
 */
export function useLessonSecrets(lessonId: string, signedIn: boolean) {
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<{ text: string; path: string } | null>(null);
  const inflight = useRef(new Set<string>());

  const get = useCallback(<T,>(path: string) => values[path] as T | undefined, [values]);

  const reveal = useCallback(
    async (...paths: string[]) => {
      if (!signedIn) {
        setNotice({ text: "Sign in to reveal hints, solutions and answers.", path: paths[0] });
        return false;
      }
      const missing = paths.filter((path) => !(path in values) && !inflight.current.has(path));
      if (!missing.length) return true;
      missing.forEach((path) => inflight.current.add(path));
      setLoading((prev) => ({ ...prev, ...Object.fromEntries(missing.map((path) => [path, true])) }));
      setNotice(null);
      const result = await revealLessonSecret(lessonId, missing);
      missing.forEach((path) => inflight.current.delete(path));
      setLoading((prev) => ({ ...prev, ...Object.fromEntries(missing.map((path) => [path, false])) }));
      if (!result.ok) {
        setNotice({ text: result.message, path: paths[0] });
        return false;
      }
      setValues((prev) => ({ ...prev, ...result.data.values }));
      return true;
    },
    [lessonId, signedIn, values],
  );

  /** The last failure, only for the section whose paths start with `prefix`. */
  const noticeFor = (prefix: string) => (notice?.path.startsWith(prefix) ? notice.text : null);

  return { get, reveal, loading, noticeFor };
}
