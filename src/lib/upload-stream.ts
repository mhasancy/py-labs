/**
 * A body the upload stream refused. `userMessage` is safe to show: storage
 * backends may not propagate the stream's own error, so callers learn about a
 * refusal through `onRefused` rather than by inspecting what the write threw.
 */
export class UploadRefused extends Error {
  constructor(message: string, readonly userMessage: string) {
    super(message);
    this.name = "UploadRefused";
  }
}

const SIZE_MISMATCH = "The upload did not match its declared size. Try again.";

/**
 * Enforce the declared byte length without decoding binary documents or archives.
 * Reject recognizable executable prefixes; this is not malware/format validation.
 * The caller must authorize the extension and reserve capacity before consumption.
 */
export function boundedUploadStream(
  source: ReadableStream<Uint8Array>,
  expectedBytes: number,
  onRefused?: (refusal: UploadRefused) => void,
): ReadableStream<Uint8Array> {
  if (!Number.isSafeInteger(expectedBytes) || expectedBytes < 1) {
    throw new Error("Upload length must be a positive safe integer");
  }

  let seen = 0;
  // Buffer only the first four bytes so split signatures are checked before release.
  const prefix = new Uint8Array(4);
  let prefixSize = 0;
  let prefixReleased = false;
  const refuse = (message: string, userMessage: string): never => {
    const refusal = new UploadRefused(message, userMessage);
    onRefused?.(refusal);
    throw refusal;
  };
  const rejectExecutable = () => {
    const dos = prefixSize >= 2 && prefix[0] === 0x4d && prefix[1] === 0x5a;
    const elf = prefixSize === 4 && prefix[0] === 0x7f && prefix[1] === 0x45
      && prefix[2] === 0x4c && prefix[3] === 0x46;
    if (dos || elf) {
      refuse("Executable files are not accepted", "Executable programs cannot be uploaded, whatever the file is named.");
    }
  };

  const checked = source.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      seen += chunk.byteLength;
      if (seen > expectedBytes) refuse("Upload body exceeds Content-Length", SIZE_MISMATCH);
      if (prefixReleased) {
        controller.enqueue(chunk);
        return;
      }
      const take = Math.min(chunk.byteLength, prefix.length - prefixSize);
      prefix.set(chunk.subarray(0, take), prefixSize);
      prefixSize += take;
      rejectExecutable();
      if (prefixSize === prefix.length) {
        controller.enqueue(prefix);
        prefixReleased = true;
        if (take < chunk.byteLength) controller.enqueue(chunk.subarray(take));
      }
    },
    flush(controller) {
      if (seen !== expectedBytes) refuse("Upload body is shorter than Content-Length", SIZE_MISMATCH);
      if (!prefixReleased) controller.enqueue(prefix.subarray(0, prefixSize));
    },
  }));

  // Native R2 requires a stream with a known length. Node uses the same bounded
  // transform and streaming sink without Cloudflare's FixedLengthStream primitive.
  const FixedLength = (globalThis as unknown as {
    FixedLengthStream?: new (size: number) => {
      readable: ReadableStream<Uint8Array>;
      writable: WritableStream<Uint8Array>;
    };
  }).FixedLengthStream;
  return FixedLength ? checked.pipeThrough(new FixedLength(expectedBytes)) : checked;
}
