import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, MessageSquare, ShieldAlert } from "lucide-react";
import { Badge, ButtonLink, Card, PageHeader } from "@/components/ui";
import { Crumbs } from "@/components/crumbs";
import { AdminFeedbackDelete } from "@/components/admin-feedback-delete";
import { AdminFeedbackSolutionModal } from "@/components/admin-feedback-solution-modal";
import { AdminFeedbackImage } from "@/components/admin-feedback-image";
import { UserHandle } from "@/components/user-handle";
import { adminFeedbackList } from "@/lib/queries";
import { requireAdmin, signInPath } from "@/lib/session";

export const metadata: Metadata = {
  title: "Learner feedback",
  description: "Review feedback, bug reports, and suggestions submitted by users.",
};

import { formatDateTime } from "@/lib/date";

const dateLabel = (stamp: number) => formatDateTime(stamp);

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
                  {item.userId ? (
                    <AdminFeedbackSolutionModal
                      userId={item.userId}
                      userName={item.userName}
                      userUsername={item.userUsername}
                      feedbackMessage={
                        item.message.includes("<!--SCREENSHOT-->")
                          ? item.message.split(/\r?\n*<!--SCREENSHOT-->\r?\n*/)[0].trim()
                          : item.message
                      }
                    />
                  ) : null}
                  <AdminFeedbackDelete id={item.id} />
                </div>
              </div>
              {(() => {
                let messageText = item.message;
                let screenshotUrl: string | undefined;
                if (item.message.includes("<!--SCREENSHOT-->")) {
                  const parts = item.message.split(/\r?\n*<!--SCREENSHOT-->\r?\n*/);
                  messageText = parts[0]?.trim() ?? "";
                  screenshotUrl = parts[1]?.trim();
                }
                return (
                  <>
                    <p className="text-sm leading-relaxed whitespace-pre-wrap text-fg">
                      {messageText}
                    </p>
                    {screenshotUrl ? (
                      <AdminFeedbackImage src={screenshotUrl} />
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
