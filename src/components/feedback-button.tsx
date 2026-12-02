"use client";

import { OnIntent } from "@/components/on-intent";
import { FeedbackTrigger } from "@/components/dock-triggers";

const load = () => import("./feedback-panel").then((module) => module.FeedbackPanel);

/** The dock's feedback button. The form behind it loads when it is reached for. */
export function FeedbackButton() {
  return (
    <OnIntent load={load} props={{}}>
      <div>
        <FeedbackTrigger />
      </div>
    </OnIntent>
  );
}
