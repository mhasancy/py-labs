"use client";

import { useEffect, useId, useMemo, useState, useSyncExternalStore } from "react";
import Link from "@/components/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { AdminLeaderboardToggle } from "@/components/admin/admin-leaderboard-toggle";
import { AdminUserActions } from "@/components/admin/admin-user-actions";
import { ClientDate } from "@/components/client-date";
import { UserHandle } from "@/components/user-handle";
import { Badge, Button, Input } from "@/components/ui";
import { isPlaceholderEmail } from "@/lib/account-rules";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import type { AdminUserFilters, AdminUserListRow } from "@/db/queries/admin";

type SortField =
  | "name"
  | "status"
  | "xp"
  | "lessons"
  | "accuracy"
  | "leaderboard"
  | "lastSeen";

type SortOrder = "asc" | "desc";

type SortState = {
  field: SortField;
  order: SortOrder;
};



/** One choice out of a few, shown at once; the pressed button is the choice. */
function FilterGroup<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: [T, string][];
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map(([option, text]) => (
        <button key={option} type="button" aria-pressed={value === option} onClick={() => onChange(option)}>
          {text}
        </button>
      ))}
    </div>
  );
}

function SortHeader({
  field,
  label,
  className = "",
  sort,
  isHydrated,
  onSort,
}: {
  field: SortField;
  label: string;
  className?: string;
  sort: SortState;
  isHydrated: boolean;
  onSort: (field: SortField) => void;
}) {
  const isActive = isHydrated && sort.field === field;
  return (
    <th scope="col" aria-sort={isActive ? (sort.order === "asc" ? "ascending" : "descending") : undefined} className={className}>
      <button
        type="button"
        onClick={() => onSort(field)}
        className="tap group inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-sm font-medium select-none hover:text-foreground in-[.text-right]:flex-row-reverse"
        title={`Sort by ${label}`}
      >
        <span>{label}</span>
        <span className="shrink-0 text-muted-foreground group-hover:text-foreground">
          {isActive ? (
            sort.order === "asc" ? (
              <ArrowUp className="size-3.5 text-foreground" aria-hidden="true" />
            ) : (
              <ArrowDown className="size-3.5 text-foreground" aria-hidden="true" />
            )
          ) : (
            <ArrowUpDown className="size-3.5 opacity-40 group-hover:opacity-100" aria-hidden="true" />
          )}
        </span>
      </button>
    </th>
  );
}

export type AdminLearnersTableProps = {
  initialUsers: AdminUserListRow[];
  totalLearners: number;
  initialSearch?: string;
  currentPage?: number;
  totalPages?: number;
  initialSortField?: SortField;
  initialSortOrder?: SortOrder;
  /** The filters in the address; the server already applied them. */
  initialFilters?: AdminUserFilters;
};

export function AdminLearnersTable({
  initialUsers,
  totalLearners,
  initialSearch = "",
  currentPage = 1,
  totalPages = 1,
  initialSortField = "lastSeen",
  initialSortOrder = "desc",
  initialFilters = {},
}: AdminLearnersTableProps) {
  const router = useRouter();
  const searchId = useId();
  const [search, setSearch] = useState(initialSearch);
  const roleFilter = initialFilters.role ?? "all";
  const statusFilter = initialFilters.status ?? "all";
  const leaderboardFilter = initialFilters.board ?? "all";

  const [prevSort, setPrevSort] = useState({ field: initialSortField, order: initialSortOrder });
  const [sort, setSort] = useState<SortState>({
    field: initialSortField,
    order: initialSortOrder,
  });

  if (prevSort.field !== initialSortField || prevSort.order !== initialSortOrder) {
    setPrevSort({ field: initialSortField, order: initialSortOrder });
    setSort({ field: initialSortField, order: initialSortOrder });
  }

  // Listen to hydration/storage synchronization safely
  const isHydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const handleSort = (field: SortField) => {
    const nextOrder: SortOrder =
      sort.field === field
        ? (sort.order === "asc" ? "desc" : "asc")
        : (field === "name" ? "asc" : "desc");
    const nextState: SortState = { field, order: nextOrder };
    setSort(nextState);

    router.push(directoryHref({ sort: nextState }));
  };

  /**
   * The directory address for a change. Search and filters run on the server
   * across every learner (B-03), so each change goes back to page 1.
   */
  function directoryHref(change: {
    q?: string;
    role?: string;
    status?: string;
    board?: string;
    sort?: SortState;
    page?: number;
  }) {
    const params = new URLSearchParams();
    const q = (change.q ?? search).trim();
    const role = change.role ?? roleFilter;
    const status = change.status ?? statusFilter;
    const board = change.board ?? leaderboardFilter;
    const order = change.sort ?? sort;
    if (q) params.set("q", q);
    if (role !== "all") params.set("role", role);
    if (status !== "all") params.set("status", status);
    if (board !== "all") params.set("board", board);
    params.set("page", String(change.page ?? 1));
    params.set("sort", order.field);
    params.set("order", order.order);
    return `/admin/learners?${params.toString()}`;
  }

  // Searching waits until the operator pauses, then asks the server.
  const debouncedSearch = useDebouncedValue(search, 300);
  useEffect(() => {
    if (debouncedSearch.trim() === initialSearch.trim()) return;
    router.replace(directoryHref({ q: debouncedSearch }));
    // directoryHref reads the current filters; only the typed text starts a search.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const filteredUsers = initialUsers;

  // 2. Sort
  const sortedUsers = useMemo(() => {
    const list = [...filteredUsers];
    const modifier = sort.order === "asc" ? 1 : -1;

    list.sort((a, b) => {
      switch (sort.field) {
        case "name":
          return modifier * (a.name || "").localeCompare(b.name || "");
        case "status":
          return modifier * (Number(a.active) - Number(b.active));
        case "xp":
          return modifier * (a.xp - b.xp);
        case "lessons":
          return modifier * (a.lessonsCompleted - b.lessonsCompleted);
        case "accuracy":
          return modifier * (a.accuracy - b.accuracy);
        case "leaderboard": {
          const rankA = !a.showOnLeaderboard ? 0 : a.xp === 0 ? 1 : 2;
          const rankB = !b.showOnLeaderboard ? 0 : b.xp === 0 ? 1 : 2;
          return modifier * (rankA - rankB);
        }
        case "lastSeen":
        default: {
          const timeA = a.lastSeenAt || a.createdAt || 0;
          const timeB = b.lastSeenAt || b.createdAt || 0;
          return modifier * (timeA - timeB);
        }
      }
    });

    return list;
  }, [filteredUsers, sort]);

  const hasActiveFilters =
    Boolean(initialSearch.trim()) ||
    roleFilter !== "all" ||
    statusFilter !== "all" ||
    leaderboardFilter !== "all";

  const handleResetFilters = () => {
    setSearch("");
    router.push(directoryHref({ q: "", role: "all", status: "all", board: "all" }));
  };

  return (
    <section className="min-w-0" aria-labelledby="admin-directory-title">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <h2 id="admin-directory-title" className="text-title" aria-live="polite">
          {totalLearners.toLocaleString()}{" "}
          {totalLearners === 1 ? "learner" : "learners"}
          {hasActiveFilters ? " match" : ""}
        </h2>

        {/* Searches every learner once you pause typing, so there is no search button. */}
        <div className="relative w-full lg:w-96">
          <label htmlFor={searchId} className="sr-only">
            Search name, username or email
          </label>
          <Search
            aria-hidden="true"
            className="size-5 pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id={searchId}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name, username or email"
            className="pr-affix pl-affix"
            data-testid="input-user-search"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="tap absolute top-1/2 right-1 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
              title="Clear search"
              aria-label="Clear search"
            >
              <X className="size-4" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <FilterGroup
          label="Role"
          value={roleFilter}
          onChange={(value) => router.push(directoryHref({ role: value }))}
          options={[
            ["all", "All roles"],
            ["learner", "Learners"],
            ["admin", "Admins"],
          ]}
        />
        <FilterGroup
          label="Status"
          value={statusFilter}
          onChange={(value) => router.push(directoryHref({ status: value }))}
          options={[
            ["all", "Any status"],
            ["active", "Active"],
            ["banned", "Banned"],
          ]}
        />
        <FilterGroup
          label="Leaderboard"
          value={leaderboardFilter}
          onChange={(value) => router.push(directoryHref({ board: value }))}
          options={[
            ["all", "Any board state"],
            ["shown", "Shown"],
            ["off", "0 XP (off)"],
            ["hidden", "Hidden"],
          ]}
        />
        {hasActiveFilters ? (
          <Button type="button" variant="ghost" size="sm" onClick={handleResetFilters}>
            <RotateCcw aria-hidden="true" />
            Reset
          </Button>
        ) : null}
      </div>

      {sortedUsers.length ? (
        <div className="mt-4 scroll-cue">
          <table className="data-table" data-dense="">
            <thead>
              <tr>
                <SortHeader field="name" label="Name" className="row-head" sort={sort} isHydrated={isHydrated} onSort={handleSort} />
                <th scope="col">Role</th>
                <SortHeader field="status" label="Status" sort={sort} isHydrated={isHydrated} onSort={handleSort} />
                <SortHeader field="xp" label="XP" className="text-right" sort={sort} isHydrated={isHydrated} onSort={handleSort} />
                <SortHeader field="lessons" label="Lessons" className="text-right" sort={sort} isHydrated={isHydrated} onSort={handleSort} />
                <SortHeader field="accuracy" label="Accuracy" className="text-right" sort={sort} isHydrated={isHydrated} onSort={handleSort} />
                <SortHeader field="leaderboard" label="Leaderboard" sort={sort} isHydrated={isHydrated} onSort={handleSort} />
                <SortHeader field="lastSeen" label="Last seen" sort={sort} isHydrated={isHydrated} onSort={handleSort} />
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {sortedUsers.map((row) => {
                return (
                  <tr
                    key={row.id}
                    data-testid={`row-admin-user-${row.id}`}
                  >
                    {/* Name */}
                    <td className="row-head whitespace-nowrap">
                      <div className="flex flex-col whitespace-nowrap">
                        <Link
                          href={`/admin/users/${row.id}`}
                          className="inline-flex min-h-6 items-center text-link font-semibold whitespace-nowrap text-foreground"
                          data-testid={`link-admin-user-${row.id}`}
                        >
                          {row.name ?? "Learner"}
                        </Link>
                        <div
                          className="inline-flex items-center text-xs text-muted-foreground whitespace-nowrap"
                          data-testid={`text-admin-username-${row.id}`}
                        >
                          <UserHandle username={row.username} size="xs" />
                        </div>
                        {isPlaceholderEmail(row.email) ? null : (
                          <span className="block max-w-48 truncate text-xs text-muted-foreground" title={row.email}>
                            {row.email}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Role */}
                    <td>
                      <Badge tone={row.role === "admin" ? "primary" : "neutral"}>
                        {row.role}
                      </Badge>
                    </td>

                    {/* Status */}
                    <td>
                      <Badge tone={row.active ? "good" : "bad"}>
                        {row.active ? "Active" : "Banned"}
                      </Badge>
                    </td>

                    {/* XP */}
                    <td className="text-right font-semibold tabular-nums">
                      {row.xp.toLocaleString()}
                    </td>

                    {/* Lessons */}
                    <td className="text-right tabular-nums">{row.lessonsCompleted}</td>

                    {/* Accuracy */}
                    <td className="text-right tabular-nums">{row.accuracy}%</td>

                    {/* Leaderboard toggle */}
                    <td className="whitespace-nowrap">
                      <AdminLeaderboardToggle
                        userId={row.id}
                        initialIncluded={row.showOnLeaderboard}
                        xp={row.xp}
                        userName={row.name ?? row.username ?? "Learner"}
                      />
                    </td>

                    {/* Last seen: twoLine format (11:40 AM +6 \n Sep 3, 2026) */}
                    <td className="whitespace-nowrap text-muted-foreground">
                      <ClientDate stamp={row.lastSeenAt} twoLine />
                    </td>

                    {/* Actions (View, Ban, Sign out, Edit ID, Edit Name, Delete with confirmation modals) */}
                    <AdminUserActions
                      userId={row.id}
                      name={row.name ?? row.username ?? "Learner"}
                      username={row.username}
                      active={row.active}
                      role={row.role}
                      mode="cells"
                    />
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-block space-y-2 py-2">
          <p className="text-subtitle">No learners found</p>
          <p className="text-base text-muted-foreground">
            {hasActiveFilters
              ? "No learners match your current search or filter combination."
              : "No learners have registered yet."}
          </p>
          {hasActiveFilters ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleResetFilters}
              className="mt-1"
            >
              Clear filters
            </Button>
          ) : null}
        </div>
      )}

      {/* Pagination summary */}
      {totalPages > 1 ? (
        <div className="mt-block flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
          <span>
            Page {currentPage} of {totalPages} ({totalLearners.toLocaleString()} learners total)
          </span>
          <div className="flex gap-2">
            {currentPage > 1 ? (
              <Link
                href={directoryHref({ q: initialSearch, page: currentPage - 1 })}
                className="press inline-flex min-h-10 items-center rounded-md border border-border px-4 font-medium text-foreground hover:bg-muted"
              >
                Previous
              </Link>
            ) : null}
            {currentPage < totalPages ? (
              <Link
                href={directoryHref({ q: initialSearch, page: currentPage + 1 })}
                className="press inline-flex min-h-10 items-center rounded-md border border-border px-4 font-medium text-foreground hover:bg-muted"
              >
                Next
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
