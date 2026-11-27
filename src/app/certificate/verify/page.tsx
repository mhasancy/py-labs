import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { Button, inputClass } from "@/components/ui";
import { PageHero, Window } from "@/components/run-it";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Verify a certificate", robots: { index: false, follow: false } };

export default async function VerifyLookup({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  if (id && /^[0-9a-f-]{36}$/i.test(id)) redirect(`/certificate/verify/${id}`);
  return (
    <div className="mx-auto max-w-5xl">
      <PageHero
        id="verify-title"
        eyebrow="Certificate lookup"
        title="Verify a certificate"
        lede="Enter the verification ID printed on a PyLabs certificate. The lookup shows the recipient, the course and the issue date, nothing else."
        panel={
          <Window label="verify" status={<ShieldCheck size={14} className="text-primary-text" aria-hidden="true" />} tone="primary">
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
              <Button type="submit" className="press w-full rounded-full">
                Verify certificate
              </Button>
            </form>
            {id ? (
              <p id="certificate-id-error" role="alert" className="mt-3 text-sm text-danger-text">
                Enter a valid verification ID.
              </p>
            ) : null}
          </Window>
        }
      />
    </div>
  );
}
