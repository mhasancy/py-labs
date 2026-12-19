import type { Metadata } from "next";
import { cache } from "react";
import { Crumbs } from "@/components/crumbs";
import { FactList, PageHero } from "@/components/run-it";
import { CheckCircle2, ShieldAlert, XCircle } from "lucide-react";
import { verifyCertificate } from "@/db/queries/certificates";
import { ButtonLink } from "@/components/ui";
import { CopyCertificateLinkButton } from "@/components/copy-certificate-link-button";
import { certificateVerifyHref } from "@/lib/course-url";
import { canonicalUrl } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { certificateDate } from "@/lib/date";

type Params = { params: Promise<{ id: string }> };

// Metadata and the page read the same row once per request.
const verify = cache(verifyCertificate);

/**
 * A shared verify link shows a preview (WI-24). The preview repeats only what
 * this public page already shows for a valid certificate: course, recipient
 * name as issued, and issue date. Invalid, revoked and unknown ids get no
 * preview text beyond the page title. The page stays out of search results.
 */
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const base: Metadata = { title: "Certificate verification", robots: { index: false, follow: false } };
  const { id } = await params;
  const result = await verify(id);
  if (!result.valid || !("courseName" in result)) return base;
  const title = `${result.courseName} certificate`;
  const description = `${result.recipientName} completed ${result.courseName} on PyLabs. Issued ${new Date(result.issuedAt).toISOString().slice(0, 10)}.`;
  const url = canonicalUrl(certificateVerifyHref(id));
  return {
    ...base,
    title,
    description,
    openGraph: { type: "website", siteName: "PyLabs", url, title, description },
    twitter: { card: "summary", title, description },
  };
}

export default async function VerifyPage({ params }: Params) {
  const { id } = await params;
  const result = await verify(id);
  const found = "courseName" in result;
  const status = result.valid ? "Valid" : found && result.revoked ? "Revoked" : "Not found";
  const Icon = result.valid ? CheckCircle2 : found && result.revoked ? ShieldAlert : XCircle;

  return (
    <div className="page-stack">
    <PageHero
      id="verify-title"
      ledeSize="lede"
      crumbs={<Crumbs items={[{ label: "Verify a certificate", href: "/certificate/verify" }, { label: "Result" }]} />}
      eyebrow={
        <span className={cn("flex items-center gap-2 text-base font-semibold", result.valid ? "text-success-text" : "text-danger-text")}>
          <Icon aria-hidden="true" className="size-5" /> {status}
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
                { label: "Issued", value: certificateDate(result.issuedAt) },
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
