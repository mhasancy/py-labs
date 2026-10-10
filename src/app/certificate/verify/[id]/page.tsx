import { verifyCertificate } from "@/db/queries/certificates";
import { Card, PageHeader, ButtonLink } from "@/components/ui";
export const metadata={title:"Certificate verification",robots:{index:false,follow:false}};
export default async function VerifyPage({params}:{params:Promise<{id:string}>}) {
  const result=await verifyCertificate((await params).id);
  return (
    <div className="page-center slide-up">
      <div className="w-full max-w-xl space-y-6">
        <PageHeader
          title={result.valid ? "Certificate verified" : "Certificate is not valid"}
        />
        <Card className="space-y-4 p-6 sm:p-8 glass-card border border-primary-border">
          {"courseName" in result ? (
            <div className="space-y-3 text-sm">
              <p>
                <strong className="text-foreground">Recipient:</strong>{" "}
                <span className="text-muted-foreground">{result.recipientName}</span>
              </p>
              <p>
                <strong className="text-foreground">Course:</strong>{" "}
                <span className="text-muted-foreground">{result.courseName}</span>
              </p>
              <p>
                <strong className="text-foreground">Issued:</strong>{" "}
                <span className="text-muted-foreground">
                  {new Date(result.issuedAt).toISOString().slice(0, 10)}
                </span>
              </p>
              <p className="pt-2 border-t border-border text-xs text-muted-foreground leading-relaxed">
                {result.revoked
                  ? "This certificate has been revoked."
                  : "This record confirms course completion and an 80% server-scored final exam. It is not a proctored identity or skills qualification."}
              </p>
            </div>
          ) : (
            <p className="text-sm text-danger-text font-medium">No matching valid issuance record was found.</p>
          )}
          <ButtonLink href="/certificate/verify" variant="outline" className="w-full sm:w-auto">
            Check another certificate
          </ButtonLink>
        </Card>
      </div>
    </div>
  );
}
