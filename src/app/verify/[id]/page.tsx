import type { Metadata } from "next";
import { AlertCircle, CheckCircle2, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/logo";
import { ButtonLink, Card, PageHeader } from "@/components/ui";
import { formatDateTime } from "@/lib/date";
import { getCertificateIssuance } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Verify Certificate",
  description: "Official PyLabs credential verification page.",
};

export default async function VerifyCertificatePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const cert = await getCertificateIssuance(id);

  if (!cert) {
    return (
      <div className="mx-auto max-w-2xl space-y-6 py-10">
        <Card className="border-red-500/30 bg-red-500/5 p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-500/10 text-red-400">
            <AlertCircle size={32} />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight">
            Certificate Not Found
          </h1>
          <p className="mt-2 text-sm text-muted-fg">
            No credential matching ID <span className="font-mono text-foreground font-medium">{id}</span> was found in the PyLabs registry.
          </p>
          <div className="mt-6 flex justify-center">
            <ButtonLink href="/course" variant="outline" size="sm">
              Explore PyLabs Course
            </ButtonLink>
          </div>
        </Card>
      </div>
    );
  }

  const isRevoked = Boolean(cert.revokedAt);

  return (
    <div className="mx-auto max-w-3xl space-y-8 py-6">
      <PageHeader
        eyebrow="Credential Verification"
        title="Official Certificate of Completion"
        lead="Authoritative record stored in the PyLabs tamper-evident registry."
      />

      <Card className="overflow-hidden border-2 border-primary/30 p-6 sm:p-10 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/80 pb-6">
          <div className="flex items-center gap-3">
            <Logo size={42} />
            <div>
              <p className="text-xs font-bold tracking-widest text-primary uppercase">
                PyLabs Registry
              </p>
              <p className="text-sm text-muted-fg">Credential Verification</p>
            </div>
          </div>
          <div>
            {isRevoked ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/10 px-3 py-1 text-xs font-semibold text-red-400 border border-red-500/20">
                <AlertCircle size={14} /> Revoked Credential
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400 border border-emerald-500/20">
                <ShieldCheck size={14} /> Active & Verified
              </span>
            )}
          </div>
        </div>

        {isRevoked ? (
          <div className="mt-6 rounded-lg bg-red-500/10 p-4 text-sm text-red-300 border border-red-500/20">
            <strong>Notice:</strong> This certificate was revoked on{" "}
            {cert.revokedAt ? formatDateTime(cert.revokedAt) : "N/A"} and is no longer recognized as valid.
          </div>
        ) : null}

        <div className="mt-8 text-center sm:text-left">
          <p className="text-xs font-semibold tracking-wider text-muted-fg uppercase">
            Learner Name
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl text-foreground">
            {cert.userName}
          </h2>

          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold tracking-wider text-muted-fg uppercase">
                Course Completed
              </p>
              <p className="mt-1 text-base font-semibold text-foreground">
                PyLabs Foundations | Python from Scratch
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold tracking-wider text-muted-fg uppercase">
                Certificate ID
              </p>
              <p className="mt-1 font-mono text-sm font-semibold text-primary">
                {cert.id}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold tracking-wider text-muted-fg uppercase">
                Date of Issuance
              </p>
              <p className="mt-1 text-sm font-medium text-foreground">
                {formatDateTime(cert.issuedAt)}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold tracking-wider text-muted-fg uppercase">
                Final Exam Performance
              </p>
              <p className="mt-1 text-sm font-medium text-foreground">
                <span className="text-emerald-400 font-semibold">{cert.finalScore}%</span> (Required: {cert.passingScore}%)
              </p>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-border/80 pt-6 text-xs text-muted-fg">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 size={15} className="text-emerald-400" />
            Cryptographically logged in Cloudflare D1 distributed database
          </div>
          <ButtonLink href="/course" variant="ghost" size="sm">
            Learn with PyLabs &rarr;
          </ButtonLink>
        </div>
      </Card>
    </div>
  );
}
