import { withApiContext } from "@/lib/api-context";
import { NextResponse } from "next/server";
import { currentUser } from "@/lib/session";
import { admitAndSaveFile } from "@/lib/storage-accounting";
import { awardOneTimeReward } from "@/lib/xp/service";
import { ONE_TIME_REWARDS } from "@/lib/xp/contracts";
import { enforceRateLimit } from "@/lib/rate-limit";

const handlePOST = async function POST(request: Request) {
  const response = (
    body: { ok: boolean; message: string; xpAwarded?: number },
    status: number,
  ) =>
    NextResponse.json(body, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  // Cookie-authenticated uploads require an exact Origin; never trust forwarded host headers.
  const expectedOrigin = new URL(
    process.env.NEXT_PUBLIC_APP_URL || request.url,
  ).origin;
  if (request.headers.get("origin") !== expectedOrigin)
    return response({ ok: false, message: "Upload origin is not permitted." }, 403);
  const user = await currentUser();
  if (!user) return response({ ok: false, message: "Sign in to upload files." }, 401);
  if (!(await enforceRateLimit("files", String(user.id))))
    return response({ ok: false, message: "Too many uploads. Please try again later." }, 429);
  const rawLength = request.headers.get("content-length") ?? "";
  if (!/^\d+$/.test(rawLength))
    return response({ ok: false, message: "Upload requires an explicit content length." }, 411);
  const size = Number(rawLength);
  if (!request.body)
    return response({ ok: false, message: "Upload body is required." }, 400);

  let rawName: string;
  try {
    rawName = decodeURIComponent(request.headers.get("x-file-name") ?? "");
  } catch {
    return response({ ok: false, message: "Invalid filename." }, 400);
  }

  const admission = await admitAndSaveFile({
    userId: user.id,
    rawName,
    size,
    body: request.body,
  });

  if (!admission.ok) {
    return response({ ok: false, message: admission.message }, admission.status);
  }

  let xpAwarded = 0;
  try {
    const reward = await awardOneTimeReward(
      user.id,
      ONE_TIME_REWARDS.FIRST_FILE_UPLOAD,
      5,
      "First file uploaded",
    );
    if (reward.awarded && reward.xpAwarded > 0) {
      xpAwarded = reward.xpAwarded;
    }
  } catch {
    // Ancillary reward failure must not abort file upload
  }
  return response(
    { ok: true, message: `${admission.name} uploaded.`, ...(xpAwarded > 0 ? { xpAwarded } : {}) },
    201,
  );
};

export const POST = withApiContext("/api/files/upload", handlePOST);
