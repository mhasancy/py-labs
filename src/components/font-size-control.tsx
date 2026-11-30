"use client";

import { OnIntent } from "@/components/on-intent";
import { TextSizeTrigger } from "@/components/dock-triggers";
import type { FontSizeControlProps } from "@/components/font-size-panel";

const load = () => import("./font-size-panel").then((module) => module.FontSizePanel);

/** The dock's text size button. The panel behind it loads when it is reached for. */
export function FontSizeControl(props: FontSizeControlProps) {
  return (
    <OnIntent load={load} props={props}>
      <div className={props.className}>
        <TextSizeTrigger />
      </div>
    </OnIntent>
  );
}
