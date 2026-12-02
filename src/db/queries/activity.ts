/** Lean activity log writer, kept apart from learning.ts so auth paths do not import the course bundle. */
import "server-only";
import { getDb } from "@/db/client";
import { activity } from "@/db/schema";
import { now } from "./shared";

export async function logActivity(
  userId: number | null,
  kind: string,
  detail = "",
): Promise<void> {
  await (await getDb()).insert(activity).values({ userId, kind, detail, createdAt: now() }).run();
}
