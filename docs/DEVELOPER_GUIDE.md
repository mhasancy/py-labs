# Developer & Contributor Guide

## 1. Prerequisites & Tooling

To develop, test, or build PyLabs locally, install the following:
* **Node.js**: `v20.11` or higher (verified on Node `22.x`)
* **Package Manager**: `pnpm` `v11.x` (or `v10.x`)
* **Python**: Python `3.10+` (optional, for running `content/validate_content.py` and `script/verify_practice.py`)
* **Wrangler**: Cloudflare Wrangler CLI (bundled as devDependency, invoke via `pnpm exec wrangler`)

---

## 2. Quick-Start Local Development

### 2.1 Clone & Install
```bash
# Clone the repository
git clone <repo-url>
cd cloudflare-d1-r2-production-ready

# Install dependencies with frozen lockfile
pnpm install --frozen-lockfile
```

> **Note on `better-sqlite3` native bindings**:
> `better-sqlite3` requires a pre-built binary matching your Node version. If you see a "Could not locate the bindings file" error, run:
> ```bash
> pnpm rebuild better-sqlite3
> ```

### 2.2 Configure Local Environment
```bash
cp .env.example .env.local
```

Edit `.env.local` with your preferred local settings. For basic local development, the defaults in `.env.example` work out of the box:
```ini
# Local SQLite database filename
PYQUEST_DB="pyquest.db"

# Local file storage directory
STORAGE_DIR="storage/uploads"

# Admin email for local role testing
ADMIN_EMAIL="mahadi.gphis@gmail.com"

# Optional integrations
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

### 2.3 Initialize Database & Seed
```bash
# 1. Apply schema migrations to local SQLite
pnpm db:migrate:local

# 2. Seed database with initial administrator and course baseline
ADMIN_EMAIL=mahadi.gphis@gmail.com ADMIN_PASSWORD='strongPassword1@' pnpm seed

# 3. (Optional) Seed multi-tier test personas for previewing all features
pnpm seed:learners
```

### 2.4 Start Development Server
```bash
pnpm dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser. The `predev` lifecycle automatically synchronizes versioning and compiles `content/*.json` into `src/content/bundle.json`.

---

## 3. Environment Variables Reference

| Variable Name | Environment | Required | Description |
|---|---|---|---|
| `ADMIN_EMAIL` | All | Yes (prod) | Exact email granted the `admin` role. |
| `ADMIN_PASSWORD` | Seed scripts | Yes (seed) | Admin password passed to seed scripts. |
| `PYQUEST_DB` | Local / Test | Optional | Path to local SQLite file (default: `pyquest.db`). |
| `STORAGE_DIR` | Local / Test | Optional | Directory for file uploads (default: `storage/uploads`). |
| `STORAGE_PAUSED` | All | Optional | Emergency switch (`"true"` pauses all uploads). |
| `GOOGLE_CLIENT_ID` | Production | Optional | Google OAuth client ID (set via `wrangler secret`). |
| `GOOGLE_CLIENT_SECRET`| Production | Optional | Google OAuth client secret (set via `wrangler secret`). |
| `SMS_API_URL` | Production | Optional | Endpoint for sending SMS verification OTPs. |
| `SMS_API_TOKEN` | Production | Optional | Auth bearer token for the SMS gateway. |
| `NEXT_PUBLIC_APP_URL` | All | Optional | Canonical URL of the platform. |

---

## 4. Coding Conventions & Best Practices

### 4.1 Strict Async Data Access
Every query function exported from `src/lib/queries.ts` must be `async`.
* **Always await query calls**:
  ```ts
  // Correct
  const user = await getUserById(userId);

  // LINT ERROR: Triggered by @typescript-eslint/no-floating-promises
  getUserById(userId);
  ```

### 4.2 React 19 State Synchronization Guidelines
In React 19, avoid calling `setState()` synchronously within `useEffect()`:
* **Adjusting state on route / prop change**:
  Adjust state during render by comparing current vs previous values:
  ```tsx
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setMobileOpen(false);
  }
  ```
* **Hydration / Mount Detection**:
  Use `useSyncExternalStore`:
  ```tsx
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  ```
* **Reading External Storage Asynchronously**:
  Schedule updates outside the synchronous effect body:
  ```tsx
  useEffect(() => {
    const saved = localStorage.getItem("my_key");
    if (saved !== null) {
      requestAnimationFrame(() => setVal(saved));
    }
  }, []);
  ```

### 4.3 Tailwind CSS v4 Tokens
* PyLabs uses Tailwind v4 `@theme inline` in `src/app/globals.css`.
* Use semantic variables: `bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-primary`, `text-primary-foreground`.
* Always test UI changes in both dark and light modes.

### 4.4 Navigation Performance & Session Throttling
* **Throttled Session Touch**: `currentUser()` in `src/lib/session.ts` updates `lastSeenAt` at most once every 5 minutes (`now() - 300s`) to prevent blocking `UPDATE` queries on every page transition.
* **Targeted Queries in Layouts**: Layout and navigation components must only request isolated metrics (such as `xpForUser`) rather than computing full leaderboards or deep progress trees (`progressSnapshot`).
* **Broadcast Notification Memoization**: Release check queries (`ensureVersionNotification`) are memoized in-memory with a `Set` to eliminate repetitive `SELECT` statements during navigation.

### 4.5 Route Skeletons & Button Component Consistency
* **Authentic Skeletons**: Route-level `loading.tsx` skeletons must mirror the actual layout of their respective pages (e.g. drive quota and file table for `/files`, flashcards and stat blocks for `/review`, telemetry grids for `/admin`) rather than generic card placeholders.
* **Instant Top Progress Bar**: Global page navigation transitions provide 0ms visual feedback via `<NavigationProgress />` (`src/components/navigation-progress.tsx`).
* **Button Component Discipline**: Always use `<Button>` or `<ButtonLink>` from `src/components/ui.tsx`. Confirmation modal cancel buttons must use `variant="ghost"`. Primary CTAs ("Start free") must include `pulse-ring`.
* **Footer Navigation Policy**: The certificate link is omitted from the footer navigation and preserved in the learner completion flow and profile menus.

---

## 5. Testing & Quality Assurance

### 5.1 Unit & Integration Testing (Vitest)
PyLabs maintains 21 test suites (123+ tests) covering authentication, database migrations, R2 mock lifecycles, and storage safety:
```bash
# Run all unit and integration tests
pnpm test

# Run tests in watch mode
pnpm exec vitest

# Run a specific test file
pnpm test tests/storage-safety.test.ts
```

### 5.2 Browser End-to-End Testing (Playwright)
```bash
# Run Playwright test suite
pnpm test:e2e
```

### 5.3 Automated Pre-Commit Verification Pipeline
Before committing or creating a pull request, run the 4-step quality verification gate:
```bash
# 1. TypeScript compilation
pnpm typecheck

# 2. Strict Promise-safety lint
pnpm lint --max-warnings=0

# 3. Vitest test suite
pnpm test

# 4. Production readiness verification
pnpm verify
```
All four commands must return exit code 0.

---

## 6. Cloudflare Worker Build & Deployment

### 6.1 Building the Worker Bundle
```bash
pnpm build:cf
```
This runs `script/clean-build.mjs` and invokes `opennextjs-cloudflare build` to produce `.open-next/worker.js` and `.open-next/assets/`.

### 6.2 Verifying the Bundle
```bash
pnpm verify:bundle
```
Scans the generated bundle in `.open-next` to confirm no native addons (`better-sqlite3`, `.node`), direct AWS SDK dependencies, or hardcoded secrets are included.

### 6.3 Previewing Locally
```bash
pnpm preview:cf
```
Compiles the Cloudflare Worker bundle and starts the local Miniflare/workerd emulator via `wrangler dev`.

### 6.4 Production Deployment
Follow [docs/CLOUDFLARE_DEPLOYMENT.md](CLOUDFLARE_DEPLOYMENT.md) for full instructions:
```bash
pnpm deploy:cf
```
