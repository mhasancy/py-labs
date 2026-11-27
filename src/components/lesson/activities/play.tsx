"use client";

/**
 * Small hands-on blocks: step-through example playground, guess cards, language
 * comparison tabs and myth flip cards. Unscored and unsaved; guess-card
 * answers are public practice, checked at build time never to repeat a
 * scored quiz question.
 */
import { useState } from "react";
import { CheckCircle2, Lightbulb, RefreshCw, Target, XCircle } from "lucide-react";
import { CodeCard } from "@/components/code";
import { PythonCode } from "@/components/python-code";
import { inlineCode } from "../text";
import { ActivityIcon } from "./icons";
import { Deck, Stepper } from "../deck";
import { useMarkWhen } from "./progress";
import type { CompareActivity, GuessActivity, MythActivity, PlaygroundActivity } from "@/content";

export function PlaygroundPresets({ activity }: { activity: PlaygroundActivity }) {
  const [active, setActive] = useState(0);
  const preset = activity.presets[active];
  return (
    <div className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
      {activity.tip ? (
        <p className="flex items-start gap-2 rounded-xl border border-highlight-border bg-highlight-subtle p-3 text-sm leading-relaxed text-foreground">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-highlight-text" aria-hidden="true" />
          <span>{inlineCode(activity.tip)}</span>
        </p>
      ) : null}
      <Stepper
        index={active}
        count={activity.presets.length}
        noun="Example"
        pill
        title={
          <span className="inline-flex items-center gap-1.5 align-middle">
            <ActivityIcon name={preset.icon} className="h-3.5 w-3.5" />
            {preset.label}
          </span>
        }
        onChange={setActive}
      />
      <p className="text-sm leading-relaxed text-muted-foreground">{inlineCode(preset.about)}</p>
      <p className="flex items-start gap-2 rounded-xl border border-primary-border bg-primary-subtle p-3 text-sm leading-relaxed text-foreground">
        <Target className="mt-0.5 h-4 w-4 shrink-0 text-primary-text" aria-hidden="true" />
        <span>
          <strong className="text-primary-text">Your turn: </strong>
          {inlineCode(preset.task)}
        </span>
      </p>
      {/* Keyed so switching examples gives a fresh editor with that example's code. */}
      {/* No caption: the stepper already names the example, so the editor header keeps its default "Python". */}
      <CodeCard key={preset.label} code={preset.code} flush />
      {preset.tip ? (
        <p className="flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-highlight-text" aria-hidden="true" />
          <span>{inlineCode(preset.tip)}</span>
        </p>
      ) : null}
    </div>
  );
}

export function GuessCards({ activity }: { activity: GuessActivity }) {
  const [picked, setPicked] = useState<Record<number, number>>({});
  const answered = Object.keys(picked).length;
  const right = activity.questions.filter((question, index) => picked[index] === question.answer).length;
  useMarkWhen(activity.id, answered === activity.questions.length);
  return (
      <Deck
        label={activity.title}
        noun="Question"
        items={activity.questions.map((question, index) => {
          const choice = picked[index];
          const done = choice !== undefined;
          const correct = choice === question.answer;
          return (
            <div key={index} className="flex h-full flex-col gap-3">
              <p className="text-base font-semibold text-foreground">
                <span className="mr-1.5 text-muted-foreground">{index + 1}.</span>
                {inlineCode(question.q)}
              </p>
              {question.code ? <PythonCode code={question.code} className="bg-muted" /> : null}
              <div className="flex flex-wrap gap-2" role="group" aria-label={`Answers for question ${index + 1}`}>
                {question.options.map((option, at) => {
                  const state = !done ? "idle" : at === question.answer ? "right" : at === choice ? "wrong" : "idle";
                  return (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={choice === at}
                      onClick={() => setPicked((previous) => ({ ...previous, [index]: at }))}
                      className={`press min-h-11 rounded-xl border px-4 text-sm font-semibold transition-colors duration-(--motion-quick) ease-crisp focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-border sm:min-h-9 ${
                        state === "right"
                          ? "border-success-border bg-success-subtle text-success-text"
                          : state === "wrong"
                            ? "border-danger-border bg-danger-subtle text-danger-text"
                            : "border-border bg-card text-foreground hover:border-primary-border hover:bg-muted"
                      }`}
                    >
                      {inlineCode(option)}
                    </button>
                  );
                })}
              </div>
              <div role="status" aria-live="polite">
                {done ? (
                  <p className="pop-in flex items-start gap-2 border-t border-border-subtle pt-3 text-sm leading-relaxed text-foreground">
                    {correct ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success-text" aria-hidden="true" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger-text" aria-hidden="true" />
                    )}
                    <span>
                      <strong className={correct ? "text-success-text" : "text-danger-text"}>
                        {correct ? "Yes! " : `Not quite, it is ${question.options[question.answer]}. `}
                      </strong>
                      {inlineCode(question.explain)}
                    </span>
                  </p>
                ) : null}
              </div>
            </div>
          );
        })}
        footer={
          <p className="border-t border-border-subtle pt-4 text-sm font-semibold text-foreground" aria-live="polite" data-testid="text-guess-score">
            {answered < activity.questions.length
              ? `${answered} of ${activity.questions.length} answered`
              : `You got ${right} of ${activity.questions.length}. ${right === activity.questions.length ? "Perfect instincts!" : "Wrong guesses are where the learning happens. Change any answer to try again."}`}
          </p>
        }
      />
  );
}

export function CompareTabs({ activity }: { activity: CompareActivity }) {
  const [active, setActive] = useState(0);
  const tab = activity.tabs[active];
  return (
    <div className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
      <Stepper index={active} count={activity.tabs.length} noun="Language" title={`Python vs ${tab.name}`} onChange={setActive} />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2 rounded-2xl border border-primary-border bg-primary-subtle p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-sm font-bold text-primary-text">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Python
            </span>
            <span className="rounded-full border border-primary-border bg-card px-2 py-0.5 font-mono text-xs text-primary-text">
              {activity.python.split("\n").length} {activity.python.split("\n").length === 1 ? "line" : "lines"}
            </span>
          </div>
          <PythonCode code={activity.python} className="bg-card" />
          <p className="text-sm text-foreground">{inlineCode(activity.pythonNote)}</p>
        </div>
        <div key={tab.name} className="slide-up space-y-2 rounded-2xl border border-border bg-muted p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-foreground">{tab.name}</span>
            <span className="rounded-full border border-border bg-card px-2 py-0.5 font-mono text-xs text-muted-foreground">{tab.badge}</span>
          </div>
          <pre role="region" tabIndex={0} aria-label={`${tab.name} code`} className="overflow-x-auto rounded-lg border border-border bg-card p-3 font-mono text-code leading-relaxed text-syn-fg">
            {tab.code}
          </pre>
          <p className="text-sm text-foreground">{inlineCode(tab.note)}</p>
        </div>
      </div>
    </div>
  );
}

export function MythCards({ activity }: { activity: MythActivity }) {
  const [flipped, setFlipped] = useState<Set<number>>(() => new Set());
  useMarkWhen(activity.id, flipped.size === activity.myths.length);
  return (
    <Deck
      label={activity.title}
      noun="Misconception"
      items={activity.myths.map((entry, index) => {
        const open = flipped.has(index);
        return (
          <div key={entry.myth} className="h-full">
            <button
              type="button"
              aria-pressed={open}
              onClick={() =>
                setFlipped((previous) => {
                  const next = new Set(previous);
                  if (next.has(index)) next.delete(index);
                  else next.add(index);
                  return next;
                })
              }
              className={`press flex h-full min-h-32 w-full flex-col items-start gap-2 rounded-xl border p-5 text-left transition-colors duration-(--motion-quick) ease-crisp focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-border ${
                open ? "border-success-border bg-success-subtle" : "border-danger-border bg-danger-subtle hover:border-primary-border"
              }`}
            >
              <span className={`flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider ${open ? "text-success-text" : "text-danger-text"}`}>
                {open ? "What really happens" : "Misconception"}
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
              </span>
              <span key={open ? "truth" : "myth"} className={`pop-in text-base leading-relaxed text-foreground ${open ? "" : "font-semibold"}`}>
                {inlineCode(open ? entry.truth : entry.myth)}
              </span>
              {!open ? <span className="mt-auto text-sm font-semibold text-danger-text">Tap to see why</span> : null}
            </button>
          </div>
        );
      })}
    />
  );
}
