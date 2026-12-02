"use server";

/**
 * Sign-out lives apart from actions/auth.ts on purpose: the shared nav (every
 * page) imports it, and actions/auth.ts pulls in the whole course bundle. Keep
 * this module's imports minimal.
 */
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { endSession } from "@/lib/session";

export async function signOut(): Promise<void> {
  const store = await cookies();
  store.delete("pylabs_require_password_upgrade");
  await endSession();
  revalidatePath("/", "layout");
  redirect("/");
}
