"use client";

import { useState, useTransition } from "react";
import { Laptop, Monitor, Smartphone, Tablet, Shield, LogOut, CheckCircle2, AlertCircle, RefreshCw } from "lucide-react";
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

/** Icon for a stored device type; sessions from before migration 0035 have none. */
function DeviceIcon({ type }: { type: string | null }) {
  if (type === "Mobile") return <Smartphone size={16} aria-hidden="true" />;
  if (type === "Tablet") return <Tablet size={16} aria-hidden="true" />;
  if (type === "Desktop") return <Monitor size={16} aria-hidden="true" />;
  return <Laptop size={16} aria-hidden="true" />;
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
    <Card id="sessions" className={`border-border p-5 sm:p-6 space-y-4 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg bg-primary-subtle p-2 text-primary-text">
            <Shield size={18} />
          </div>
          <div>
            <h3 className="text-base font-semibold text-foreground">Active Logins & Sessions</h3>
            <p className="text-xs text-muted-foreground">
              Manage devices signed into your PyLabs account.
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
              ? "border border-success-border bg-success-subtle text-success-text font-medium"
              : "border border-danger-border bg-danger-subtle text-danger-text font-medium"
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
                ? "border-primary-border bg-primary-subtle"
                : "border-border bg-muted"
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`rounded-lg p-2 ${
                  session.isCurrent ? "bg-primary-subtle text-primary-text" : "bg-muted text-muted-foreground"
                }`}
              >
                <DeviceIcon type={session.deviceType} />
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-foreground" data-testid="session-device-name">
                    {session.deviceName ?? "Unknown device"}
                  </span>
                  {session.isCurrent && (
                    <Badge tone="good" className="text-3xs py-0 px-1.5">
                      This device
                    </Badge>
                  )}
                </div>
                <ul className="flex flex-wrap items-center gap-1.5" aria-label="Device details" data-testid="session-device-details">
                  {[
                    { label: "Type", value: session.deviceType },
                    { label: "System", value: session.deviceOs },
                    { label: "Browser", value: session.deviceBrowser },
                  ].map((detail) => (
                    <li key={detail.label} className="rounded-full border border-border bg-background px-2 py-0.5 text-2xs text-muted-foreground">
                      <span className="sr-only">{detail.label}: </span>
                      {detail.value ?? "Unknown"}
                    </li>
                  ))}
                </ul>
                <p className="text-2xs text-muted-foreground">
                  Signed in <ClientDate stamp={session.createdAt} /> · Active{" "}
                  <time dateTime={new Date(session.lastSeenAt).toISOString()} suppressHydrationWarning>{formatTimeAgo(session.lastSeenAt)}</time>
                </p>
              </div>
            </div>

            <div className="text-right text-2xs text-muted-foreground font-mono">
              Session ID: {session.id}…
            </div>
          </div>
        ))}
      </div>

      {/* Two action options */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-border-subtle">
        <div className="text-xs text-muted-foreground">
          {otherSessions.length > 0 ? (
            <span className="text-warning-text font-medium">
              ⚠️ {otherSessions.length} other {otherSessions.length === 1 ? "device is" : "devices are"} signed in. Sign them out if you do not recognise them.
            </span>
          ) : (
            <span className="text-success-text font-medium">
              ✓ Only this device is signed in.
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
