# DECISIONS

## D1 - Stack
- **Decision:** Expo (React Native, TypeScript) for the app + Node/Express/TypeScript API with PostgreSQL for the backend.
- **Why:** One codebase targets Android (native APK) and web/PWA (for iPhone Add to Home Screen) as required. Expo is well-supported and has a free EAS tier for APK builds. A small Express API is simple, auditable, and easy to host free (Render). PostgreSQL gives strong types for money (bigint) and reliable constraints.
- **Alternative considered:** Supabase (would give RLS/auth out of the box) — not chosen because this environment cannot provision a Supabase project or run its CLI against a remote account; a self-contained API + SQL migrations is fully buildable/testable here and deployable to any free Postgres (Neon) + Render.

## D2 - Free distribution / iOS
- **Decision:** Ship a signed release Android APK (`LoopLife.apk`) for direct install. Do not build a native iOS binary. Ship the same app as a responsive web/PWA hosted for free (GitHub Pages / Render static) so iPhone users can "Add to Home Screen" in Safari.
- **Why:** Matches the explicit requirement (no paid Apple/Google developer accounts). PWA gives iOS users a usable install-like experience.
- **Limitations (documented in README):** iOS PWA has no push notifications here, limited background behavior, and storage can be evicted by the OS in rare cases (data is safe on the server). "Stay logged in" uses secure storage on native and local storage on web.

## D3 - Money representation
- **Decision:** Store amounts as integer minor units (`amount_minor`, satang). 100 satang = 1 THB. Format only at display time.
- **Why:** Avoids floating point rounding errors; satisfies "correct to the satang".

## D4 - Auth model
- **Decision:** Username + password only. Passwords hashed with Argon2id. Access token = short-lived JWT (15 min). Refresh token = random opaque token, stored hashed in DB, rotated on use, 30-day expiry (or 1-day when "stay logged in" is off, controlled by client by not persisting; server also supports explicit logout/revocation). Recovery key = random 16-byte key shown once at registration, stored as Argon2id hash; can be used once to reset password (then regenerated).
- **Why:** Meets all security requirements. "Stay logged in" is honored client-side (persist tokens in SecureStore on native / localStorage on web vs. memory-only session) and by offering a shorter-lived refresh when unchecked.

## D5 - Data isolation
- **Decision:** Every DB query is scoped by `user_id` from the verified JWT. Ownership is checked on read/update/delete. No endpoint accepts a user_id from the client for authorization.
- **Why:** Defense in depth; server enforces isolation regardless of client.

## D6 - Categories
- **Decision:** Seed default categories per user on registration (Food, Transport, Salary, Shopping, Bills, Health, Other) with fixed colors. Users can create/rename/recolor/delete their own; deleting a category moves its transactions to "Other" (or blocks if it's the last) — we will reassign to a system "Other" to preserve data.
- **Why:** Prevents orphaned transactions and keeps summaries correct.

## D7 - Workout "missed" and calendar
- **Decision:** A day is "missed" when: date < today (local), the active program scheduled a non-rest day for that weekday, and the day is not checked and not manually marked rest. Future days are neutral. Today is checkable.
- **Why:** Matches spec exactly. Manual rest override is supported.

## D8 - Language & theme
- **Decision:** i18n with `i18next` + `react-i18next`, translation files `en/th/de`. First launch detects device locale (`expo-localization`); th -> Thai, de -> German, else English. User can override in settings (persisted). Theme toggle manual (light/dark), persisted. No system-follow.
- **Why:** Explicit requirement.

## D9 - Hosting (free)
- **Decision:** Backend on Render free web service; Postgres on Neon free tier. Web/PWA build hosted on GitHub Pages. APK distributed via GitHub Releases.
- **Why:** Free, no card required for basic tier, simple env var config.
- **Note:** Render free services sleep on inactivity; README documents this.

## D10 - Rate limiting / brute force
- **Decision:** `express-rate-limit` on auth endpoints (login/register/recover/reset) with tight limits + slow-down style backoff; generic error messages ("Invalid username or password").
- **Why:** Required by spec.

## D11 - Testing
- **Decision:** Backend tests with `vitest` + supertest against a test database (or transaction-rollback). Unit tests for money math and calendar logic. Integration tests for auth and data isolation.
- **Why:** Runs in CI/local without device emulators.

## D12 - APK signing
- **Decision:** Generate a keystore locally during build prep, sign the APK, keep keystore out of repo. Provide exact commands and backup instructions in RELEASE_STEPS.md. The repo will not contain the keystore or passwords.
- **Why:** Required; secrets must not be committed.
