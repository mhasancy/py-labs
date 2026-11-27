import { withApiContext } from "@/lib/api-context";
import { createLogger } from "@/lib/logging";
import { verifyCertificate } from "@/db/queries/certificates";
const handleGET = async function GET(_request:Request,{params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  try {
    const result=await verifyCertificate(id);
    return Response.json(result,{status:"courseName" in result?200:404,headers:{"Cache-Control":"no-store","X-Robots-Tag":"noindex, nofollow"}});
  } catch { createLogger().error("certificate.verify_failed", {component:"certificate"});return Response.json({error:"Verification temporarily unavailable"},{status:503,headers:{"Cache-Control":"no-store"}}); }
};

export const GET = withApiContext("/api/certificate/verify/[id]", handleGET);
