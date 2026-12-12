"use client";

/**
 * "Step through" under a lesson's worked example (WI-20). The example opts in
 * with `stepThrough: true` in its lesson file. The step view and the tracer
 * load only when the reader presses the button, so a lesson page carries one
 * button and nothing else until then.
 */
import { useState } from "react";
import { Footprints } from "lucide-react";
import { Button } from "@/components/ui";

type View = typeof import("./step-through").StepThrough;

export function StepThroughLauncher({ code }: { code: string }) {
  const [View, setView] = useState<View | null>(null);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);

  const start = () => {
    setFailed(false);
    if (View) {
      setOpen(true);
      return;
    }
    import("./step-through").then(
      (module) => {
        setView(() => module.StepThrough);
        setOpen(true);
      },
      () => setFailed(true),
    );
  };

  if (open && View) return <View source={code} onClose={() => setOpen(false)} />;
  return (
    <div className="space-y-1">
      <Button type="button" variant="outline" size="sm" onClick={start} data-testid="button-lesson-step-through">
        <Footprints className="h-4 w-4" aria-hidden="true" /> Step through
      </Button>
      {failed ? (
        <p role="status" className="text-sm text-danger-text">
          Step through could not load. Check your connection and try again.
        </p>
      ) : null}
    </div>
  );
}
