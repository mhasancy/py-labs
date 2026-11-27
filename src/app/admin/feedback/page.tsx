import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, MessageSquare, ShieldAlert, Monitor, Smartphone, Tablet, Compass, Globe, ExternalLink } from "lucide-react";
import { Badge, ButtonLink, Card } from "@/components/ui";
import { PageHero } from "@/components/run-it";
import { Crumbs } from "@/components/crumbs";
import { AdminFeedbackDelete } from "@/components/admin-feedback-delete";
import { AdminFeedbackSolutionModal } from "@/components/admin-feedback-solution-modal";
import { AdminFeedbackImage } from "@/components/admin-feedback-image";
import { UserHandle } from "@/components/user-handle";
import { adminFeedbackList } from "@/db/queries/admin";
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

  if (messageText.includes("<!--SCREENSHOT-->")) {
    const parts = messageText.split(/\r?\n*<!--SCREENSHOT-->\r?\n*/);
    messageText = parts[0] ?? "";
    const rawImage = parts.slice(1).join("\n").trim();
    if (rawImage.startsWith("data:image/") || rawImage.startsWith("http://") || rawImage.startsWith("https://")) {
      screenshotUrl = rawImage;
    }
  }

  if (!screenshotUrl) {
    const directMatch = messageText.match(/(data:image\/[a-zA-Z0-9+.-]+;base64,[A-Za-z0-9+/=\r\n]+)/);
    if (directMatch && directMatch[1]) {
      screenshotUrl = directMatch[1].replace(/\s+/g, "");
      messageText = messageText.replace(directMatch[1], "").trim();
    }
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
          <ShieldAlert size={30} className="mx-auto text-warning-text" />
          <h1 className="mt-4 text-2xl font-semibold">
            You need an admin account
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This console is only available to administrators.
          </p>
        </Card>
      </div>
    );
  }

  const feedbackItems = await adminFeedbackList();

  return (
    <div className="space-y-8">
      <Crumbs
        items={[
          { label: "Admin console", href: "/admin" },
          { label: "Learner feedback" },
        ]}
      />
      <PageHero
        id="admin-feedback-title"
        size="compact"
        eyebrow="Moderation"
        title="Learner feedback"
        lede="Feedback is retained for 30 days. Screenshots may contain personal information; use only to investigate the reported issue."
        actions={
          <ButtonLink href="/admin" variant="outline" className="press rounded-full">
            <ArrowLeft size={16} /> Admin console
          </ButtonLink>
        }
      />

      {feedbackItems.length ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {feedbackItems.map((item) => (
            <Card
              key={item.id}
              className="flex h-full flex-col p-5 transition-colors hover:border-primary-border"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <MessageSquare size={16} className="text-primary-text" />
                  {item.userId ? (
                    <Link
                      href={`/admin/users/${item.userId}`}
                      className="inline-flex flex-wrap items-center gap-1.5 font-medium text-primary-text hover:underline"
                    >
                      <span>{item.userName}</span>
                      <span className="text-muted-foreground font-normal">
                        (<UserHandle username={item.userUsername} email={item.userEmail} size="xs" />)
                      </span>
                    </Link>
                  ) : (
                    <Badge tone="neutral">Anonymous visitor</Badge>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                  <time className="text-xs text-muted-foreground tabular-nums">
                    {dateLabel(item.createdAt)}
                  </time>
                  <AdminFeedbackDelete id={item.id} />
                </div>
              </div>
              {(() => {
                const { messageText, screenshotUrl, telemetry } = parseFeedbackMessage(item.message);
                return (
                  <div className="flex flex-1 flex-col justify-between pt-3">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm leading-relaxed whitespace-pre-wrap break-words text-foreground">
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
                    </div>

                    {telemetry ? (
                      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-border bg-muted px-3.5 py-2.5 text-xs text-muted-foreground">
                        {(telemetry.device || telemetry.os || telemetry.browser) && (
                          <div className="flex items-center gap-1.5">
                            {telemetry.device === "Mobile" ? (
                              <Smartphone size={13} className="text-primary-text shrink-0" />
                            ) : telemetry.device === "Tablet" ? (
                              <Tablet size={13} className="text-primary-text shrink-0" />
                            ) : (
                              <Monitor size={13} className="text-primary-text shrink-0" />
                            )}
                            <span>
                              {[telemetry.device, telemetry.os, telemetry.browser]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                            {telemetry.viewport ? (
                              <span className="font-mono text-2xs text-muted-foreground">
                                ({telemetry.viewport})
                              </span>
                            ) : null}
                          </div>
                        )}
                        {telemetry.url && (
                          <div
                            className="flex items-center gap-1.5 max-w-sm truncate"
                            title={telemetry.url}
                          >
                            <Compass size={13} className="text-primary-text shrink-0" />
                            <a
                              href={telemetry.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="truncate text-primary-text hover:underline font-mono inline-flex items-center gap-1"
                            >
                              <span>{telemetry.url}</span>
                              <ExternalLink size={10} aria-hidden="true" className="shrink-0" />
                            </a>
                          </div>
                        )}
                        {telemetry.ip && (
                          <div
                            className="flex items-center gap-1.5 font-mono text-2xs text-foreground"
                            title={`IP Address: ${telemetry.ip}`}
                          >
                            <Globe size={13} className="text-primary-text shrink-0" />
                            <span>{telemetry.ip}</span>
                          </div>
                        )}
                      </div>
                    ) : null}
                  </div>
                );
              })()}
            </Card>
          ))}
        </div>
      ) : (
        <Card className="p-12 text-center">
          <MessageSquare size={36} className="mx-auto text-muted-foreground" />
          <h2 className="mt-4 text-lg font-semibold">No feedback yet</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            When learners send feedback via the feedback button, their messages will show up here.
          </p>
        </Card>
      )}
    </div>
  );
}
