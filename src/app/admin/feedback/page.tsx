import type { Metadata } from "next";
import Link from "@/components/link";
import { redirect } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { EmptyState } from "@/components/ui";
import { PageHero } from "@/components/run-it";
import { adminDenied } from "@/components/admin/admin-denied";
import { Crumbs } from "@/components/crumbs";
import { AdminFeedbackDelete } from "@/components/admin/admin-feedback-delete";
import { AdminFeedbackSolutionModal } from "@/components/admin/admin-feedback-solution-modal";
import { AdminFeedbackImage } from "@/components/admin/admin-feedback-image";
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
    return adminDenied();
  }

  const feedbackItems = await adminFeedbackList();

  return (
    <div className="page-stack">
      <PageHero
        crumbs={
          <Crumbs
            items={[
              { label: "Admin console", href: "/admin", testId: "link-admin" },
              { label: "Learner feedback" },
            ]}
          />
        }
        id="admin-feedback-title"
        title="Learner feedback"
        lede="Feedback is retained for 30 days. Screenshots may contain personal information; use them only to investigate the reported issue."
      />

      {feedbackItems.length ? (
        <ul className="border-b border-border-subtle">
          {feedbackItems.map((item) => {
            const { messageText, screenshotUrl, telemetry } = parseFeedbackMessage(item.message);
            const device = telemetry ? [telemetry.device, telemetry.os, telemetry.browser].filter(Boolean).join(", ") : "";
            return (
              <li key={item.id} className="grid gap-x-column gap-y-4 border-t border-border-subtle py-block lg:grid-cols-[15rem_minmax(0,1fr)]">
                <div className="flex min-w-0 flex-col items-start gap-1 text-sm text-muted-foreground">
                  {item.userId ? (
                    <>
                      <Link
                        href={`/admin/users/${item.userId}`}
                        className="block text-base font-semibold text-link"
                      >
                        {item.userName}
                      </Link>
                      <UserHandle username={item.userUsername} email={item.userEmail} size="xs" />
                    </>
                  ) : (
                    <p className="text-base font-semibold text-foreground">Anonymous visitor</p>
                  )}
                  <time className="block tabular-nums">{dateLabel(item.createdAt)}</time>
                  {telemetry ? (
                    <dl className="space-y-1 pt-2">
                      {device ? (
                        <div>
                          <dt className="sr-only">Device</dt>
                          <dd>
                            {device}
                            {telemetry.viewport ? ` (${telemetry.viewport})` : ""}
                          </dd>
                        </div>
                      ) : null}
                      {telemetry.url ? (
                        <div>
                          <dt className="sr-only">Page</dt>
                          <dd className="truncate" title={telemetry.url}>
                            <a
                              href={telemetry.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex max-w-full items-center gap-1 text-link"
                            >
                              <span className="truncate">{telemetry.url}</span>
                              <ExternalLink aria-hidden="true" className="link-out size-3.5 shrink-0" />
                              <span className="sr-only"> (opens in a new tab)</span>
                            </a>
                          </dd>
                        </div>
                      ) : null}
                      {telemetry.ip ? (
                        <div>
                          <dt className="sr-only">IP address</dt>
                          <dd className="tabular-nums">{telemetry.ip}</dd>
                        </div>
                      ) : null}
                    </dl>
                  ) : null}
                </div>
                <div className="min-w-0 space-y-4">
                  <p className="max-w-3xl text-base break-words whitespace-pre-wrap">{messageText}</p>
                  {screenshotUrl ? <AdminFeedbackImage src={screenshotUrl} /> : null}
                  <div className="flex flex-wrap items-center gap-2">
                    {item.userId ? (
                      <AdminFeedbackSolutionModal
                        feedbackId={item.id}
                        userId={item.userId}
                        userName={item.userName}
                        userUsername={item.userUsername}
                        feedbackMessage={messageText}
                      />
                    ) : null}
                    <AdminFeedbackDelete id={item.id} />
                    {item.replySentAt ? (
                      <p className="text-sm text-muted-foreground" data-testid={`feedback-reply-status-${item.id}`}>
                        {item.replySeenAt ? `Reply seen ${dateLabel(item.replySeenAt)}` : `Reply sent ${dateLabel(item.replySentAt)}, not seen yet`}
                      </p>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState
          title="No feedback yet"
          body="When learners send feedback via the feedback button, their messages will show up here."
        />
      )}
    </div>
  );
}
