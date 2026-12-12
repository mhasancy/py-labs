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
import { DiagramStepper } from "./diagram";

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
  diagram: "self",
};

function Cards({ activity }: { activity: CardsActivity }) {
  return (
    <div className="space-y-section">
      <ul className={`grid gap-x-column gap-y-block sm:grid-cols-2 ${activity.cards.length % 3 === 0 ? "lg:grid-cols-3" : ""}`}>
        {activity.cards.map((card) => (
          <li key={card.title} className="space-y-1.5 border-t-2 border-primary pt-4">
            {card.tag ? <p className="text-sm font-semibold text-highlight-text">{card.tag}</p> : null}
            <div className="flex items-center gap-3">
              {card.icon ? <ActivityIcon name={card.icon} className="size-5 shrink-0 text-primary-text" /> : null}
              <h3 className="text-item text-foreground">{card.title}</h3>
            </div>
            <p className="text-base text-muted-foreground">{inlineCode(card.body)}</p>
          </li>
        ))}
      </ul>
      {activity.more ? (
        <div className="space-y-4">
          <div className="space-y-1">
            <h3 className="text-subtitle text-foreground">{activity.more.title}</h3>
            {activity.more.intro ? <p className="measure text-base text-muted-foreground">{inlineCode(activity.more.intro)}</p> : null}
          </div>
          <ul className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
            {activity.more.cards.map((card) => (
              <li key={card.title} className="flex items-start gap-4 border-t border-border-subtle py-4">
                {card.icon ? <ActivityIcon name={card.icon} className="mt-0.5 size-5 shrink-0 text-muted-foreground" /> : null}
                <span className="min-w-0 space-y-1">
                  <span className="block text-base font-semibold text-foreground">{card.title}</span>
                  <span className="block text-sm text-muted-foreground">{inlineCode(card.body)}</span>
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

function Activity({ activity, labHref }: { activity: LessonActivity; labHref?: string }) {
  switch (activity.type) {
    case "cards":
      return <Cards activity={activity} />;
    case "anatomy":
      return <CodeAnatomyInspector anatomy={activity} activityId={activity.id} />;
    case "playground":
      return <PlaygroundPresets activity={activity} labHref={labHref} />;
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
    case "diagram":
      return <DiagramStepper activity={activity} />;
  }
}

export function LessonActivities({ activities, labHref }: { activities: LessonActivity[]; labHref?: string }) {
  return (
    <>
      {activities.map((activity) => (
        <LessonSection key={activity.id} id={activity.id} title={activity.title} intro={activity.intro}>
          <ActivityFrame id={activity.id} track={TRACK[activity.type]}>
            <Activity activity={activity} labHref={labHref} />
          </ActivityFrame>
        </LessonSection>
      ))}
    </>
  );
}
