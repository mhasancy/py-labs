-- Rollback companion for 0039: restores the 10 MiB reservation ceiling.
-- Run only after rolling every deployment back to a 10 MiB version. Files already
-- stored above 10 MiB stay valid; the trigger only governs new reservations.
-- Keep the database migration tracking entry unless deliberately replaying a
-- reviewed forward migration; this script alone does not update migration history.
DROP TRIGGER storage_reservation_admit;
CREATE TRIGGER storage_reservation_admit BEFORE INSERT ON storage_reservations BEGIN
 SELECT  CASE  WHEN (SELECT baseline_verified FROM storage_policy_state WHERE id=1)!=1 THEN RAISE(ABORT,'storage_reconciliation_required')  END ;
 SELECT  CASE  WHEN NEW.user_id IS NULL OR NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.user_id AND active=1)
 THEN RAISE(ABORT,'storage_owner_unavailable')  END ;
 SELECT  CASE  WHEN NEW.size_bytes<0 OR NEW.size_bytes>10485760 THEN RAISE(ABORT,'storage_file_limit')  END ;
 -- Charge the full new object during overwrite: old bytes are retained until deletion succeeds.
 SELECT  CASE  WHEN COALESCE((SELECT retained_bytes FROM storage_accounts WHERE scope='user:'||NEW.user_id),0)+NEW.size_bytes>104857600
 THEN RAISE(ABORT,'storage_user_quota')  END ;
 SELECT  CASE  WHEN (SELECT retained_bytes FROM storage_accounts WHERE scope='global')+NEW.size_bytes>9800000000
 THEN RAISE(ABORT,'storage_global_quota')  END ;
 SELECT  CASE  WHEN COALESCE((SELECT class_a_ops FROM storage_months WHERE month=strftime('%Y-%m',NEW.created_at/1000,'unixepoch')),0)>=900000
 THEN RAISE(ABORT,'storage_monthly_operations')  END ;
 SELECT  CASE  WHEN (SELECT COUNT(*) FROM storage_usage_ledger WHERE user_id=NEW.user_id AND operation IN ('upload','overwrite')
 AND created_at>NEW.created_at-3600000)>=30 THEN RAISE(ABORT,'storage_hourly_operations')  END ;
 SELECT  CASE  WHEN NEW.file_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM files WHERE id=NEW.file_id AND user_id=NEW.user_id
 AND version=NEW.expected_version AND quarantined=0) THEN RAISE(ABORT,'storage_version_conflict')  END ;
 END ;
