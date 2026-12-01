import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Button, inputClass } from "@/components/ui";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Verify a certificate", robots: { index: false, follow: false } };

export default async function VerifyLookup({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  if (id && /^[0-9a-f-]{36}$/i.test(id)) redirect(`/certificate/verify/${id}`);
  return (
    <div className="page-gate">
      <div className="gate-form">
        <div className="space-y-block">
          <div className="space-y-2">
            <h1 id="verify-title" className="text-page">
              Verify a certificate
            </h1>
            <p className="text-base text-muted-foreground">Enter the verification ID printed on a PyLabs certificate.</p>
          </div>
          <form method="get" className="space-y-4">
            <div>
              <label htmlFor="certificate-id" className="mb-1.5 block text-sm font-medium">
                Certificate verification ID
              </label>
              <input
                id="certificate-id"
                name="id"
                required
                maxLength={36}
                pattern="[0-9a-fA-F-]{36}"
                placeholder="e.g. 12345678-1234-1234-1234-123456789abc"
                aria-describedby={id ? "certificate-id-error" : undefined}
                className={cn(inputClass, "font-mono")}
              />
            </div>
            <Button type="submit" size="lg" className="w-full">
              Verify certificate
            </Button>
          </form>
          {id ? (
            <p id="certificate-id-error" role="alert" className="text-base text-danger-text">
              Enter a valid verification ID.
            </p>
          ) : null}
        </div>
      </div>
      <div className="gate-side field">
        <div className="flex h-full flex-col justify-center gap-group">
          <p className="max-w-xl text-headline text-balance">A name, a course and a date. Nothing else.</p>
          <p className="max-w-lg text-lede">
            The lookup shows the recipient, the course and the issue date. A PyLabs certificate confirms course completion and an 80%
            server-scored final exam. It is not a proctored identity or skills qualification.
          </p>
        </div>
      </div>
    </div>
  );
}
