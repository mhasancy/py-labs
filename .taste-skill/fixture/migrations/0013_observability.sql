-- Fixed event cardinality and one-minute buckets; no IP/user/URL/error text.
CREATE TABLE operational_metrics (
  bucket_start INTEGER NOT NULL,
  event TEXT NOT NULL CHECK (event IN ('server_error','client_runtime','client_rejection','error_boundary','runner_initialization')),
  count INTEGER NOT NULL DEFAULT 1 CHECK(count >= 1),
  PRIMARY KEY(bucket_start, event)
);
