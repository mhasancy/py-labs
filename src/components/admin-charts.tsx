/**
 * Admin overview charts, drawn as plain server-rendered SVG. No chart library
 * and no client JavaScript: each bar carries a native <title> for hover detail
 * and each chart has a text summary for assistive technology.
 */

type SignupPoint = { day: string; n: number };
type ActivityPoint = {
  day: string;
  lessons: number;
  quizzes: number;
  exercises: number;
};
export type StorageQuotaPoint = {
  activeLabel: string;
  maxLabel: string;
  count: number;
  percentUsed: number;
  classAPercent: number;
  classAOperationsCount: number;
  classAMaxOps: number;
  isExceeded: boolean;
  isEmergencyPaused: boolean;
  backend: string;
};

const panelClass = "flex h-full min-w-0 flex-col";
const chartBox = "mt-4 flex h-40 gap-2";
const emptyBox =
  "mt-4 flex h-40 items-center text-base text-muted-foreground";

/** Slot width per bar in SVG units; the bar fills 70% of it. */
const SLOT = 10;
const BAR = 7;
const HEIGHT = 100;

export function AdminCharts({
  signups,
  activity,
  storage,
}: {
  signups: SignupPoint[];
  activity: ActivityPoint[];
  storage: StorageQuotaPoint;
}) {
  return (
    <div className="grid grid-cols-1 items-stretch gap-x-column gap-y-section md:grid-cols-2 xl:grid-cols-3">
      <SignupsCard signups={signups} />
      <StorageQuotaCard storage={storage} />
      <LearningActivityCard activity={activity} />
    </div>
  );
}

/** A round axis maximum (1, 2, 5 times a power of ten) at or above the peak. */
function niceMax(peak: number): number {
  if (peak <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(peak));
  for (const step of [1, 2, 5, 10]) {
    if (step * power >= peak) return step * power;
  }
  return 10 * power;
}

/** Y-axis tick labels and the dashed grid behind the bars. */
function Axis({ max }: { max: number }) {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col justify-between text-sm text-muted-foreground tabular-nums"
    >
      <span>{max.toLocaleString()}</span>
      <span>{(max / 2).toLocaleString()}</span>
      <span>0</span>
    </div>
  );
}

function Grid({ width }: { width: number }) {
  return (
    <g className="stroke-border" strokeDasharray="3 3" vectorEffect="non-scaling-stroke">
      {[0, HEIGHT / 2, HEIGHT].map((y) => (
        <line key={y} x1={0} x2={width} y1={y} y2={y} vectorEffect="non-scaling-stroke" />
      ))}
    </g>
  );
}

function SignupsCard({ signups }: { signups: SignupPoint[] }) {
  const total = signups.reduce((sum, point) => sum + point.n, 0);
  const max = niceMax(Math.max(0, ...signups.map((point) => point.n)));
  const width = Math.max(signups.length, 1) * SLOT;
  return (
    <section className={panelClass}>
      <h2 className="text-subtitle">New signups</h2>
      <p className="text-base text-muted-foreground">
        Daily accounts created over the last 30 days.
      </p>
      {signups.length ? (
        <div className={chartBox} data-testid="chart-signups">
          <Axis max={max} />
          <svg
            role="img"
            aria-label={`Daily signups for ${signups.length} days, ${total.toLocaleString()} in total.`}
            className="h-full min-w-0 flex-1 overflow-visible"
            viewBox={`0 0 ${width} ${HEIGHT}`}
            preserveAspectRatio="none"
          >
            <Grid width={width} />
            {signups.map((point, index) => {
              const h = (point.n / max) * HEIGHT;
              return (
                <rect
                  key={point.day}
                  className="fill-primary"
                  x={index * SLOT + (SLOT - BAR) / 2}
                  y={HEIGHT - h}
                  width={BAR}
                  height={h}
                >
                  <title>{`${point.day}: ${point.n.toLocaleString()} signups`}</title>
                </rect>
              );
            })}
          </svg>
        </div>
      ) : (
        <p className={emptyBox}>No new signups in the last 30 days.</p>
      )}
      <p className="mt-3 text-sm text-muted-foreground">
        <span className="font-semibold text-foreground tabular-nums">
          {total.toLocaleString()}
        </span>{" "}
        signups in the last 30 days.
      </p>
    </section>
  );
}

function StorageQuotaCard({ storage }: { storage: StorageQuotaPoint }) {
  const clamp = (value: number) =>
    Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  const storageUsed = clamp(storage.percentUsed);
  const classAUsed = clamp(storage.classAPercent);
  const storageTone =
    storage.isEmergencyPaused || storage.isExceeded
      ? "stroke-danger"
      : "stroke-primary";
  return (
    <section className={panelClass}>
      <h2 className="text-subtitle">Stored files and storage quota</h2>
      <p className="text-base text-muted-foreground">
        Lifetime storage and monthly Class A write limits.
      </p>
      <div
        className="mt-3 grid grid-cols-2 gap-3"
        data-testid="chart-storage-quota"
      >
        <QuotaGauge
          label="Storage"
          percent={storageUsed}
          tone={storageTone}
          detail={`${storage.activeLabel} / ${storage.maxLabel}`}
        />
        <QuotaGauge
          label="Class A writes"
          percent={classAUsed}
          tone="stroke-warning"
          detail={`${storage.classAOperationsCount.toLocaleString()} / ${storage.classAMaxOps.toLocaleString()}`}
        />
      </div>
      <p className="mt-auto pt-3 text-sm text-muted-foreground">
        <span className="font-semibold text-foreground tabular-nums">
          {storage.count.toLocaleString()}
        </span>{" "}
        files on {storage.backend}
        {(storage.isEmergencyPaused || storage.isExceeded) && (
          <span className="ml-1 font-semibold text-danger-text">(uploads paused)</span>
        )}
      </p>
    </section>
  );
}

/** Circumference 100 makes the dash length equal to the percentage. */
const RING_RADIUS = 100 / (2 * Math.PI);

function QuotaGauge({
  label,
  percent,
  tone,
  detail,
}: {
  label: string;
  percent: number;
  tone: string;
  detail: string;
}) {
  const shown = percent > 0 ? Math.max(percent, 0.1) : 0;
  const text = `${percent.toFixed(percent < 10 ? 1 : 0)}%`;
  return (
    <div className="flex min-w-0 flex-col items-center text-center">
      <div className="relative h-28 w-full">
        <svg
          role="img"
          aria-label={`${label}: ${text} used, ${detail}.`}
          className="h-full w-full"
          viewBox="0 0 40 40"
        >
          <circle
            className="stroke-border"
            cx={20}
            cy={20}
            r={RING_RADIUS}
            fill="none"
            strokeWidth={4.5}
          />
          <circle
            className={tone}
            cx={20}
            cy={20}
            r={RING_RADIUS}
            fill="none"
            strokeWidth={4.5}
            strokeDasharray={`${shown} ${100 - shown}`}
            strokeDashoffset={25}
          />
        </svg>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center text-subtitle text-foreground tabular-nums"
        >
          {text}
        </span>
      </div>
      <span className="mt-2 text-sm font-semibold text-foreground">{label}</span>
      <span
        className="w-full truncate text-sm text-muted-foreground"
        title={detail}
      >
        {detail}
      </span>
    </div>
  );
}

const SERIES = [
  { key: "lessons", name: "Lessons", fill: "fill-primary", swatch: "bg-primary" },
  { key: "quizzes", name: "Quizzes", fill: "fill-success", swatch: "bg-success" },
  { key: "exercises", name: "Exercises", fill: "fill-warning", swatch: "bg-warning" },
] as const;

function LearningActivityCard({ activity }: { activity: ActivityPoint[] }) {
  const dayTotal = (point: ActivityPoint) =>
    point.lessons + point.quizzes + point.exercises;
  const total = activity.reduce((sum, point) => sum + dayTotal(point), 0);
  const max = niceMax(Math.max(0, ...activity.map(dayTotal)));
  const width = Math.max(activity.length, 1) * SLOT;
  return (
    <section className={panelClass}>
      <h2 className="text-subtitle">Learning activity</h2>
      <p className="text-base text-muted-foreground">
        Lesson views, quizzes, and exercise attempts over 14 days.
      </p>
      {activity.length ? (
        <>
          <div className={chartBox} data-testid="chart-learning-activity">
            <Axis max={max} />
            <svg
              role="img"
              aria-label={`Learning activity for ${activity.length} days, ${total.toLocaleString()} events in total.`}
              className="h-full min-w-0 flex-1 overflow-visible"
              viewBox={`0 0 ${width} ${HEIGHT}`}
              preserveAspectRatio="none"
            >
              <Grid width={width} />
              {activity.map((point, index) => {
                let top = HEIGHT;
                return (
                  <g key={point.day}>
                    <title>
                      {`${point.day}: ${point.lessons} lessons, ${point.quizzes} quizzes, ${point.exercises} exercises`}
                    </title>
                    {SERIES.map((series) => {
                      const h = (point[series.key] / max) * HEIGHT;
                      top -= h;
                      return (
                        <rect
                          key={series.key}
                          className={series.fill}
                          x={index * SLOT + (SLOT - BAR) / 2}
                          y={top}
                          width={BAR}
                          height={h}
                        />
                      );
                    })}
                  </g>
                );
              })}
            </svg>
          </div>
          <ul className="mt-2 flex flex-wrap justify-center gap-3 text-sm text-muted-foreground">
            {SERIES.map((series) => (
              <li key={series.key} className="flex items-center gap-1.5">
                <span aria-hidden="true" className={`size-2 rounded-sm ${series.swatch}`} />
                {series.name}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className={emptyBox}>No learning activity in the last 14 days.</p>
      )}
      <p className="mt-3 text-sm text-muted-foreground">
        <span className="font-semibold text-foreground tabular-nums">
          {total.toLocaleString()}
        </span>{" "}
        tracked events over 14 days.
      </p>
    </section>
  );
}
