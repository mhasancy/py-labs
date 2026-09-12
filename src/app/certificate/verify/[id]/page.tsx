import { verifyCertificate } from "@/db/queries/certificates";
import { Card, PageHeader, ButtonLink } from "@/components/ui";
export const metadata={title:"Certificate verification",robots:{index:false,follow:false}};
export default async function VerifyPage({params}:{params:Promise<{id:string}>}) {
  const result=await verifyCertificate((await params).id);
  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <PageHeader
        title={result.valid ? "Certificate verified" : "Certificate is not valid"}
      />
      <Card className="space-y-3 p-6">
        {"courseName" in result ? (
          <>
            <p>
              <strong>Recipient:</strong> {result.recipientName}
            </p>
            <p>
              <strong>Course:</strong> {result.courseName}
            </p>
            <p>
              <strong>Issued:</strong>{" "}
              {new Date(result.issuedAt).toISOString().slice(0, 10)}
            </p>
            <p>
              {result.revoked
                ? "This certificate has been revoked."
                : "This record confirms course completion and an 80% server-scored final exam. It is not a proctored identity or skills qualification."}
            </p>
          </>
        ) : (
          <p>No matching valid issuance record was found.</p>
        )}
        <ButtonLink href="/certificate/verify" variant="outline">
          Check another certificate
        </ButtonLink>
      </Card>
    </div>
  );
}
