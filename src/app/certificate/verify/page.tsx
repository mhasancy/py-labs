import { redirect } from "next/navigation";
import { Button, Card, PageHeader } from "@/components/ui";
export const metadata={title:"Verify a certificate",robots:{index:false,follow:false}};
export default async function VerifyLookup({searchParams}:{searchParams:Promise<{id?:string}>}) {
  const {id}=await searchParams;
  if(id&&/^[0-9a-f-]{36}$/i.test(id)) redirect(`/certificate/verify/${id}`);
  return (
    <div className="page-center slide-up">
      <div className="w-full max-w-xl space-y-6">
        <PageHeader
          title="Verify a certificate"
          lead="Enter the verification ID printed on a PyLabs certificate."
        />
        <Card className="p-6 glass-card border border-primary-border">
          <form method="get" className="space-y-4">
            <div>
              <label htmlFor="certificate-id" className="block text-sm font-medium mb-1.5">
                Certificate verification ID
              </label>
              <input
                id="certificate-id"
                name="id"
                required
                maxLength={36}
                pattern="[0-9a-fA-F-]{36}"
                placeholder="e.g. 12345678-1234-1234-1234-123456789abc"
                className="w-full rounded-lg border border-border bg-popover p-3 text-sm focus:outline-hidden focus:ring-2 focus:ring-primary-border font-mono"
              />
            </div>
            <Button type="submit" className="w-full">Verify certificate</Button>
          </form>
          {id ? (
            <p role="alert" className="mt-3 text-sm text-danger-text">
              Enter a valid verification ID.
            </p>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
