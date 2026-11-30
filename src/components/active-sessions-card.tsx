"use client";

import { useState, useTransition } from "react";
import { Laptop, Monitor, Smartphone, Tablet, LogOut, CheckCircle2, AlertCircle, RefreshCw } from "lucide-react";
import { Button, Badge } from "@/components/ui";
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
    <section id="sessions" className={className} aria-labelledby="sessions-title">
      <div className="flex flex-wrap items-baseline justify-between gap-3 pb-3">
        <h3 id="sessions-title" className="text-xl font-bold tracking-tight">
          Active logins and sessions
        </h3>
        <p className="text-base text-muted-foreground">
          {sessions.length} active {sessions.length === 1 ? "device" : "devices"}
        </p>
      </div>

      {message && (
        <div
          role="status"
          className={`mb-3 flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium ${
            message.type === "success"
              ? "border-success-border bg-success-subtle text-success-text"
              : "border-danger-border bg-danger-subtle text-danger-text"
          }`}
        >
          {message.type === "success" ? <CheckCircle2 size={16} aria-hidden="true" /> : <AlertCircle size={16} aria-hidden="true" />}
          <span>{message.text}</span>
        </div>
      )}

      <ul className="border-b border-border-subtle">
        {sessions.map((session, idx) => (
          <li key={session.id || idx} className="flex items-start gap-4 border-t border-border-subtle py-4">
            <span className={session.isCurrent ? "mt-0.5 text-primary-text" : "mt-0.5 text-muted-foreground"}>
              <DeviceIcon type={session.deviceType} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2">
                <span className="text-base font-bold" data-testid="session-device-name">
                  {session.deviceName ?? "Unknown device"}
                </span>
                {session.isCurrent && <Badge tone="good">This device</Badge>}
              </p>
              <ul className="flex flex-wrap gap-x-3 text-sm text-muted-foreground" aria-label="Device details" data-testid="session-device-details">
                {[
                  { label: "Type", value: session.deviceType },
                  { label: "System", value: session.deviceOs },
                  { label: "Browser", value: session.deviceBrowser },
                ].map((detail) => (
                  <li key={detail.label}>
                    <span className="sr-only">{detail.label}: </span>
                    {detail.value ?? "Unknown"}
                  </li>
                ))}
              </ul>
              <p className="text-sm text-muted-foreground">
                Signed in <ClientDate stamp={session.createdAt} />, active{" "}
                <time dateTime={new Date(session.lastSeenAt).toISOString()} suppressHydrationWarning>{formatTimeAgo(session.lastSeenAt)}</time>
                <span className="block font-mono text-xs">Session ID: {session.id}…</span>
              </p>
            </div>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
        <p className={otherSessions.length > 0 ? "text-base font-medium text-warning-text" : "text-base text-muted-foreground"}>
          {otherSessions.length > 0
            ? `${otherSessions.length} other ${otherSessions.length === 1 ? "device is" : "devices are"} signed in. Sign them out if you do not recognise them.`
            : "Only this device is signed in."}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          {/* Option 1: Log out of all sessions except this one */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleSignOutOthers}
            disabled={isPending || otherSessions.length === 0}
            data-testid="button-signout-others"
          >
            {isPending ? <RefreshCw className="animate-spin" aria-hidden="true" /> : <LogOut aria-hidden="true" />}
            <span>Log out other sessions</span>
          </Button>

          {/* Option 2: Log out of all sessions */}
          <form action={signOutAllDevices}>
            <Button type="submit" variant="danger-outline" size="sm" data-testid="button-signout-all">
              <LogOut aria-hidden="true" />
              <span>Log out of all sessions</span>
            </Button>
          </form>
        </div>
      </div>
    </section>
  );
}
