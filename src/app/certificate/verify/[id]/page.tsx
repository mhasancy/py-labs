import type { Metadata } from "next";
import { Crumbs } from "@/components/crumbs";
import { FactList, PageHero } from "@/components/run-it";
import { CheckCircle2, ShieldAlert, XCircle } from "lucide-react";
import { verifyCertificate } from "@/db/queries/certificates";
import { ButtonLink } from "@/components/ui";
import { CopyCertificateLinkButton } from "@/components/copy-certificate-link-button";
import { certificateVerifyHref } from "@/lib/course-url";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Certificate verification", robots: { index: false, follow: false } };

export default async function VerifyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await verifyCertificate(id);
  const found = "courseName" in result;
  const status = result.valid ? "Valid" : found && result.revoked ? "Revoked" : "Not found";
  const Icon = result.valid ? CheckCircle2 : found && result.revoked ? ShieldAlert : XCircle;

  return (
    <div className="page-stack">
    <PageHero
      id="verify-title"
      ledeSize="lede"
      crumbs={<Crumbs items={[{ label: "Certificates", href: "/certificates" }, { label: "Verify" }]} />}
      eyebrow={
        <span className={cn("flex items-center gap-2 text-base font-semibold", result.valid ? "text-success-text" : "text-danger-text")}>
          <Icon size={18} aria-hidden="true" /> {status}
        </span>
      }
      title={result.valid ? "Certificate verified" : "Certificate is not valid"}
      lede={
        <>
          {found ? null : <p className="font-semibold">No matching valid issuance record was found.</p>}
          <p>
            A PyLabs certificate confirms course completion and an 80% server-scored final exam. It is not a proctored identity or
            skills qualification.
          </p>
        </>
      }
      actions={
        <>
          {result.valid ? <CopyCertificateLinkButton path={certificateVerifyHref(id)} /> : null}
          <ButtonLink href="/certificate/verify" variant="outline">
            Check another certificate
          </ButtonLink>
        </>
      }
      panel={
        found ? (
          <>
            <FactList
              facts={[
                { label: "Recipient", value: result.recipientName },
                { label: "Course", value: result.courseName },
                { label: "Issued", value: new Date(result.issuedAt).toISOString().slice(0, 10) },
              ]}
            />
            {result.revoked ? <p className="pt-3 text-base text-danger-text">This certificate has been revoked.</p> : null}
          </>
        ) : undefined
      }
    />
    </div>
  );
}
