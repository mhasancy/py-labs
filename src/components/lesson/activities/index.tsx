/**
 * Renders a lesson's hands-on activities (`enriched.activities`), each as its
 * own titled section in authored order. Card grids render on the server; the
 * games are client islands.
 */
import type { CardsActivity, LessonActivity } from "@/content";
import { CodeAnatomyInspector, CodeTourStepper } from "../interactive";
import { LessonSection } from "../section";
import { inlineCode } from "../text";
import { ActivityIcon } from "./icons";
import { CompareTabs, GuessCards, MythCards, PlaygroundPresets } from "./play";
import { RobotGame } from "./robot-game";
import { TurtleDraw } from "./turtle-draw";
import { ActivityFrame } from "./progress";

/** How each activity counts as finished: seen, a Run pressed, or its own game state. */
const TRACK: Record<LessonActivity["type"], "view" | "run" | "self"> = {
  cards: "view",
  compare: "view",
  playground: "run",
  anatomy: "self",
  robot: "self",
  tour: "self",
  turtle: "self",
  guess: "self",
  myths: "self",
};

function Cards({ activity }: { activity: CardsActivity }) {
  return (
    <div className="space-y-6">
      <ul className={`grid gap-4 sm:grid-cols-2 ${activity.cards.length % 3 === 0 ? "lg:grid-cols-3" : ""}`}>
        {activity.cards.map((card) => (
          <li key={card.title} className="hover-lift space-y-2 rounded-2xl border border-border bg-card p-5 shadow-card">
            {card.icon ? (
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-primary-border bg-primary-subtle text-primary-text">
                <ActivityIcon name={card.icon} className="h-4.5 w-4.5" />
              </span>
            ) : null}
            {card.tag ? <p className="text-xs font-bold uppercase tracking-wider text-highlight-text">{card.tag}</p> : null}
            <h3 className="text-base font-bold text-foreground">{card.title}</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">{inlineCode(card.body)}</p>
          </li>
        ))}
      </ul>
      {activity.more ? (
        <div className="space-y-4">
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-foreground">{activity.more.title}</h3>
            {activity.more.intro ? <p className="text-sm leading-relaxed text-muted-foreground">{inlineCode(activity.more.intro)}</p> : null}
          </div>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {activity.more.cards.map((card) => (
              <li key={card.title} className="flex items-start gap-3 rounded-xl border border-border bg-card p-4">
                {card.icon ? (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-primary-border bg-primary-subtle text-primary-text">
                    <ActivityIcon name={card.icon} className="h-4.5 w-4.5" />
                  </span>
                ) : null}
                <span className="min-w-0 space-y-1">
                  <span className="block text-sm font-semibold text-foreground">{card.title}</span>
                  <span className="block text-sm leading-relaxed text-muted-foreground">{inlineCode(card.body)}</span>
                  {card.tag ? (
                    <span className="block pt-1 font-mono text-xs font-medium text-primary-text">{inlineCode(card.tag)}</span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function Activity({ activity }: { activity: LessonActivity }) {
  switch (activity.type) {
    case "cards":
      return <Cards activity={activity} />;
    case "anatomy":
      return <CodeAnatomyInspector anatomy={activity} activityId={activity.id} />;
    case "playground":
      return <PlaygroundPresets activity={activity} />;
    case "robot":
      return <RobotGame activity={activity} />;
    case "tour":
      return <CodeTourStepper tour={activity} activityId={activity.id} />;
    case "turtle":
      return <TurtleDraw activity={activity} />;
    case "compare":
      return <CompareTabs activity={activity} />;
    case "guess":
      return <GuessCards activity={activity} />;
    case "myths":
      return <MythCards activity={activity} />;
  }
}

export function LessonActivities({ activities }: { activities: LessonActivity[] }) {
  return (
    <>
      {activities.map((activity) => (
        <LessonSection key={activity.id} id={activity.id} title={activity.title} intro={activity.intro}>
          <ActivityFrame id={activity.id} track={TRACK[activity.type]}>
            <Activity activity={activity} />
          </ActivityFrame>
        </LessonSection>
      ))}
    </>
  );
}
