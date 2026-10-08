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
      <div className="mx-auto grid w-full max-w-5xl gap-8 lg:grid-cols-[1fr_28rem] lg:items-center lg:gap-10">
        <div className="order-2 lg:order-1">
          <SignupBenefits variant="aside" />
        </div>
        <div className="order-1 lg:order-2">
          <AuthForm
            mode="signup"
            action={signUp}
            next={next}
            googleEnabled={googleEnabled()}
            turnstileSiteKey={turnstileSiteKey()}
            error={error}
          />
        </div>
      </div>
    </div>
  );
}
