"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card } from "@/components/ui";

type SignupPoint = { day: string; n: number };
type ActivityPoint = {
  day: string;
  lessons: number;
  quizzes: number;
  exercises: number;
};

export function AdminCharts({
  signups,
  activity,
  compact = false,
}: {
  signups: SignupPoint[];
  activity: ActivityPoint[];
  compact?: boolean;
}) {
  const axis = { fill: "var(--muted-fg)", fontSize: 11 };
  const grid = "var(--border)";
  return (
    <div className={compact ? "flex flex-col gap-5" : "grid gap-6 xl:grid-cols-2"}>
      <Card className={compact ? "p-4 sm:p-5" : "p-5 sm:p-6"}>
        <h2 className={compact ? "text-base font-semibold" : "text-xl font-semibold"}>New signups</h2>
        <p className="mt-0.5 text-xs text-muted-fg">
          Daily accounts created over the last 30 days.
        </p>
        {signups.length ? (
          <div className={compact ? "mt-3 h-44" : "mt-4 h-64"} data-testid="chart-signups">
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
                <Tooltip
                  contentStyle={{
                    background: "var(--card)",
                    border: "1px solid var(--border)",
                    borderRadius: 8,
                    color: "var(--fg)",
                  }}
                />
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
          <p className="mt-4 rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-fg">
            No new signups in the last 30 days.
          </p>
        )}
      </Card>
      <Card className={compact ? "p-4 sm:p-5" : "p-5 sm:p-6"}>
        <h2 className={compact ? "text-base font-semibold" : "text-xl font-semibold"}>Learning activity</h2>
        <p className="mt-0.5 text-xs text-muted-fg">
          Lesson views, quizzes, and exercise attempts over 14 days.
        </p>
        {activity.length ? (
          <div className={compact ? "mt-3 h-44" : "mt-4 h-64"} data-testid="chart-learning-activity">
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
                <Tooltip
                  contentStyle={{
                    background: "var(--card)",
                    border: "1px solid var(--border)",
                    borderRadius: 8,
                    color: "var(--fg)",
                  }}
                />
                <Legend
                  wrapperStyle={{ color: "var(--muted-fg)", fontSize: 12 }}
                />
                <Bar
                  dataKey="lessons"
                  fill="var(--primary)"
                  name="Lessons"
                  stackId="activity"
                  maxBarSize={40}
                />
                <Bar
                  dataKey="quizzes"
                  fill="var(--good)"
                  name="Quizzes"
                  stackId="activity"
                  maxBarSize={40}
                />
                <Bar
                  dataKey="exercises"
                  fill="var(--warn)"
                  name="Exercises"
                  stackId="activity"
                  maxBarSize={40}
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="mt-4 rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-fg">
            No learning activity in the last 14 days.
          </p>
        )}
      </Card>
    </div>
  );
}
