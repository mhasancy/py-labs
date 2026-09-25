"use client";

import { useState, useTransition } from "react";
import { Laptop, Smartphone, Shield, LogOut, CheckCircle2, AlertCircle, RefreshCw } from "lucide-react";
import { Button, Badge, Card } from "@/components/ui";
import { signOutAllDevices, signOutOtherDevices } from "@/app/actions/auth";
import type { UserSessionInfo } from "@/db/queries/sessions";
import { ClientDate } from "@/components/client-date";

function formatTimeAgo(stamp: number): string {
  const diffMs = Date.now() - stamp;
  const diffMins = Math.floor(diffMs / 60_000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

export function ActiveSessionsCard({
  sessions,
  className = "",
}: {
  sessions: UserSessionInfo[];
  className?: string;
}) {
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const otherSessions = sessions.filter((s) => !s.isCurrent);

  const handleSignOutOthers = () => {
    setMessage(null);
    startTransition(async () => {
      const res = await signOutOtherDevices();
      if (res.ok) {
        setMessage({
          type: "success",
          text: res.message ?? "All other sessions have been logged out.",
        });
      } else {
        setMessage({
          type: "error",
          text: res.message ?? "Failed to log out other sessions.",
        });
      }
    });
  };

  return (
    <Card id="sessions" className={`border-border/80 p-5 sm:p-6 space-y-4 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg bg-primary/10 p-2 text-primary">
            <Shield size={18} />
          </div>
          <div>
            <h3 className="text-base font-semibold text-fg">Active Logins & Sessions</h3>
            <p className="text-xs text-muted-fg">
              Manage devices signed into your PyLabs account. Logging out other devices resolves multi-device timer pauses.
            </p>
          </div>
        </div>
        <Badge tone={sessions.length > 1 ? "warn" : "good"} className="text-xs">
          {sessions.length} active {sessions.length === 1 ? "device" : "devices"}
        </Badge>
      </div>

      {message && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-lg p-3 text-xs ${
            message.type === "success"
              ? "border border-good/30 bg-good/10 text-good font-medium"
              : "border border-bad/30 bg-bad/10 text-bad font-medium"
          }`}
        >
          {message.type === "success" ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
          <span>{message.text}</span>
        </div>
      )}

      {/* Sessions list */}
      <div className="space-y-2.5">
        {sessions.map((session, idx) => (
          <div
            key={session.id || idx}
            className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 text-xs transition-colors ${
              session.isCurrent
                ? "border-primary/40 bg-primary/5 dark:bg-primary/10"
                : "border-border bg-bg-subtle/40"
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`rounded-lg p-2 ${
                  session.isCurrent ? "bg-primary/15 text-primary" : "bg-muted text-muted-fg"
                }`}
              >
                {session.isCurrent ? <Laptop size={16} /> : <Smartphone size={16} />}
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-fg">
                    {session.isCurrent ? "This Device (Current Session)" : `Active Session #${idx + 1}`}
                  </span>
                  {session.isCurrent && (
                    <Badge tone="good" className="text-[10px] py-0 px-1.5">
                      Current
                    </Badge>
                  )}
                </div>
                <p className="text-[11px] text-muted-fg">
                  Signed in <ClientDate stamp={session.createdAt} /> · Active{" "}
                  <time dateTime={new Date(session.lastSeenAt).toISOString()} suppressHydrationWarning>{formatTimeAgo(session.lastSeenAt)}</time>
                </p>
              </div>
            </div>

            <div className="text-right text-[11px] text-muted-fg font-mono">
              Session ID: {session.id}…
            </div>
          </div>
        ))}
      </div>

      {/* Two action options */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-border/60">
        <div className="text-xs text-muted-fg">
          {otherSessions.length > 0 ? (
            <span className="text-warn font-medium">
              ⚠️ {otherSessions.length} other {otherSessions.length === 1 ? "device is" : "devices are"} active. Timer is paused until other devices are logged out.
            </span>
          ) : (
            <span className="text-good font-medium">
              ✓ Only this device is active. Your learning timers can earn XP without restriction.
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Option 1: Log out of all sessions except this one */}
          <Button
            type="button"
            variant={otherSessions.length > 0 ? "primary" : "outline"}
            size="sm"
            onClick={handleSignOutOthers}
            disabled={isPending || otherSessions.length === 0}
            className="text-xs gap-1.5"
            data-testid="button-signout-others"
          >
            {isPending ? <RefreshCw size={13} className="animate-spin" /> : <LogOut size={13} />}
            <span>Log out other sessions</span>
          </Button>

          {/* Option 2: Log out of all sessions */}
          <form action={signOutAllDevices}>
            <Button
              type="submit"
              variant="danger-outline"
              size="sm"
              className="text-xs gap-1.5"
              data-testid="button-signout-all"
            >
              <LogOut size={13} />
              <span>Log out of all sessions</span>
            </Button>
          </form>
        </div>
      </div>
    </Card>
  );
}
