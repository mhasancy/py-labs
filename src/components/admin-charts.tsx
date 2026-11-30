"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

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

const axis = { fill: "var(--muted-foreground)", fontSize: 11 };
const grid = "var(--border)";
const tooltipStyle = {
  background: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  color: "var(--foreground)",
};
const panelClass = "flex h-full min-w-0 flex-col";
const chartBox = "mt-4 h-40";
const emptyBox =
  "scope mt-4 flex h-40 items-center text-base text-muted-foreground";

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
    <div className="grid grid-cols-1 items-stretch gap-x-10 gap-y-12 md:grid-cols-2 xl:grid-cols-3">
      <SignupsCard signups={signups} />
      <StorageQuotaCard storage={storage} />
      <LearningActivityCard activity={activity} />
    </div>
  );
}

function SignupsCard({ signups }: { signups: SignupPoint[] }) {
  const total = signups.reduce((sum, point) => sum + point.n, 0);
  return (
    <section className={panelClass}>
      <h2 className="text-xl font-bold tracking-tight">New signups</h2>
      <p className="mt-1 text-base text-muted-foreground">
        Daily accounts created over the last 30 days.
      </p>
      {signups.length ? (
        <div className={chartBox} data-testid="chart-signups">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={signups}
              margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
            >
              <CartesianGrid
                stroke={grid}
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis dataKey="day" hide />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tick={axis}
                tickLine={false}
              />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar
                dataKey="n"
                fill="var(--primary)"
                name="Signups"
                maxBarSize={40}
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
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
      ? "var(--danger)"
      : "var(--primary)";
  return (
    <section className={panelClass}>
      <h2 className="text-xl font-bold tracking-tight">Stored files and storage quota</h2>
      <p className="mt-1 text-base text-muted-foreground">
        Lifetime storage and monthly Class A write limits.
      </p>
      <div
        className="mt-3 grid grid-cols-2 gap-3"
        data-testid="chart-storage-quota"
      >
        <QuotaGauge
          label="Storage"
          percent={storageUsed}
          color={storageTone}
          detail={`${storage.activeLabel} / ${storage.maxLabel}`}
        />
        <QuotaGauge
          label="Class A writes"
          percent={classAUsed}
          color="var(--warning)"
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

function QuotaGauge({
  label,
  percent,
  color,
  detail,
}: {
  label: string;
  percent: number;
  color: string;
  detail: string;
}) {
  const data = [
    { name: "Used", value: percent > 0 ? Math.max(percent, 0.1) : 0 },
    { name: "Remaining", value: Math.max(0, 100 - percent) },
  ];
  return (
    <div className="flex min-w-0 flex-col items-center text-center">
      <div className="relative h-28 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              innerRadius="66%"
              outerRadius="100%"
              startAngle={90}
              endAngle={-270}
              stroke="none"
              isAnimationActive={false}
            >
              <Cell fill={color} />
              <Cell fill="var(--border)" />
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-lg font-bold text-foreground tabular-nums">
          {percent.toFixed(percent < 10 ? 1 : 0)}%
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

function LearningActivityCard({ activity }: { activity: ActivityPoint[] }) {
  const total = activity.reduce(
    (sum, point) => sum + point.lessons + point.quizzes + point.exercises,
    0,
  );
  return (
    <section className={panelClass}>
      <h2 className="text-xl font-bold tracking-tight">Learning activity</h2>
      <p className="mt-1 text-base text-muted-foreground">
        Lesson views, quizzes, and exercise attempts over 14 days.
      </p>
      {activity.length ? (
        <div className={chartBox} data-testid="chart-learning-activity">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={activity}
              margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
            >
              <CartesianGrid
                stroke={grid}
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis dataKey="day" hide />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tick={axis}
                tickLine={false}
              />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ color: "var(--muted-foreground)", fontSize: 12 }} />
              <Bar
                dataKey="lessons"
                fill="var(--primary)"
                name="Lessons"
                stackId="activity"
                maxBarSize={40}
              />
              <Bar
                dataKey="quizzes"
                fill="var(--success)"
                name="Quizzes"
                stackId="activity"
                maxBarSize={40}
              />
              <Bar
                dataKey="exercises"
                fill="var(--warning)"
                name="Exercises"
                stackId="activity"
                maxBarSize={40}
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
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
