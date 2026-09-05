import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Search, ShieldAlert, Users } from "lucide-react";
import { AdminUserActions } from "@/components/admin-user-actions";
import { ClientDate } from "@/components/client-date";
import { Crumbs } from "@/components/crumbs";
import { UserHandle } from "@/components/user-handle";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  Input,
  PageHeader,
} from "@/components/ui";
import { adminUsers } from "@/lib/queries";
import { requireAdmin, signInPath } from "@/lib/session";

export const metadata: Metadata = {
  title: "Learners management",
  description: "Search learners, manage access roles, ban or unban accounts, and view learner profiles.",
};

export default async function AdminLearnersPage({
  searchParams,
}: {
  searchParams?: Promise<{ q?: string; page?: string }>;
}) {
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHENTICATED")
      redirect(await signInPath("/admin/learners"));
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

  const params = await searchParams;
  const rawQ = params?.q;
  const search = typeof rawQ === "string" ? rawQ : "";
  const rawPage = typeof params?.page === "string" ? Number(params.page) : 1;
  const requestedPage = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  const usersPage = await adminUsers(search, requestedPage, 25);
  const users = usersPage.items;

  return (
    <div className="space-y-6">
      <Crumbs
        items={[
          { label: "Admin console", href: "/admin" },
          { label: "Learners" },
        ]}
      />
      <PageHeader
        eyebrow="User Management"
        title="Learners"
        lead="Search learners, update account access, adjust administrator privileges, and review learner activity."
        actions={
          <ButtonLink href="/admin" variant="outline" data-testid="link-admin">
            <ArrowLeft size={16} /> Admin console
          </ButtonLink>
        }
      />

      <Card className="min-w-0 p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Users size={20} className="text-primary" />
              <h2 className="text-xl font-semibold">Learner Directory</h2>
            </div>
            <p className="mt-1 text-sm text-muted-fg">
              Search by display name, username or registered email address.
            </p>
          </div>
          <form className="flex w-full gap-2 sm:w-auto">
            <label className="sr-only" htmlFor="user-search">
              Search name, username or email
            </label>
            <Input
              id="user-search"
              name="q"
              type="search"
              defaultValue={search}
              placeholder="Search name, username or email"
              className="sm:w-72"
              data-testid="input-user-search"
            />
            <Button type="submit" variant="outline">
              <Search size={16} />
              Search
            </Button>
          </form>
        </div>

        {users.length ? (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-bg-subtle text-xs text-muted-fg">
                <tr>
                  <th className="px-3 py-3 font-medium">Name</th>
                  <th className="px-3 py-3 font-medium">Email</th>
                  <th className="px-2 py-3 font-medium">Role</th>
                  <th className="px-2 py-3 font-medium">Status</th>
                  <th className="px-2 py-3 font-medium">XP</th>
                  <th className="px-2 py-3 font-medium">Lessons</th>
                  <th className="px-2 py-3 font-medium">Accuracy</th>
                  <th className="px-3 py-3 font-medium">Last seen</th>
                  <th className="px-3 py-3 font-medium text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {users.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-bg-subtle/50"
                    data-testid={`row-admin-user-${row.id}`}
                  >
                    <td className="px-3 py-3">
                      <div className="flex flex-col gap-0.5">
                        <Link
                          href={`/admin/users/${row.id}`}
                          className="font-medium text-fg hover:text-primary hover:underline transition-colors"
                          data-testid={`link-admin-user-${row.id}`}
                        >
                          {row.name ?? "Learner"}
                        </Link>
                        <div
                          className="inline-flex items-center text-xs text-muted-fg"
                          data-testid={`text-admin-username-${row.id}`}
                        >
                          <UserHandle username={row.username} size="xs" />
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-muted-fg">
                      {row.email}
                    </td>
                    <td className="px-2 py-3">
                      <Badge
                        tone={row.role === "admin" ? "primary" : "neutral"}
                      >
                        {row.role}
                      </Badge>
                    </td>
                    <td className="px-2 py-3">
                      <Badge tone={row.active ? "good" : "bad"}>
                        {row.active ? "Active" : "Banned"}
                      </Badge>
                    </td>
                    <td className="px-2 py-3 font-mono font-medium">
                      {row.xp.toLocaleString()}
                    </td>
                    <td className="px-2 py-3 text-muted-fg">
                      {row.lessonsCompleted}
                    </td>
                    <td className="px-2 py-3 text-muted-fg">
                      {row.accuracy}%
                    </td>
                    <td className="px-3 py-3 text-xs text-muted-fg whitespace-nowrap">
                      <ClientDate stamp={row.lastSeenAt} />
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      <AdminUserActions
                        userId={row.id}
                        name={row.name ?? row.username}
                        username={row.username}
                        active={row.active}
                        role={row.role}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-5 rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-fg">
            No learners match this search.
          </p>
        )}

        {usersPage.totalPages > 1 ? (
          <nav
            aria-label="Learners pagination"
            className="mt-6 flex items-center justify-between border-t border-border pt-4 text-sm"
          >
            <span className="text-xs text-muted-fg">
              Page {usersPage.page} of {usersPage.totalPages} (
              {usersPage.total.toLocaleString()} learners)
            </span>
            <div className="flex gap-2">
              {usersPage.page > 1 ? (
                <ButtonLink
                  href={`/admin/learners?${new URLSearchParams({
                    ...(search ? { q: search } : {}),
                    page: String(usersPage.page - 1),
                  }).toString()}`}
                  variant="outline"
                  size="sm"
                >
                  Previous
                </ButtonLink>
              ) : null}
              {usersPage.page < usersPage.totalPages ? (
                <ButtonLink
                  href={`/admin/learners?${new URLSearchParams({
                    ...(search ? { q: search } : {}),
                    page: String(usersPage.page + 1),
                  }).toString()}`}
                  variant="outline"
                  size="sm"
                >
                  Next
                </ButtonLink>
              ) : null}
            </div>
          </nav>
        ) : null}
      </Card>
    </div>
  );
}
