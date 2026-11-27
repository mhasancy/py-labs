import type { Metadata } from "next";
import { CheckCircle2, ShieldAlert, XCircle } from "lucide-react";
import { verifyCertificate } from "@/db/queries/certificates";
import { ButtonLink } from "@/components/ui";
import { PageHero, Window } from "@/components/run-it";

export const metadata: Metadata = { title: "Certificate verification", robots: { index: false, follow: false } };

export default async function VerifyPage({ params }: { params: Promise<{ id: string }> }) {
  const result = await verifyCertificate((await params).id);
  const found = "courseName" in result;
  const status = result.valid ? (
    <span className="flex items-center gap-1.5 text-success-text">
      <CheckCircle2 size={14} aria-hidden="true" /> valid
    </span>
  ) : found && result.revoked ? (
    <span className="flex items-center gap-1.5 text-danger-text">
      <ShieldAlert size={14} aria-hidden="true" /> revoked
    </span>
  ) : (
    <span className="flex items-center gap-1.5 text-danger-text">
      <XCircle size={14} aria-hidden="true" /> not found
    </span>
  );

  return (
    <div className="mx-auto max-w-5xl">
      <PageHero
        id="verify-title"
        eyebrow="Certificate lookup"
        title={result.valid ? "Certificate verified" : "Certificate is not valid"}
        lede="A PyLabs certificate confirms course completion and an 80% server-scored final exam. It is not a proctored identity or skills qualification."
        actions={
          <ButtonLink href="/certificate/verify" variant="outline" className="press rounded-full">
            Check another certificate
          </ButtonLink>
        }
        panel={
          <Window label="issuance record" status={status} tone={result.valid ? "primary" : "neutral"}>
            {found ? (
              <div className="space-y-4 text-sm">
                <dl className="space-y-3">
                  <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
                    <dt className="text-muted-foreground">Recipient</dt>
                    <dd className="font-medium text-foreground">{result.recipientName}</dd>
                  </div>
                  <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
                    <dt className="text-muted-foreground">Course</dt>
                    <dd className="font-medium text-foreground">{result.courseName}</dd>
                  </div>
                  <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
                    <dt className="text-muted-foreground">Issued</dt>
                    <dd className="font-mono font-medium tabular-nums text-foreground">
                      {new Date(result.issuedAt).toISOString().slice(0, 10)}
                    </dd>
                  </div>
                </dl>
                <p className="border-t border-border-subtle pt-3 text-xs leading-relaxed text-muted-foreground">
                  {result.revoked
                    ? "This certificate has been revoked."
                    : "This record confirms course completion and an 80% server-scored final exam. It is not a proctored identity or skills qualification."}
                </p>
              </div>
            ) : (
              <p className="text-sm font-medium text-danger-text">No matching valid issuance record was found.</p>
            )}
          </Window>
        }
      />
    </div>
  );
}
