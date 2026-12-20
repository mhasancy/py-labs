"use client";

import { OnIntent } from "@/components/on-intent";
import { MoreTrigger, ProfileTrigger, type ProfileMenuUser } from "./menu-triggers";
import { GUIDE_NAV, MORE_NAV } from "./nav-items";
import { useAnyNavActive } from "./nav-link";

const loadMore = () => import("./menu-panels").then((module) => module.MoreMenu);
const loadProfile = () => import("./menu-panels").then((module) => module.ProfileMenu);

/** The header's "Practice and reference" menu (gate G5): three groups of MORE_NAV items, then the Guide. */
export function MoreMenu({ latestUpdate }: { latestUpdate?: string }) {
  const active = useAnyNavActive([...MORE_NAV, GUIDE_NAV]);
  return (
    <OnIntent load={loadMore} props={{ latestUpdate }}>
      <MoreTrigger active={active} />
    </OnIntent>
  );
}

/** The profile menu: Dashboard, XP, Certificates, Account, Files, then the extras and Sign out. */
export function ProfileMenu({ user }: { user: ProfileMenuUser }) {
  return (
    <OnIntent load={loadProfile} props={{ user }}>
      <ProfileTrigger user={user} />
    </OnIntent>
  );
}
