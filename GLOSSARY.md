# Domain Glossary: PyLabs

This document defines the canonical domain vocabulary for PyLabs. Terms defined here represent core domain concepts and seams.

## Storage Domain

### Storage Admission
The atomic process of validating file extension safety, checking user and global retention budgets, and reserving byte capacity in D1 before any file stream is accepted by object storage.

### Reservation Lease
A time-bounded reservation granted during storage admission that claims byte capacity. A lease is finalized upon successful upload confirmation, or expires and is cleaned up if the upload is aborted.

### Retained Storage
The cumulative active byte volume stored in R2, tracked against the global lifetime ceiling (9.8 GB) and per-user storage allocations (100 MiB).

## Identity & Session Domain

### Request Session
The request-scoped authenticated context combining an authorized user record, validated bearer token digest, freshness timestamp, and administrative privileges. Memoized per request using `React.cache()`.

### Token Digest
The SHA-256 hash of a session token stored in D1. The raw bearer token is held only in host-only Secure cookies and is never stored in plaintext.

## Learning & Progress Domain

### Learner Progress Engine
The domain authority responsible for recording curriculum participation, maintaining daily activity streaks, incrementing daily goal tallies, and projecting dashboard analytics.

### Verified XP
Canonical experience points earned strictly through server-scored assessments and finalized quizzes. Distinct from unverified self-reported exercise completions.
