"use client";

import { useId, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Filter,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { AdminLeaderboardToggle } from "@/components/admin-leaderboard-toggle";
import { AdminUserActions } from "@/components/admin-user-actions";
import { ClientDate } from "@/components/client-date";
import { UserHandle } from "@/components/user-handle";
import { Badge, Button, Card, Input } from "@/components/ui";
import { isPlaceholderEmail } from "@/lib/scoring";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import type { AdminUserListRow } from "@/db/queries/admin";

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
    <th className={`px-2.5 py-3 font-medium ${className}`}>
      <button
        type="button"
        onClick={() => onSort(field)}
        className="group inline-flex items-center gap-1 font-medium hover:text-foreground transition-colors select-none cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary rounded"
        title={`Sort by ${label}`}
      >
        <span>{label}</span>
        <span className="shrink-0 text-muted-foreground group-hover:text-foreground">
          {isActive ? (
            sort.order === "asc" ? (
              <ArrowUp size={13} className="text-primary-text font-bold" />
            ) : (
              <ArrowDown size={13} className="text-primary-text font-bold" />
            )
          ) : (
            <ArrowUpDown size={12} className="opacity-40 group-hover:opacity-100" />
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
};

export function AdminLearnersTable({
  initialUsers,
  totalLearners,
  initialSearch = "",
  currentPage = 1,
  totalPages = 1,
  initialSortField = "lastSeen",
  initialSortOrder = "desc",
}: AdminLearnersTableProps) {
  const router = useRouter();
  const searchId = useId();
  const [search, setSearch] = useState(initialSearch);
  const [roleFilter, setRoleFilter] = useState<"all" | "learner" | "admin">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "banned">("all");
  const [leaderboardFilter, setLeaderboardFilter] = useState<
    "all" | "shown" | "off" | "hidden"
  >("all");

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

    const params = new URLSearchParams();
    if (search.trim()) params.set("q", search.trim());
    params.set("page", "1");
    params.set("sort", field);
    params.set("order", nextOrder);
    router.push(`/admin/learners?${params.toString()}`);
  };

  // Debounce the keystroke stream so the 11-column filter/sort only recomputes
  // once the operator pauses; the input itself stays immediate.
  const debouncedSearch = useDebouncedValue(search, 200);

  // 1. Filter
  const filteredUsers = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return initialUsers.filter((u) => {
      if (q) {
        const matchName = u.name?.toLowerCase().includes(q);
        const matchEmail = u.email?.toLowerCase().includes(q);
        const matchUsername = u.username?.toLowerCase().includes(q);
        const syntheticHandle = u.username ? `${u.username.toLowerCase()}@mahadi.net` : "";
        const syntheticMahati = u.username ? `${u.username.toLowerCase()}@mahati.net` : "";
        const isUnlinked = isPlaceholderEmail(u.email);
        const matchUnlinked = isUnlinked && (q === "unlinked" || syntheticHandle.includes(q) || syntheticMahati.includes(q));
        if (!matchName && !matchEmail && !matchUsername && !matchUnlinked) return false;
      }

      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (statusFilter === "active" && !u.active) return false;
      if (statusFilter === "banned" && u.active) return false;

      if (leaderboardFilter !== "all") {
        const isShown = u.showOnLeaderboard && u.xp > 0;
        const isOff = u.showOnLeaderboard && u.xp === 0;
        const isHidden = !u.showOnLeaderboard;

        if (leaderboardFilter === "shown" && !isShown) return false;
        if (leaderboardFilter === "off" && !isOff) return false;
        if (leaderboardFilter === "hidden" && !isHidden) return false;
      }

      return true;
    });
  }, [initialUsers, debouncedSearch, roleFilter, statusFilter, leaderboardFilter]);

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
    Boolean(search.trim()) ||
    roleFilter !== "all" ||
    statusFilter !== "all" ||
    leaderboardFilter !== "all";

  const handleResetFilters = () => {
    setSearch("");
    setRoleFilter("all");
    setStatusFilter("all");
    setLeaderboardFilter("all");
  };

  return (
    <Card className="min-w-0 p-5 sm:p-6">
      {/* Top Search & Filter Bar */}
      <div className="space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-semibold">Learner Directory</h2>
              <span className="rounded-full bg-primary-subtle px-2.5 py-0.5 text-xs font-semibold text-primary-text">
                {filteredUsers.length}{" "}
                {filteredUsers.length !== initialUsers.length ? `of ${totalLearners}` : "learners"}
              </span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Instant search, filtering, and management for all registered accounts.
            </p>
          </div>

          {/* Realtime Instant Search (No Search Button Needed) */}
          <div className="relative w-full sm:w-80">
            <label htmlFor={searchId} className="sr-only">
              Search name, username or email
            </label>
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id={searchId}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Instant search name, ID or email..."
              className="pl-9 pr-8"
              data-testid="input-user-search"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                title="Clear search"
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            ) : null}
          </div>
        </div>

        {/* Filter Controls Row */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-border text-xs">
          <div className="inline-flex items-center gap-1.5 text-muted-foreground font-medium mr-1">
            <Filter size={14} />
            <span>Filter:</span>
          </div>

          {/* Role Filter */}
          <div className="inline-flex rounded-lg border border-border bg-muted p-0.5">
            <button
              type="button"
              onClick={() => setRoleFilter("all")}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                roleFilter === "all" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              All Roles
            </button>
            <button
              type="button"
              onClick={() => setRoleFilter("learner")}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                roleFilter === "learner" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Learners
            </button>
            <button
              type="button"
              onClick={() => setRoleFilter("admin")}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                roleFilter === "admin" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Admins
            </button>
          </div>

          {/* Status Filter */}
          <div className="inline-flex rounded-lg border border-border bg-muted p-0.5">
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                statusFilter === "all" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              All Status
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("active")}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                statusFilter === "active" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Active
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("banned")}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                statusFilter === "banned" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Banned
            </button>
          </div>

          {/* Leaderboard Filter */}
          <div className="inline-flex rounded-lg border border-border bg-muted p-0.5">
            <button
              type="button"
              onClick={() => setLeaderboardFilter("all")}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                leaderboardFilter === "all"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              All Board
            </button>
            <button
              type="button"
              onClick={() => setLeaderboardFilter("shown")}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                leaderboardFilter === "shown"
                  ? "bg-card text-success-text shadow-xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Shown
            </button>
            <button
              type="button"
              onClick={() => setLeaderboardFilter("off")}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                leaderboardFilter === "off"
                  ? "bg-card text-warning-text shadow-xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              0 XP (Off)
            </button>
            <button
              type="button"
              onClick={() => setLeaderboardFilter("hidden")}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                leaderboardFilter === "hidden"
                  ? "bg-card text-foreground shadow-xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Hidden
            </button>
          </div>

          {/* Reset Filters */}
          {hasActiveFilters ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleResetFilters}
              className="cursor-pointer gap-1 text-xs text-muted-foreground hover:text-foreground h-7"
            >
              <RotateCcw size={12} />
              Reset
            </Button>
          ) : null}
        </div>
      </div>

      {/* Table with SL Col, Striping, and Full Action Headers */}
      {sortedUsers.length ? (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted text-xs text-muted-foreground border-b border-border">
              <tr>
                {/* 3. SL Column */}
                <th className="px-2.5 py-3 font-medium w-12 text-center">SL</th>
                <SortHeader field="name" label="Name" className="whitespace-nowrap" sort={sort} isHydrated={isHydrated} onSort={handleSort} />
                <th className="px-3 py-3 font-medium">Email</th>
                <th className="px-2.5 py-3 font-medium">Role</th>
                <SortHeader field="status" label="Status" sort={sort} isHydrated={isHydrated} onSort={handleSort} />
                <SortHeader field="xp" label="XP" sort={sort} isHydrated={isHydrated} onSort={handleSort} />
                <SortHeader field="lessons" label="Lessons" sort={sort} isHydrated={isHydrated} onSort={handleSort} />
                <SortHeader field="accuracy" label="Accuracy" sort={sort} isHydrated={isHydrated} onSort={handleSort} />
                <SortHeader field="leaderboard" label="Leaderboard" sort={sort} isHydrated={isHydrated} onSort={handleSort} />
                <SortHeader field="lastSeen" label="Last seen" sort={sort} isHydrated={isHydrated} onSort={handleSort} />

                {/* 2. Titles of the marked area */}
                <th className="px-2 py-3 font-medium text-center whitespace-nowrap">View</th>
                <th className="px-2 py-3 font-medium text-center whitespace-nowrap">Ban</th>
                <th className="px-2 py-3 font-medium text-center whitespace-nowrap">Sign out</th>
                <th className="px-2 py-3 font-medium text-center whitespace-nowrap">Edit ID</th>
                <th className="px-2 py-3 font-medium text-center whitespace-nowrap">Edit Name</th>
                <th className="px-2 py-3 font-medium text-center whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sortedUsers.map((row, index) => {
                const serial = (currentPage - 1) * 25 + index + 1;
                return (
                  <tr
                    key={row.id}
                    className={`transition-colors hover:bg-primary-subtle ${
                      /* 8. Zebra Striping (Alternate Row Highlight) */
                      index % 2 === 1 ? "bg-muted" : "bg-card"
                    }`}
                    data-testid={`row-admin-user-${row.id}`}
                  >
                    {/* 3. SL cell */}
                    <td className="px-2.5 py-3 text-center text-xs font-mono font-medium text-muted-foreground">
                      {serial}
                    </td>

                    {/* Name */}
                    <td className="px-3 py-3 whitespace-nowrap">
                      <div className="flex flex-col gap-0.5 whitespace-nowrap">
                        <Link
                          href={`/admin/users/${row.id}`}
                          className="inline-flex min-h-6 items-center font-medium text-foreground hover:text-primary-text hover:underline transition-colors cursor-pointer whitespace-nowrap"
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
                      </div>
                    </td>

                    {/* Email */}
                    <td className="px-3 py-3 text-muted-foreground">
                      <span className="font-sans text-xs text-foreground">
                        {isPlaceholderEmail(row.email)
                          ? (row.username ? `${row.username}@mahadi.net` : "No email")
                          : row.email}
                      </span>
                    </td>

                    {/* Role */}
                    <td className="px-2.5 py-3">
                      <Badge tone={row.role === "admin" ? "primary" : "neutral"}>
                        {row.role}
                      </Badge>
                    </td>

                    {/* Status */}
                    <td className="px-2.5 py-3">
                      <Badge tone={row.active ? "good" : "bad"}>
                        {row.active ? "Active" : "Banned"}
                      </Badge>
                    </td>

                    {/* XP */}
                    <td className="px-2.5 py-3 font-mono font-medium">
                      {row.xp.toLocaleString()}
                    </td>

                    {/* Lessons */}
                    <td className="px-2.5 py-3 text-muted-foreground">{row.lessonsCompleted}</td>

                    {/* Accuracy */}
                    <td className="px-2.5 py-3 text-muted-foreground">{row.accuracy}%</td>

                    {/* Leaderboard toggle */}
                    <td className="px-3 py-3 whitespace-nowrap">
                      <AdminLeaderboardToggle
                        userId={row.id}
                        initialIncluded={row.showOnLeaderboard}
                        xp={row.xp}
                        userName={row.name ?? row.username ?? "Learner"}
                      />
                    </td>

                    {/* Last seen: twoLine format (11:40 AM +6 \n Sep 3, 2026) */}
                    <td className="px-3 py-3 text-xs text-muted-foreground whitespace-nowrap">
                      <ClientDate stamp={row.lastSeenAt} twoLine />
                    </td>

                    {/* 2 & 6: Action cells (View, Ban, Sign out, Edit ID, Edit Name, Delete with confirmation modals) */}
                    <AdminUserActions
                      userId={row.id}
                      name={row.name ?? row.username ?? "Learner"}
                      username={row.username}
                      active={row.active}
                      role={row.role}
                      forceNameChange={row.forceNameChange}
                      mode="cells"
                    />
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-5 rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          <p className="font-medium text-foreground">No learners found</p>
          <p className="mt-1 text-xs">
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
              className="mt-3 cursor-pointer"
            >
              Clear filters
            </Button>
          ) : null}
        </div>
      )}

      {/* Pagination summary */}
      {totalPages > 1 ? (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground">
          <span>
            Page {currentPage} of {totalPages} ({totalLearners.toLocaleString()} learners total)
          </span>
          <div className="flex gap-2">
            {currentPage > 1 ? (
              <Link
                href={`/admin/learners?page=${currentPage - 1}${search ? `&q=${encodeURIComponent(search)}` : ""}${sort.field ? `&sort=${sort.field}&order=${sort.order}` : ""}`}
                className="rounded border border-border px-3 py-1 font-medium hover:bg-muted cursor-pointer transition-colors"
              >
                Previous
              </Link>
            ) : null}
            {currentPage < totalPages ? (
              <Link
                href={`/admin/learners?page=${currentPage + 1}${search ? `&q=${encodeURIComponent(search)}` : ""}${sort.field ? `&sort=${sort.field}&order=${sort.order}` : ""}`}
                className="rounded border border-border px-3 py-1 font-medium hover:bg-muted cursor-pointer transition-colors"
              >
                Next
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </Card>
  );
}
