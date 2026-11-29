import type { Metadata } from "next";
import { CheckCircle2, ShieldAlert, XCircle } from "lucide-react";
import { verifyCertificate } from "@/db/queries/certificates";
import { ButtonLink } from "@/components/ui";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Certificate verification", robots: { index: false, follow: false } };

export default async function VerifyPage({ params }: { params: Promise<{ id: string }> }) {
  const result = await verifyCertificate((await params).id);
  const found = "courseName" in result;
  const status = result.valid ? "Valid" : found && result.revoked ? "Revoked" : "Not found";
  const Icon = result.valid ? CheckCircle2 : found && result.revoked ? ShieldAlert : XCircle;

  return (
    <div className="page-center">
      <div className="grid gap-x-16 gap-y-8 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-7">
          <p className={cn("flex items-center gap-2 text-base font-semibold", result.valid ? "text-success-text" : "text-danger-text")}>
            <Icon size={18} aria-hidden="true" /> {status}
          </p>
          <h1 id="verify-title" className="mt-2 text-headline">
            {result.valid ? "Certificate verified" : "Certificate is not valid"}
          </h1>
          <p className="mt-4 max-w-2xl text-lede text-muted-foreground">
            A PyLabs certificate confirms course completion and an 80% server-scored final exam. It is not a proctored identity or
            skills qualification.
          </p>
          <ButtonLink href="/certificate/verify" variant="outline" className="mt-6">
            Check another certificate
          </ButtonLink>
        </div>
        <div className="lg:col-span-5">
          {found ? (
            <>
              <dl className="border-b border-border-subtle text-lg">
                <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-t border-border-subtle py-3">
                  <dt className="text-muted-foreground">Recipient</dt>
                  <dd className="font-bold">{result.recipientName}</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-t border-border-subtle py-3">
                  <dt className="text-muted-foreground">Course</dt>
                  <dd className="font-bold">{result.courseName}</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-t border-border-subtle py-3">
                  <dt className="text-muted-foreground">Issued</dt>
                  <dd className="font-bold tabular-nums">{new Date(result.issuedAt).toISOString().slice(0, 10)}</dd>
                </div>
              </dl>
              {result.revoked ? <p className="pt-3 text-base text-danger-text">This certificate has been revoked.</p> : null}
            </>
          ) : (
            <p className="scope py-1 text-lg font-semibold text-danger-text">No matching valid issuance record was found.</p>
          )}
        </div>
      </div>
    </div>
  );
}
