/** Compile generated native binding methods in an isolated Workers type universe. */
export function assertWorkerBindings(env: CloudflareEnv): { database: D1Database; bucket: R2Bucket; assets: Fetcher } {
  return { database: env.DB, bucket: env.BUCKET, assets: env.ASSETS };
}
