import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ForgotForm } from "@/components/forgot-form";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Recover your ID" };

export default async function ForgotPage() {
  // A signed-in member does not need recovery; their password is changeable
  // from Account without any code.
  if (await currentUser()) redirect("/account");

  return (
    <div className="page-center slide-up">
      <div className="w-full max-w-md">
        <ForgotForm />
      </div>
    </div>
  );
}
