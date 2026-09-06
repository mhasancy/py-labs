import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, MessageSquare, ShieldAlert, Globe, MapPin, Monitor, Smartphone, Tablet, Compass, Clock } from "lucide-react";
import { Badge, ButtonLink, Card, PageHeader } from "@/components/ui";
import { Crumbs } from "@/components/crumbs";
import { AdminFeedbackDelete } from "@/components/admin-feedback-delete";
import { AdminFeedbackSolutionModal } from "@/components/admin-feedback-solution-modal";
import { AdminFeedbackImage } from "@/components/admin-feedback-image";
import { UserHandle } from "@/components/user-handle";
import { adminFeedbackList } from "@/lib/queries";
import { requireAdmin, signInPath } from "@/lib/session";
import type { FeedbackTelemetry } from "@/app/actions/feedback";

export const metadata: Metadata = {
  title: "Learner feedback",
  description: "Review feedback, bug reports, and suggestions submitted by users.",
};

import { formatDateTime } from "@/lib/date";

const dateLabel = (stamp: number) => formatDateTime(stamp);

type ParsedFeedback = {
  messageText: string;
  screenshotUrl?: string;
  telemetry?: FeedbackTelemetry;
};

function parseFeedbackMessage(raw: string): ParsedFeedback {
  let messageText = raw;
  let screenshotUrl: string | undefined;
  let telemetry: FeedbackTelemetry | undefined;

  if (messageText.includes("<!--SCREENSHOT-->")) {
    const parts = messageText.split(/\r?\n*<!--SCREENSHOT-->\r?\n*/);
    messageText = parts[0] ?? "";
    screenshotUrl = parts[1]?.trim();
  }

  if (messageText.includes("<!--CLIENT_META-->")) {
    const metaMatch = messageText.match(/<!--CLIENT_META-->\s*([\s\S]*?)\s*<!--\/CLIENT_META-->/);
    if (metaMatch && metaMatch[1]) {
      try {
        telemetry = JSON.parse(metaMatch[1]);
      } catch {
        // Ignore parse error
      }
    }
    messageText = messageText.replace(/<!--CLIENT_META-->[\s\S]*?<!--\/CLIENT_META-->/, "").trim();
  }

  return { messageText: messageText.trim(), screenshotUrl, telemetry };
}

export default async function AdminFeedbackPage() {
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHENTICATED")
      redirect(await signInPath("/admin/feedback"));
    return (
      <div className="mx-auto max-w-xl">
        <Card className="p-6 text-center">
          <ShieldAlert size={30} className="mx-auto text-warn" />
          <h1 className="mt-4 text-2xl font-semibold">
            You need an admin account
          </h1>
          <p className="mt-2 text-sm text-muted-fg">
            This console is only available to administrators.
          </p>
        </Card>
      </div>
    );
  }

  const feedbackItems = await adminFeedbackList();

  return (
    <div className="space-y-6">
      <Crumbs
        items={[
          { label: "Admin console", href: "/admin" },
          { label: "Learner feedback" },
        ]}
      />
      <PageHeader
        eyebrow="Moderation"
        title="Learner feedback"
        lead="Review bug reports, suggestions, and feedback sent by learners."
        actions={
          <ButtonLink href="/admin" variant="outline">
            <ArrowLeft size={16} /> Admin console
          </ButtonLink>
        }
      />

      {feedbackItems.length ? (
        <div className="space-y-4">
          {feedbackItems.map((item) => (
            <Card
              key={item.id}
              className="space-y-3 p-5 transition-colors hover:border-primary/45"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <MessageSquare size={16} className="text-primary" />
                  {item.userId ? (
                    <Link
                      href={`/admin/users/${item.userId}`}
                      className="inline-flex flex-wrap items-center gap-1.5 font-medium text-primary hover:underline"
                    >
                      <span>{item.userName}</span>
                      <span className="text-muted-fg font-normal">
                        (<UserHandle username={item.userUsername} email={item.userEmail} size="xs" />)
                      </span>
                    </Link>
                  ) : (
                    <Badge tone="neutral">Anonymous visitor</Badge>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                  <time className="text-xs text-muted-fg tabular-nums">
                    {dateLabel(item.createdAt)}
                  </time>
                  <AdminFeedbackDelete id={item.id} />
                </div>
              </div>
              {(() => {
                const { messageText, screenshotUrl, telemetry } = parseFeedbackMessage(item.message);
                return (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm leading-relaxed whitespace-pre-wrap text-fg">
                          {messageText}
                        </p>
                      </div>
                      {item.userId ? (
                        <div className="shrink-0">
                          <AdminFeedbackSolutionModal
                            userId={item.userId}
                            userName={item.userName}
                            userUsername={item.userUsername}
                            feedbackMessage={messageText}
                          />
                        </div>
                      ) : null}
                    </div>

                    {screenshotUrl ? (
                      <AdminFeedbackImage src={screenshotUrl} />
                    ) : null}

                    {telemetry ? (
                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-border/80 bg-bg-subtle/50 px-3.5 py-2.5 text-xs text-muted-fg">
                        {telemetry.ip && (
                          <div className="flex items-center gap-1.5 font-mono">
                            <Globe size={13} className="text-primary shrink-0" />
                            <span className="font-semibold text-fg">{telemetry.ip}</span>
                          </div>
                        )}
                        {(telemetry.city || telemetry.region || telemetry.country) && (
                          <div className="flex items-center gap-1.5">
                            <MapPin size={13} className="text-warn shrink-0" />
                            <span className="font-medium text-fg">
                              {[telemetry.city, telemetry.region, telemetry.country]
                                .filter(Boolean)
                                .join(", ")}
                            </span>
                          </div>
                        )}
                        {(telemetry.device || telemetry.os || telemetry.browser) && (
                          <div className="flex items-center gap-1.5">
                            {telemetry.device === "Mobile" ? (
                              <Smartphone size={13} className="text-primary shrink-0" />
                            ) : telemetry.device === "Tablet" ? (
                              <Tablet size={13} className="text-primary shrink-0" />
                            ) : (
                              <Monitor size={13} className="text-primary shrink-0" />
                            )}
                            <span>
                              {[telemetry.device, telemetry.os, telemetry.browser]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                            {telemetry.screen ? (
                              <span className="opacity-70 font-mono text-[11px]">
                                ({telemetry.screen})
                              </span>
                            ) : null}
                          </div>
                        )}
                        {telemetry.url && (
                          <div
                            className="flex items-center gap-1.5 max-w-sm truncate"
                            title={telemetry.url}
                          >
                            <Compass size={13} className="text-primary shrink-0" />
                            <span className="truncate">{telemetry.url}</span>
                          </div>
                        )}
                        {telemetry.timezone && (
                          <div className="flex items-center gap-1.5">
                            <Clock size={13} className="text-muted-fg shrink-0" />
                            <span>{telemetry.timezone}</span>
                          </div>
                        )}
                      </div>
                    ) : null}
                  </>
                );
              })()}
            </Card>
          ))}
        </div>
      ) : (
        <Card className="p-12 text-center">
          <MessageSquare size={36} className="mx-auto text-muted-fg/40" />
          <h2 className="mt-4 text-lg font-semibold">No feedback yet</h2>
          <p className="mt-1 text-sm text-muted-fg">
            When learners send feedback via the feedback button, their messages will show up here.
          </p>
        </Card>
      )}
    </div>
  );
}
