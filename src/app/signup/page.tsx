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
    redirect(safeInternalDestination(next, "/account"));
  }

  return (
    <div className="page-center slide-up">
      <div className="mx-auto grid w-full max-w-5xl gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
        <div className="lg:col-span-6 lg:col-start-7 lg:row-start-1">
          <AuthForm
            mode="signup"
            action={signUp}
            next={next}
            googleEnabled={googleEnabled()}
            turnstileSiteKey={turnstileSiteKey()}
            error={error}
          />
        </div>
        {/* After the form in the DOM so the form's h1 comes first; shown on the left from lg. */}
        <div className="lg:col-span-6 lg:col-start-1 lg:row-start-1">
          <SignupBenefits variant="aside" />
        </div>
      </div>
    </div>
  );
}
