import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { Crumbs } from "@/components/crumbs";
import { ButtonLink, Card } from "@/components/ui";
import { PageHero } from "@/components/run-it";
import { AdminLearnersTable } from "@/components/admin-learners-table";
import { adminUsers } from "@/db/queries/admin";
import type { AdminUserSortField, AdminUserSortOrder } from "@/db/queries/admin";
import { requireAdmin, signInPath } from "@/lib/session";

export const metadata: Metadata = {
  title: "Learners management",
  description: "Search learners, manage access roles, ban or unban accounts, and view learner profiles.",
};

export default async function AdminLearnersPage({
  searchParams,
}: {
  searchParams?: Promise<{
    q?: string;
    page?: string;
    sort?: string;
    order?: string;
  }>;
}) {
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHENTICATED")
      redirect(await signInPath("/admin/learners"));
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

  const params = await searchParams;
  const rawQ = params?.q;
  const search = typeof rawQ === "string" ? rawQ : "";
  const rawPage = typeof params?.page === "string" ? Number(params.page) : 1;
  const requestedPage = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  const rawSort = params?.sort;
  const sortField: AdminUserSortField =
    rawSort === "name" ||
    rawSort === "status" ||
    rawSort === "xp" ||
    rawSort === "lessons" ||
    rawSort === "accuracy" ||
    rawSort === "leaderboard" ||
    rawSort === "lastSeen"
      ? rawSort
      : "lastSeen";

  const rawOrder = params?.order;
  const sortOrder: AdminUserSortOrder =
    rawOrder === "asc" || rawOrder === "desc"
      ? rawOrder
      : (sortField === "name" ? "asc" : "desc");

  const usersPage = await adminUsers(
    search,
    requestedPage,
    25,
    sortField,
    sortOrder,
  );

  return (
    <div className="space-y-8">
      <Crumbs
        items={[
          { label: "Admin console", href: "/admin" },
          { label: "Learners" },
        ]}
      />
      <PageHero
        id="admin-learners-title"
        size="compact"
        eyebrow="User Management"
        title="Learners"
        lede="Search learners, update account access, adjust administrator privileges, and review learner activity."
        actions={
          <ButtonLink href="/admin" variant="outline" className="press rounded-full" data-testid="link-admin">
            <ArrowLeft size={16} /> Admin console
          </ButtonLink>
        }
      />

      <AdminLearnersTable
        initialUsers={usersPage.items}
        totalLearners={usersPage.total}
        initialSearch={search}
        currentPage={usersPage.page}
        totalPages={usersPage.totalPages}
        initialSortField={sortField}
        initialSortOrder={sortOrder}
      />
    </div>
  );
}
