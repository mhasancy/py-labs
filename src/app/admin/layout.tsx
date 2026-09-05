import type { ReactNode } from "react";
import { AdminSidebar } from "@/components/admin-sidebar";
import {
  adminFeedbackCount,
  globalStorageStatus,
  pendingAdminRecoveryCount,
} from "@/lib/queries";
import { currentUser } from "@/lib/session";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await currentUser();

  // If user is not an admin, render children directly so the security check/refusal
  // card in the page handles it without rendering the admin sidebar shell.
  if (!user || user.role !== "admin") {
    return children;
  }

  // Fetch quick system metrics for the sidebar indicators
  const [recoveryCount, feedbackCount, globalStatus] = await Promise.all([
    pendingAdminRecoveryCount().catch(() => 0),
    adminFeedbackCount().catch(() => 0),
    globalStorageStatus().catch(() => ({
      percentUsed: 0,
      backend: "Local Disk",
      isEmergencyPaused: false,
    })),
  ]);

  return (
    <div className="admin-dashboard-shell flex flex-col gap-5 lg:flex-row lg:items-start lg:gap-6 w-full min-h-[calc(100vh-10rem)]">
      <AdminSidebar
        feedbackCount={feedbackCount}
        recoveryCount={recoveryCount}
        storagePercent={globalStatus.percentUsed}
        storageBackend={
          globalStatus.backend === "cloudflare-r2" ? "Cloudflare R2" : "Local Disk"
        }
        isEmergencyPaused={Boolean(globalStatus.isEmergencyPaused)}
      />
      <div className="min-w-0 flex-1 w-full space-y-6">
        {children}
      </div>
    </div>
  );
}
