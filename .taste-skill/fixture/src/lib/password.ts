/**
 * Password hashing kept separate from `session.ts` so scripts (seeding, tests,
 * CLI tools) can hash without importing `next/headers`, which only works inside
 * a request scope.
 */
const FORMAT = "pbkdf2_sha256_v2";
export const PASSWORD_TARGET_ITERATIONS = 600_000;
export function passwordIterations(): number {
  const configured = process.env.PBKDF2_ITERATIONS;
  const iterations = configured ? Number(configured) : PASSWORD_TARGET_ITERATIONS;
  if (!Number.isSafeInteger(iterations) || iterations < 100_000 || iterations > PASSWORD_TARGET_ITERATIONS) {
    throw new Error("PBKDF2_ITERATIONS must be a validated value between 100000 and 600000");
  }
  if (process.env.NODE_ENV === "production" && process.env.PBKDF2_VALIDATED_ITERATIONS !== String(iterations)) {
    throw new Error("Password work factor has not been validated on the deployed Workers runtime");
  }
  return iterations;
}
let runtimeValidation: Promise<void> | undefined;
/** Runs the selected cost in this runtime before accepting a new credential. */
export async function validatePasswordRuntime(): Promise<void> {
  runtimeValidation ??= derive("public-runtime-capability-probe", new Uint8Array(16), passwordIterations()).then(() => undefined);
  await runtimeValidation;
}
const SALT_BYTES = 16;
const HASH_BYTES = 32;

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function decodeBase64Url(value: string): Uint8Array | undefined {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return undefined;
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(
    Math.ceil(value.length / 4) * 4,
    "=",
  );
  try {
    return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
  } catch {
    return undefined;
  }
}

async function derive(
  password: string,
  salt: Uint8Array,
  iterations: number,
): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: Uint8Array.from(salt).buffer,
      iterations,
    },
    key,
    HASH_BYTES * 8,
  );
  return new Uint8Array(bits);
}

function constantTimeEqual(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left[index] ^ right[index];
  }
  return difference === 0;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  await validatePasswordRuntime();
  const iterations = passwordIterations();
  const hash = await derive(password, salt, iterations);
  return [
    FORMAT,
    String(iterations),
    encodeBase64Url(salt),
    encodeBase64Url(hash),
  ].join("$");
}

export async function verifyPassword(
  password: string,
  encodedHash: string,
): Promise<boolean> {
  if (password.length > 1024) return false;
  // Google-only accounts carry an empty hash. Treat that as no password set.
  if (!encodedHash) return false;

  if (/^\$2[aby]\$/.test(encodedHash)) {
    // bcrypt exists only for already-stored legacy hashes. New credentials use
    // Web Crypto, keeping the hot authentication path Worker-native.
    const { default: bcrypt } = await import("bcryptjs");
    return await bcrypt.compare(password, encodedHash);
  }

  const [format, iterationsText, saltText, hashText, extra] =
    encodedHash.split("$");
  const iterations = Number(iterationsText);
  const salt = decodeBase64Url(saltText ?? "");
  const expected = decodeBase64Url(hashText ?? "");
  if (
    extra !== undefined ||
    (format !== FORMAT && format !== "pbkdf2_sha256") ||
    !Number.isInteger(iterations) ||
    iterations < 10_000 ||
    iterations > 1_000_000 ||
    salt?.length !== SALT_BYTES ||
    expected?.length !== HASH_BYTES
  ) {
    return false;
  }

  return constantTimeEqual(await derive(password, salt, iterations), expected);
}

/** True for bcrypt and older PBKDF2 work factors after successful verification. */
export function passwordHashNeedsUpgrade(encodedHash: string): boolean {
  const [format, iterationsText] = encodedHash.split("$");
  return format !== FORMAT || Number(iterationsText) < passwordIterations();
}
