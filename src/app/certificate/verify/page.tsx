import { redirect } from "next/navigation";
import { Button, Card, PageHeader } from "@/components/ui";
export const metadata={title:"Verify a certificate",robots:{index:false,follow:false}};
export default async function VerifyLookup({searchParams}:{searchParams:Promise<{id?:string}>}) {
  const {id}=await searchParams;
  if(id&&/^[0-9a-f-]{36}$/i.test(id)) redirect(`/certificate/verify/${id}`);
  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <PageHeader
        title="Verify a certificate"
        lead="Enter the verification ID printed on a PyLabs certificate."
      />
      <Card className="p-6">
        <form method="get" className="space-y-3">
          <label htmlFor="certificate-id" className="block font-medium">
            Certificate verification ID
          </label>
          <input
            id="certificate-id"
            name="id"
            required
            maxLength={36}
            pattern="[0-9a-fA-F-]{36}"
            className="w-full rounded border border-border bg-card p-3"
          />
          <Button type="submit">Verify certificate</Button>
        </form>
        {id ? (
          <p role="alert" className="mt-3">
            Enter a valid verification ID.
          </p>
        ) : null}
      </Card>
    </div>
  );
}
