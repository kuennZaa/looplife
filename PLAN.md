# PLAN

## Goal
Build LoopLife: a cross-platform (Android APK + web/PWA for iOS) personal life tracker with Money, Workout, and Account features, backed by a secure private API.

## Stack
- **App:** Expo (React Native) + TypeScript, runs on Android and as web/PWA (for iPhone Add to Home Screen).
- **Backend:** Node.js + TypeScript + Express + PostgreSQL (pg). Deployed to Render free tier; DB on Neon free Postgres.
- **Auth:** Username + password, Argon2id hashing, JWT access tokens (short-lived) + refresh tokens (rotated, stored hashed server-side), recovery key (hashed).
- **State/data:** React Context + simple hooks; fetch-based API client.

## Milestones
1. Planning docs (PLAN.md, DECISIONS.md).
2. Backend: schema/migrations, auth, money/workout/settings endpoints, validation, rate limiting, security headers, tests.
3. App: navigation, theme/i18n, auth screens, money screens, workout screens, settings, PWA polish.
4. Tests (backend unit/integration), typecheck, lint.
5. Build config (EAS APK profile), download page, README, RELEASE_STEPS, AUDIT.
6. Final audit & fixes.

## Data model (core)
- `users`: id (uuid), username (unique, lowercase), password_hash, recovery_key_hash, created_at
- `refresh_tokens`: id, user_id, token_hash, expires_at, created_at, revoked_at
- `categories`: id, user_id, name, color, kind (default|custom), sort_order
- `transactions`: id, user_id, type (in|out), amount_minor (integer satang), category_id, date (YYYY-MM-DD), note, created_at, updated_at
- `programs`: id, user_id, name, is_active
- `program_days`: id, program_id, user_id, weekday (0=Mon..6=Sun), label, is_rest
- `workout_checks`: id, user_id, date (YYYY-MM-DD), checked, marked_rest, program_id

## Key rules
- Money stored as integer minor units (satang). 1 THB = 100 satang.
- All endpoints scoped by authenticated user_id; every query filters by user_id.
- Missed = past scheduled non-rest day not checked and not marked rest.
- Rest days white, checked green, missed gray.
