import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Crumbs } from "@/components/crumbs";
import { PageHero } from "@/components/run-it";
import { adminDenied } from "@/components/admin/admin-denied";
import { AdminLearnersTable } from "@/components/admin/admin-learners-table";
import { adminUsers } from "@/db/queries/admin";
import type { AdminUserFilters, AdminUserSortField, AdminUserSortOrder } from "@/db/queries/admin";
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
    role?: string;
    status?: string;
    board?: string;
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

  // Filters come from the address, so they cover every learner, not one page.
  const filters: AdminUserFilters = {
    role: params?.role === "learner" || params?.role === "admin" ? params.role : undefined,
    status: params?.status === "active" || params?.status === "banned" ? params.status : undefined,
    board: params?.board === "shown" || params?.board === "off" || params?.board === "hidden" ? params.board : undefined,
  };

  const usersPage = await adminUsers(
    search,
    requestedPage,
    25,
    sortField,
    sortOrder,
    filters,
  );

  return (
    <div className="page-stack">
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
        initialFilters={filters}
      />
    </div>
  );
}
