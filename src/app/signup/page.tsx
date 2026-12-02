import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";
import { SignupBenefits } from "@/components/signup-benefits";
import { signUp } from "@/app/actions/auth";
import { currentUser } from "@/lib/session";
import { googleEnabled } from "@/lib/google";
import { safeInternalDestination } from "@/lib/auth-navigation";
import { turnstileSiteKey } from "@/lib/turnstile";

export const metadata: Metadata = {
  title: "Create your ID",
  description:
    "Create a free PyLabs ID with a username and a password. No email address, no card, and your lessons, marks, streak and notes are saved.",
};

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  if (await currentUser()) {
    redirect(safeInternalDestination(next, "/dashboard"));
  }

  return (
    <div className="page-gate">
      <div className="gate-form">
        <AuthForm
          mode="signup"
          action={signUp}
          next={next}
          googleEnabled={googleEnabled()}
          turnstileSiteKey={turnstileSiteKey()}
          error={error}
        />
      </div>
      {/* After the form in the DOM so the form's h1 comes first; the left half from lg. */}
      <div className="gate-side field">
        <SignupBenefits variant="aside" />
      </div>
    </div>
  );
}
