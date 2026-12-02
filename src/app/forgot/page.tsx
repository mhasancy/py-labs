import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RecoverAside } from "@/components/auth-aside";
import { ForgotForm } from "@/components/forgot-form";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Recover your ID" };

export default async function ForgotPage() {
  // A signed-in member does not need recovery; their password is changeable
  // from Account without any code.
  if (await currentUser()) redirect("/account");

  return (
    <div className="page-gate">
      <div className="gate-form">
        <ForgotForm />
      </div>
      {/* After the form in the DOM so the form's h1 comes first; the left half from lg. */}
      <div className="gate-side field">
        <RecoverAside />
      </div>
    </div>
  );
}
