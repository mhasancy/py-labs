/** Primary-only identity lookup shared by account and session domains. */
import "server-only";
import { getDb } from "@/db/client";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import type { User } from "@/lib/scoring";

export async function getUserById(id: number): Promise<User | undefined> {
  return await (await getDb()).select().from(users).where(eq(users.id, id)).get();
}
