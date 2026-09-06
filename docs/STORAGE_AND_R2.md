# Object Storage & Cloudflare R2 Manual

## 1. Overview & Storage Architecture

PyLabs provides a learner file manager ("My Drive") where users can store Python scripts, Jupyter notebooks, datasets, lecture notes, and assignment files.

### Unified Storage Backend (`src/lib/storage.ts`)
To maintain zero cloud lock-in during development, `src/lib/storage.ts` provides a unified storage abstraction across two backends:
1. **Cloudflare R2** (`env.BUCKET`): Native edge object storage in production. Zero egress fees, high performance, and tight Worker integration.
2. **Local Disk** (`storage/uploads` or `process.env.STORAGE_DIR`): Local filesystem fallback for development and testing.

```mermaid
flowchart LR
    User["Learner / Admin"] -->|"Upload via Server Action"| StorageLayer["src/lib/storage.ts"]
    StorageLayer -->|"Production (getCloudflareContext().env.BUCKET)"| R2[("Cloudflare R2 Bucket")]
    StorageLayer -->|"Development / Vitest (node:fs)"| LocalDisk[("Local Disk (storage/uploads)")]
    StorageLayer -->|"Save Metadata"| D1[("D1 / SQLite 'files' Table")]
```

---

## 2. Key Architecture & Security Invariants

### 2.1 Storage Key Generation & Path Traversal Immunity
* User files are **never** stored using their original filenames.
* Instead, a randomized, URL-safe storage key is generated for every upload:
  ```ts
  const key = `${Date.now().toString(36)}-${crypto.randomUUID()}`;
  ```
* **Security Benefits**:
  * Impossible to perform directory traversal attacks (e.g., `../../etc/passwd`).
  * Two users can upload files with identical names (e.g. `solution.py`) without collisions or overwrites.
  * The actual filename is stored exclusively in the relational database metadata row (`files.name`).

### 2.2 Stored XSS Defense (Attachment-Only Downloads)
* Web browsers execute scripts embedded inside uploaded `.html`, `.xhtml`, or `.svg` files if they are served inline.
* **Invariant**: All file downloads via `GET /api/files/[id]` are strictly forced to download as attachments:
  ```ts
  headers.set(
    "Content-Disposition",
    `attachment; filename="${encodedFilename}"`
  );
  headers.set("X-Content-Type-Options", "nosniff");
  ```
* No uploaded file is ever executed or rendered in-browser by the application.

---

## 3. Storage Quotas & Budget Ceilings

To protect against unexpected bills and remain within Cloudflare's free tier, strict hard limits are enforced at multiple levels:

| Scope | Limit | Constant / Mechanism | Rationale |
|---|---|---|---|
| **Per-File** | 10 MB | `MAX_FILE_BYTES` | Fits datasets/notebooks; prevents buffer exhaustion |
| **Per-User Total** | 100 MB | `MAX_TOTAL_BYTES` | Prevents single-user disk or bucket hoarding |
| **Global Monthly Cap** | 9.8 GB | `MAX_GLOBAL_MONTHLY_BYTES` | Stays safely below Cloudflare R2's 10 GB free monthly tier |
| **Class A Ops Cap** | 900,000 / mo | `MAX_GLOBAL_MONTHLY_CLASS_A_OPS` | Below Cloudflare R2's 1,000,000 free monthly mutation ops |
| **User Rate Limit** | 30 uploads / hr | `MAX_UPLOADS_PER_USER_PER_HOUR` | Mitigates automated upload spam and mutation exhaustion |
| **Emergency Lock** | Instant | `STORAGE_PAUSED="true"` | Administrative kill-switch to immediately reject all uploads |

### 3.1 Monthly Billing Reset Cycle
* Cloudflare R2 billing cycles reset on the 1st of each month at 00:00:00 UTC.
* `getMonthlyResetInfo()` calculates the exact millisecond boundary of the current cycle and remaining days until reset.
* `globalStorageStatus()` calculates total aggregate uploads and Class A operations for the current window. If usage reaches 9.8 GB or 900k ops, further uploads are automatically paused with a user-friendly notice indicating the reset date.

### 3.2 Emergency Pause Configuration
An operator can immediately lock upload functionality across the entire platform by setting any of the following environment variables:
```bash
# In wrangler.jsonc or via Cloudflare secrets:
STORAGE_PAUSED=true
# (Aliases: PAUSE_STORAGE=true, STORAGE_LOCKED=true)
```

---

## 4. File Extension Allow-List

Uploads are restricted using a strict allow-list (`src/lib/storage.ts`). Anything not explicitly listed is rejected:

* **Code**: `.py`, `.ipynb`, `.html`, `.htm`, `.xhtml`, `.shtml`, `.css`, `.scss`, `.sass`, `.less`
* **Text**: `.txt`, `.md`, `.log`
* **Data**: `.csv`, `.tsv`, `.json`, `.yaml`, `.yml`, `.toml`, `.sql`
* **Documents**: `.pdf`, `.doc`, `.docx`, `.docm`, `.dot`, `.dotx`, `.dotm`, `.rtf`, `.odt`
* **Spreadsheets**: `.xls`, `.xlsx`, `.xlsm`, `.xlt`, `.xltx`, `.ods`
* **Presentations**: `.ppt`, `.pptx`, `.pptm`, `.pot`, `.potx`, `.odp`
* **Images**: `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.svg`, `.bmp`, `.ico`
* **Audio**: `.mp3`, `.wav`, `.ogg`, `.m4a`, `.aac`, `.flac`
* **Video**: `.mp4`, `.webm`, `.ogv`, `.mov`, `.mkv`
* **Archives**: `.zip`, `.tar`, `.gz`, `.tgz`, `.bz2`, `.xz`, `.7z`, `.rar`

---

## 5. Storage Operations & API

### 5.1 Programmatic Interface (`src/lib/storage.ts`)

```ts
// Write bytes to storage and return the generated storageKey
export async function putObject(bytes: Uint8Array, mimeType?: string): Promise<string>;

// Check if an object exists
export async function objectExists(key: string): Promise<boolean>;

// Stream an object (returns Web ReadableStream on both R2 and local disk)
export async function readObject(key: string): Promise<{ body: ReadableStream<Uint8Array>; size?: number } | null>;

// Delete an object
export async function deleteObject(key: string): Promise<void>;
```

### 5.2 Server Actions (`src/app/actions/files.ts`)
* `uploadFile(formData)`: Validates user quota, file size, MIME type, global monthly budget, and rate limit, writes to R2, and saves the `files` metadata row.
* `deleteUserFile(fileId)`: Removes R2 object and cascading database records (`file_shares`, `files`).
* `shareFileWithUser(fileId, targetUserId)`: Creates a grant in `file_shares`.
* `shareFileWithAdmin(fileId)`: Grants access to the administrator group.
* `revokeFileShare(fileId, shareKey)`: Removes sharing grant.

### 5.3 Route Handler (`src/app/api/files/[id]/route.ts`)
* Authenticates the user session.
* Verifies file ownership or active `file_shares` grant (or admin status).
* Streams the object body directly from R2 using `Response(object.body, { headers })`.

---

## 6. User Interface & Sharing Controls (`/files`)

* **Rebalanced Storage Layout**:
  * **Storage Quota Card (45% width)**: Real-time visual gauge of personal 100 MB allowance, total files stored, and per-file limits.
  * **Upload File Card (55% width)**: Standard-height drag-and-drop zone where clicking anywhere opens the native file selector.
* **Interactive File Sharing Dialog Modal (`ShareModal`)**:
  * Accessible directly from the "Actions" column in the "Your files" table.
  * Share by `@username` or numerical User ID with instant validation.
  * Live collaborator list with one-click revocation (`revokeFileShareAction`).
  * Quick shareable link copy to clipboard.
* **Dual File Tables**:
  * **Your files**: Personal uploads with size, upload date, active share badges, and action controls.
  * **Shared with you**: Files shared by other learners, featuring owner attribution, instant download, and direct "Open in Playground" loading.

