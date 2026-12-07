# AUDIT

Date: 2026-12-07
Scope: LoopLife v1.0.0 (Expo app + Node/Express/Postgres backend)

## What was checked

### Security (Section 5 + OWASP Mobile-minded review)
- **Password storage:** Argon2id used (`argon2` package) with memoryCost=19456, timeCost=2, parallelism=1. No plaintext passwords stored or logged.
- **Recovery key:** Generated randomly (16 bytes), shown once at registration, stored only as Argon2id hash. Reset rotates the recovery key and revokes refresh tokens.
- **Data isolation:** Every API query filters by `user_id` taken from verified JWT (`req.userId`), never from client input. Ownership checked on update/delete (returns 404 when not owned). Integration tests confirm user B cannot read/modify user A transactions, categories, or programs.
- **Input validation:** zod schemas on all mutating endpoints; date format validated; amount parsed safely (integer satang or decimal string with <=2dp); UUID params used in queries; note length capped.
- **SQL injection:** Parameterized queries (`$1..$n`) everywhere. No string-concatenated SQL with user input.
- **Auth/rate limiting:** `express-rate-limit` on register/login/refresh/recovery. Login uses generic `invalid_credentials` message (same for unknown user and wrong password) and performs dummy hash to reduce timing leak.
- **Tokens:** Short-lived JWT access token (15 min). Refresh token is random opaque value stored hashed (SHA-256) in DB, rotated on refresh, revocable on logout/password change/reset/delete. `/refresh` uses transaction + row lock.
- **Transport/headers:** Helmet enabled, `x-powered-by` disabled, JSON body limit 100kb, CORS restricted by `CORS_ORIGIN` (deny-by-default in production when not configured). HTTPS required in deployment (Render).
- **Secrets:** No secrets committed. `.env` ignored; `.env.example` provided. JWT secrets asserted >=24 chars at startup.
- **Account deletion:** Requires password confirmation; deletes user row with cascading deletes for all owned data.
- **Dependencies:** `npm audit` (backend) = 0 vulnerabilities. App has moderate dev/build-tool advisories in Expo transitive deps (minimatch/@expo/fingerprint chain) — no runtime server exposure; noted for upgrade when Expo patches.

### Bugs / edge cases fixed during build
- **pg-mem compatibility for tests:** Adjusted migration/schema for pg-mem (no `pgcrypto` extension dependency in test DB, split statements). Real Postgres migration keeps `CREATE EXTENSION IF NOT EXISTS pgcrypto`.
- **Date type normalization:** pg returns DATE as Date object in some drivers/pg-mem; added `normalizeDate()` so API always returns `YYYY-MM-DD` strings. Fixed calendar status test (date key mismatch).
- **CORS default:** Changed to deny cross-origin in production when `CORS_ORIGIN` is unset (safer default). Dev allows for local use.
- **"Stay logged in" persistence:** Fixed token persistence flag (`looplife_persist`) so refresh works correctly across restarts only when user opted in; memory-only when not.
- **Transaction summary typing:** Ensured numeric coercion (`Number(...)`) for bigint/decimal aggregates.
- **Amount validation:** Rejects negative, zero, >2 decimals, non-numeric. Uses integer satang (BIGINT) in DB.

### Design / content review (Section 4)
- No emoji spam, mascots, motivational fluff, or AI-filler copy. Messages are short and plain.
- Palette: soft white/black/gray with a single muted green accent (`#5E7A6A` light / `#8FAE9B` dark). No gradients/glassmorphism.
- Consistent spacing, rounded cards, clear hierarchy, large tap targets (>=44px).
- Empty/loading/error states present (no data messages, loading indicators, inline errors).
- Bottom navigation: Money, Workout, Settings (3 tabs).

### i18n review
- Translation files for EN/TH/DE (`src/i18n/en.ts`, `th.ts`, `de.ts`) with matching keys.
- Language detection: device locale (`expo-localization`) on first launch; th→Thai, de→German, else English; user override persisted.
- Locale-aware month/day labels use `toLocaleString` with current i18n language.

### Functional checks (automated)
- Backend tests (vitest, 24 tests): money parsing/formatting, calendar missed/checked/rest logic, auth register/login/wrong-password/generic errors, recovery-key reset + rotation, refresh rotation, data isolation (transactions/categories/programs), transaction summaries (satang-correct) and invalid-amount rejection, workout program/check/calendar statuses.
- TypeScript: `npx tsc --noEmit` passes for app and backend.
- Backend build: `npm run build` passes.

## Known limitations / residual risks
- **No live Postgres integration test in this environment** (tests use pg-mem). Migrations are standard Postgres SQL; validate against a real Neon/Postgres before production.
- **Rate limiting is in-memory** (per process). For multi-instance deployment use a shared store (Redis) — acceptable for single-instance free tier.
- **No email delivery** (by design). Recovery is recovery-key + manual contact.
- **Render free tier sleeps**; first request after idle is slow.
- **iOS is PWA only** (no native binary) per requirements; iOS storage eviction is an OS behavior (data is server-side).
- **Expo transitive dev dependency advisories** (minimatch) — monitor and upgrade Expo SDK when patched.
- **EAS/APK signing** requires human Expo/keystore steps (see RELEASE_STEPS.md).

## Result
All automated checks pass. Critical security controls are implemented. Remaining items are deployment/account actions documented in RELEASE_STEPS.md.
