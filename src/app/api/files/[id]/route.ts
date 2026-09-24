import { createHash } from "node:crypto";
import { withApiContext } from "@/lib/api-context";
import { createLogger } from "@/lib/logging";
import { NextResponse } from "next/server";
import { canDownloadFile, getFile } from "@/db/queries/files";
import { currentUser } from "@/lib/session";
import { readObject, type ObjectRange } from "@/lib/storage";
import { recordStorageRead } from "@/lib/storage-accounting";
import { enforceRateLimit } from "@/lib/rate-limit";

// Types a browser can render as a script-capable document. Downloads are
// already attachments with nosniff; serving these as opaque bytes means no
// client can render one in the app origin.
const ACTIVE_TYPES = new Set(["text/html", "application/xhtml+xml", "image/svg+xml"]);

const handleGET = async function GET(request: Request, {params}: {params:Promise<{id:string}>}) {
 const user=await currentUser();
 if(!user) return new NextResponse("Sign in to download files.",{status:401});
 if(!await enforceRateLimit("files",String(user.id))) return new NextResponse("Too many downloads. Please try again later.",{status:429});
 const {id}=await params; const fileId=Number(id);
 if(!Number.isSafeInteger(fileId)||fileId<1) return new NextResponse("Not found",{status:404});
 const file=await getFile(fileId);
 if(!file||file.quarantined||!await canDownloadFile(file,user)) return new NextResponse("Not found",{status:404});
 // A digest of the immutable object key, so the validator never reveals the key itself.
 const etag=`"${createHash("sha256").update(file.storageKey).digest("base64url").slice(0,32)}"`;
 const contentType=ACTIVE_TYPES.has(file.mimeType.split(";")[0].trim().toLowerCase())?"application/octet-stream":file.mimeType;
 const headers:Record<string,string>={"Content-Type":contentType,"Content-Disposition":`attachment; filename="${file.name.replace(/[^\x20-\x7e]|["\\]/g,"_")}"; filename*=UTF-8''${encodeURIComponent(file.name)}`,"X-Content-Type-Options":"nosniff","Cache-Control":"private, no-store","Accept-Ranges":"bytes",ETag:etag};
 if(request.headers.get("if-none-match")?.split(/\s*,\s*/).includes(etag)) return new NextResponse(null,{status:304,headers});
 let range:ObjectRange|undefined;
 const rawRange=request.headers.get("range");
 if(rawRange && (!request.headers.get("if-range") || request.headers.get("if-range")===etag)) {
  const match=/^bytes=(\d*)-(\d*)$/.exec(rawRange);
  if(!match || (!match[1]&&!match[2])) return new NextResponse(null,{status:416,headers:{...headers,"Content-Range":`bytes */${file.size}`}});
  const start=match[1]?Number(match[1]):Math.max(0,file.size-Number(match[2]));
  const end=match[1]&&match[2]?Math.min(Number(match[2]),file.size-1):file.size-1;
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>end||start>=file.size) return new NextResponse(null,{status:416,headers:{...headers,"Content-Range":`bytes */${file.size}`}});
  range={offset:start,length:end-start+1}; headers["Content-Range"]=`bytes ${start}-${end}/${file.size}`;
 }
 try {
  await recordStorageRead();
  const object=await readObject(file.storageKey,range);
  if(!object) return new NextResponse("That file is no longer on storage.",{status:410,headers});
  headers["Content-Length"]=String(range?.length??file.size);
  return new NextResponse(object.body,{status:range?206:200,headers});
 } catch { createLogger().error("storage.download_failed", {component:"r2"}); return new NextResponse("Storage temporarily unavailable",{status:503,headers}); }
};

export const GET = withApiContext("/api/files/[id]", handleGET);
