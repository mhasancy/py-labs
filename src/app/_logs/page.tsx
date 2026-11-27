import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  BellRing,
  Bug,
  Calendar,
  CheckCircle2,
  Layers,
  Rocket,
} from "lucide-react";
import { Badge, Card } from "@/components/ui";
import { PageHero } from "@/components/run-it";
import { CHANGELOG, APP_VERSION } from "@/lib/version";
import { ClientDate } from "@/components/client-date";

export const metadata: Metadata = {
  title: "Version Logs · PyLabs",
  description: "Explore new features, platform improvements, and system updates across PyLabs releases.",
};

export default function LogsPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8 pb-12">
      <div className="flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft size={14} /> Back to course
        </Link>
        <span className="flex items-center gap-1.5 rounded-full border border-primary-border bg-primary-subtle px-3 py-1 text-xs font-semibold text-primary-text">
          <Layers size={13} /> Current: {APP_VERSION}
        </span>
      </div>

      <PageHero
        id="logs-title"
        eyebrow="Release History"
        title="Version Logs & Updates"
        lede="Explore what's new, what was improved, and fixed in PyLabs. Major and minor releases automatically broadcast notifications to all learners."
      />

      <div className="space-y-8">
        {CHANGELOG.map((entry, index) => {
          const isLatest = index === 0;
          return (
            <article
              key={entry.version}
              id={entry.version}
              className="relative scroll-mt-24 space-y-4"
            >
              <Card
                className={`overflow-hidden border p-6 transition-all sm:p-7 ${
                  isLatest
                    ? "border-primary-border bg-card shadow-card"
                    : "border-border bg-card"
                }`}
              >
                {/* Header row */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-2xl font-bold tracking-tight text-foreground">
                        {entry.version}
                      </h2>
                      <Badge
                        tone={
                          entry.type === "major"
                            ? "primary"
                            : entry.type === "minor"
                              ? "good"
                              : "neutral"
                        }
                      >
                        {entry.type.toUpperCase()}
                      </Badge>
                      {isLatest ? (
                        <span className="flex items-center gap-1 rounded-full border border-success-border bg-success-subtle px-2.5 py-0.5 text-xs font-medium text-success-text">
                          Latest Release
                        </span>
                      ) : null}
                    </div>
                    <p className="text-base font-semibold text-primary-text">
                      {entry.title}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Calendar size={13} />
                    <ClientDate stamp={entry.date} showTime={false} fallback={entry.releaseDate} />
                  </div>
                </div>

                {/* Summary */}
                <p className="pt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
                  {entry.summary}
                </p>

                {/* Content Sections */}
                <div className="grid gap-5 pt-3 sm:grid-cols-1 md:grid-cols-2">
                  {/* Features */}
                  {entry.features && entry.features.length ? (
                    <div className="space-y-2.5 rounded-xl border border-primary-border bg-primary-subtle p-4">
                      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-primary-text">
                        <Rocket size={15} /> New Features & Capabilities
                      </h3>
                      <ul className="space-y-2 text-xs leading-relaxed text-foreground sm:text-sm">
                        {entry.features.map((feat, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-3xs font-bold text-primary-text">
                              ✓
                            </span>
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {/* Improvements & Fixes */}
                  <div className="space-y-4">
                    {entry.improvements && entry.improvements.length ? (
                      <div className="space-y-2 rounded-xl border border-success-border bg-success-subtle p-4">
                        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-success-text">
                          <CheckCircle2 size={15} /> Improvements
                        </h3>
                        <ul className="space-y-1.5 text-xs text-foreground sm:text-sm">
                          {entry.improvements.map((imp, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="mt-1 text-success-text">•</span>
                              <span>{imp}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    {entry.fixes && entry.fixes.length ? (
                      <div className="space-y-2 rounded-xl border border-warning-border bg-warning-subtle p-4">
                        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-warning-text">
                          <Bug size={15} /> Bug Fixes
                        </h3>
                        <ul className="space-y-1.5 text-xs text-foreground sm:text-sm">
                          {entry.fixes.map((fix, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="mt-1 text-warning-text">•</span>
                              <span>{fix}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                </div>
              </Card>
            </article>
          );
        })}
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 text-center">
        <BellRing size={28} className="mx-auto text-primary-text" />
        <h3 className="mt-3 text-base font-semibold">Stay in the loop</h3>
        <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
          Major feature releases and improvements are sent directly to your notification center.
        </p>
      </div>
    </div>
  );
}
