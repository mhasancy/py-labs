"use client";

import { useId, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { AdminLeaderboardToggle } from "@/components/admin-leaderboard-toggle";
import { AdminUserActions } from "@/components/admin-user-actions";
import { ClientDate } from "@/components/client-date";
import { UserHandle } from "@/components/user-handle";
import { Badge, Button, Input } from "@/components/ui";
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
        className="group inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-sm font-medium select-none hover:text-foreground"
        title={`Sort by ${label}`}
      >
        <span>{label}</span>
        <span className="shrink-0 text-muted-foreground group-hover:text-foreground">
          {isActive ? (
            sort.order === "asc" ? (
              <ArrowUp size={14} className="text-foreground" aria-hidden="true" />
            ) : (
              <ArrowDown size={14} className="text-foreground" aria-hidden="true" />
            )
          ) : (
            <ArrowUpDown size={14} className="opacity-40 group-hover:opacity-100" aria-hidden="true" />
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
    <section className="min-w-0" aria-labelledby="admin-directory-title">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <h2 id="admin-directory-title" className="text-xl font-bold tracking-tight" aria-live="polite">
          {filteredUsers.length}{" "}
          {filteredUsers.length !== initialUsers.length
            ? `of ${totalLearners} learners`
            : filteredUsers.length === 1
              ? "learner"
              : "learners"}
        </h2>

        {/* Filters the loaded page as you type, so there is no search button. */}
        <div className="relative w-full lg:w-96">
          <label htmlFor={searchId} className="sr-only">
            Search name, username or email
          </label>
          <Search
            size={18}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id={searchId}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name, username or email"
            className="pr-11 pl-10"
            data-testid="input-user-search"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute top-1/2 right-1 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
              title="Clear search"
              aria-label="Clear search"
            >
              <X size={16} />
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <FilterGroup
          label="Role"
          value={roleFilter}
          onChange={setRoleFilter}
          options={[
            ["all", "All roles"],
            ["learner", "Learners"],
            ["admin", "Admins"],
          ]}
        />
        <FilterGroup
          label="Status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            ["all", "Any status"],
            ["active", "Active"],
            ["banned", "Banned"],
          ]}
        />
        <FilterGroup
          label="Leaderboard"
          value={leaderboardFilter}
          onChange={setLeaderboardFilter}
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
        <div className="mt-4 overflow-x-auto">
          <table className="data-table" data-dense="">
            <thead>
              <tr>
                <th scope="col">SL</th>
                <SortHeader field="name" label="Name" className="row-head" sort={sort} isHydrated={isHydrated} onSort={handleSort} />
                <th scope="col">Email</th>
                <th scope="col">Role</th>
                <SortHeader field="status" label="Status" sort={sort} isHydrated={isHydrated} onSort={handleSort} />
                <SortHeader field="xp" label="XP" sort={sort} isHydrated={isHydrated} onSort={handleSort} />
                <SortHeader field="lessons" label="Lessons" sort={sort} isHydrated={isHydrated} onSort={handleSort} />
                <SortHeader field="accuracy" label="Accuracy" sort={sort} isHydrated={isHydrated} onSort={handleSort} />
                <SortHeader field="leaderboard" label="Leaderboard" sort={sort} isHydrated={isHydrated} onSort={handleSort} />
                <SortHeader field="lastSeen" label="Last seen" sort={sort} isHydrated={isHydrated} onSort={handleSort} />
                <th scope="col">View</th>
                <th scope="col">Ban</th>
                <th scope="col">Sign out</th>
                <th scope="col">Edit ID</th>
                <th scope="col">Edit name</th>
                <th scope="col">Delete</th>
              </tr>
            </thead>
            <tbody>
              {sortedUsers.map((row, index) => {
                const serial = (currentPage - 1) * 25 + index + 1;
                return (
                  <tr
                    key={row.id}
                    data-testid={`row-admin-user-${row.id}`}
                  >
                    {/* 3. SL cell */}
                    <td className="text-muted-foreground tabular-nums">
                      {serial}
                    </td>

                    {/* Name */}
                    <td className="row-head whitespace-nowrap">
                      <div className="flex flex-col whitespace-nowrap">
                        <Link
                          href={`/admin/users/${row.id}`}
                          className="inline-flex min-h-6 items-center font-semibold whitespace-nowrap text-foreground hover:underline hover:underline-offset-4"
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
                    <td className="text-muted-foreground">
                      <span className="block max-w-48 truncate">
                        {isPlaceholderEmail(row.email)
                          ? (row.username ? `${row.username}@mahadi.net` : "No email")
                          : row.email}
                      </span>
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
                    <td className="font-semibold tabular-nums">
                      {row.xp.toLocaleString()}
                    </td>

                    {/* Lessons */}
                    <td className="tabular-nums">{row.lessonsCompleted}</td>

                    {/* Accuracy */}
                    <td className="tabular-nums">{row.accuracy}%</td>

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
        <div className="scope mt-6 space-y-2 py-2">
          <p className="text-xl font-bold tracking-tight">No learners found</p>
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
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
          <span>
            Page {currentPage} of {totalPages} ({totalLearners.toLocaleString()} learners total)
          </span>
          <div className="flex gap-2">
            {currentPage > 1 ? (
              <Link
                href={`/admin/learners?page=${currentPage - 1}${search ? `&q=${encodeURIComponent(search)}` : ""}${sort.field ? `&sort=${sort.field}&order=${sort.order}` : ""}`}
                className="press inline-flex min-h-10 items-center rounded-md border border-border px-4 font-medium text-foreground hover:bg-muted"
              >
                Previous
              </Link>
            ) : null}
            {currentPage < totalPages ? (
              <Link
                href={`/admin/learners?page=${currentPage + 1}${search ? `&q=${encodeURIComponent(search)}` : ""}${sort.field ? `&sort=${sort.field}&order=${sort.order}` : ""}`}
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
