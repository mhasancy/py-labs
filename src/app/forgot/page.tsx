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
    <div className="page-center slide-up">
      <div className="mx-auto grid w-full max-w-5xl gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
        <div className="w-full lg:col-span-6 lg:col-start-7 lg:row-start-1">
          <ForgotForm />
        </div>
        {/* After the form in the DOM so the form's h1 comes first; shown on the left from lg. */}
        <div className="lg:col-span-6 lg:col-start-1 lg:row-start-1">
          <RecoverAside />
        </div>
      </div>
    </div>
  );
}
