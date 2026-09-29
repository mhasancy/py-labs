import { MAX_OUTPUT_CHUNK_BYTES, MAX_OUTPUT_MESSAGES } from "./protocol.mjs";
export const OUTPUT_FLUSH_INTERVAL_MS = 16;
/** Coalesce bounded decoded output without creating a message for each write.
 * The runtime owns the aggregate byte cap. The first fragment is immediate;
 * subsequent writes flush on size/time, and input/result boundaries flush
 * explicitly. Timers also cover code that yields its Worker event loop.
 */
export function createOutputBuffer(runId, send) {
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const queued = { stdout: [], stderr: [] };
    const seenFirstWrite = { stdout: false, stderr: false };
    let characters = 0;
    let sequence = 0;
    let lastFlush = 0;
    let timer;
    const flush = () => {
        clearTimeout(timer);
        timer = undefined;
        if (!characters)
            return;
        characters = 0;
        lastFlush = performance.now();
        for (const stream of ["stdout", "stderr"]) {
            const fragments = queued[stream];
            queued[stream] = [];
            if (!fragments.length || sequence >= MAX_OUTPUT_MESSAGES)
                continue;
            // Encode a batch once, rather than re-encoding its decreasing remainder
            // for every 4 KiB message. Split only before a UTF-8 leading byte.
            const bytes = encoder.encode(fragments.join(""));
            let start = 0;
            while (start < bytes.byteLength && sequence < MAX_OUTPUT_MESSAGES) {
                let end = Math.min(start + MAX_OUTPUT_CHUNK_BYTES, bytes.byteLength);
                if (end < bytes.byteLength)
                    while ((bytes[end] & 0xc0) === 0x80)
                        end--;
                send({ runId, sequence: sequence++, stream, text: decoder.decode(bytes.subarray(start, end)) });
                start = end;
            }
        }
    };
    const push = (stream, text) => {
        if (!text || sequence >= MAX_OUTPUT_MESSAGES)
            return;
        queued[stream].push(text);
        characters += text.length;
        // UTF-16 length is a cheap conservative flush threshold; flush enforces
        // the actual UTF-8 byte limit on each wire message. A stream's own first
        // write flushes immediately even if the other stream already advanced
        // the shared wire sequence counter.
        const firstWriteOnThisStream = !seenFirstWrite[stream];
        seenFirstWrite[stream] = true;
        if (firstWriteOnThisStream || characters >= MAX_OUTPUT_CHUNK_BYTES || performance.now() - lastFlush >= OUTPUT_FLUSH_INTERVAL_MS) {
            flush();
        }
        else if (timer === undefined) {
            timer = setTimeout(flush, OUTPUT_FLUSH_INTERVAL_MS);
        }
    };
    return { push, flush };
}
