import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";
import { SignupBenefits } from "@/components/signup-benefits";
import { signUp } from "@/app/actions/auth";
import { currentUser } from "@/lib/session";
import { googleEnabled } from "@/lib/google";
import { safeInternalDestination } from "@/lib/auth-navigation";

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
    // The form leads on narrow screens and sits on the right on wide ones, so
    // the reasons to bother reading it come first in the visual order without
    // ever pushing the form below the fold on a phone.
    <div className="auth-page mx-auto grid max-w-5xl gap-8 py-0 lg:grid-cols-[1fr_28rem] lg:items-stretch lg:gap-10 slide-up">
      <div className="order-2 lg:order-1 lg:h-full">
        <SignupBenefits variant="aside" />
      </div>
      <div className="order-1 lg:order-2">
        <AuthForm
          mode="signup"
          action={signUp}
          next={next}
          googleEnabled={googleEnabled()}
          error={error}
        />
      </div>
    </div>
  );
}
