/**
 * Uploads one file through the real upload route, the only upload entry point
 * the app has (the files page and the Playground both post here).
 */
export async function uploadThroughRoute(file: File): Promise<{ ok: boolean; message: string; status: number }> {
  const { POST } = await import("@/app/api/files/upload/route");
  const url = "https://app.example.test/api/files/upload";
  const bytes = new Uint8Array(await file.arrayBuffer());
  const response = await POST(new Request(url, {
    method: "POST",
    body: bytes,
    headers: {
      origin: new URL(process.env.NEXT_PUBLIC_APP_URL || url).origin,
      "content-length": String(bytes.byteLength),
      "x-file-name": encodeURIComponent(file.name),
    },
  }));
  return { ...(await response.json() as { ok: boolean; message: string }), status: response.status };
}
