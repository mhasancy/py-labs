-- Migration 0023: Add force_name_change flag to users table
ALTER TABLE users ADD COLUMN force_name_change INTEGER NOT NULL DEFAULT 0;
