import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Crumbs } from "@/components/crumbs";
import { PageHero } from "@/components/run-it";
import { adminDenied } from "@/components/admin-denied";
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
    return adminDenied();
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
      <PageHero
        crumbs={
          <Crumbs
            items={[
              { label: "Admin console", href: "/admin", testId: "link-admin" },
              { label: "Learners" },
            ]}
          />
        }
        id="admin-learners-title"
        size="work"
        title="Learners"
        lede="Search learners, update account access, adjust administrator privileges, and review learner activity."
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
