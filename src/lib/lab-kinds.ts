import type { LabTaskKind } from "@/content";

/** Learner-facing name and one-line instruction for each Lab task kind. */
export const LAB_KIND_INFO: Record<LabTaskKind, { label: string; hint: string }> = {
  write: { label: "Write it", hint: "Solve it from the prompt." },
  complete: { label: "Complete it", hint: "Fill the gaps in the starter code." },
  fix: { label: "Fix it", hint: "Repair the buggy code." },
  predict: { label: "Predict, then run", hint: "Type the output first, then run to compare." },
  trace: { label: "Trace it", hint: "Fill the variable table, then check it." },
  refactor: { label: "Refactor it", hint: "Rewrite working code to the stated rule." },
  challenge: { label: "Mini challenge", hint: "Combine this lesson with earlier ones." },
};

export const isLabTaskKind = (value: string | undefined): value is LabTaskKind =>
  value !== undefined && Object.hasOwn(LAB_KIND_INFO, value);
