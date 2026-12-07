# LoopLife

A clean personal life tracker with three parts: **Money**, **Workout**, and **Settings**.

- Android: signed release APK (direct install, no Play Store).
- iPhone: web app / PWA (open in Safari → Add to Home Screen).
- Backend: Node.js + Express + PostgreSQL with per-user data isolation.

## Features
- **Money**: income/expense entries in THB (satang-accurate), categories, day/month/year summaries, category breakdown.
- **Workout**: multiple named programs, weekly schedule (Mon–Sun), one-tap daily check, calendar (green = done, gray = missed, white = rest), manual rest override.
- **Account**: username + password, stay-logged-in option, recovery key (shown once) + contact recovery, change password, logout, delete account.
- **Settings**: English / Thai / German, Light / Dark theme (manual toggle), version shown.

## Project structure
```
looplife/
  App.tsx                 # app entry
  src/                    # Expo/React Native app (Android + web/PWA)
    screens/ components/  # UI
    lib/                  # API client, storage
    state/                # auth context
    i18n/                 # en/th/de translations
    theme/                # light/dark palette
    utils/                # money/date formatting
  backend/                # Node/Express/TypeScript API
    src/routes/           # auth, categories, transactions, workout
    src/migrations/       # SQL migrations
    tests/                # vitest + supertest + pg-mem
  docs/                   # download page (GitHub Pages)
```

## Prerequisites
- Node.js 20+
- npm
- PostgreSQL 14+ (local or hosted, e.g. Neon free tier)

## Backend setup (local)
```bash
cd backend
cp .env.example .env
# Edit .env: set DATABASE_URL and strong JWT secrets (>= 24 chars)
npm install
npm run migrate
npm run dev
```
API runs on `http://localhost:3001`. Health check: `GET /api/health`.

### Backend tests
```bash
cd backend
npm test
```
Tests run against an in-memory Postgres (pg-mem) — no real database required.

## App setup (local)
```bash
# from repo root
cp .env.example .env
# Set EXPO_PUBLIC_API_URL to your backend URL (default http://localhost:3001)
npm install
npm run web      # web/PWA in browser
npm run android  # Android (requires Android SDK/emulator or Expo Go)
```

> Note: `npm run ios` requires macOS/Xcode. iOS users should use the web/PWA (see below).

## Web / PWA (for iPhone)
1. Deploy the backend (see below) and set `EXPO_PUBLIC_API_URL` to its URL.
2. Build the web bundle:
   ```bash
   npx expo export --platform web
   ```
   Output is in `dist/`. Host `dist/` on any static host (GitHub Pages, Render static, Netlify).
3. On iPhone: open the hosted URL in Safari → Share → **Add to Home Screen**.

**PWA limitations (iOS):** no native push notifications in this app; background behavior is limited; iOS may evict local storage in rare low-storage cases (your data remains safe on the server). "Stay logged in" works via stored tokens; use a strong device passcode.

## Deploy backend (free)
Recommended: **Neon** (Postgres) + **Render** (web service).

1. Create a free Postgres database on [Neon](https://neon.tech) and copy the connection string.
2. On [Render](https://render.com), create a new Web Service from this repo (or use `render.yaml`).
   - Root directory: `backend`
   - Build: `npm install && npm run build`
   - Start: `npm run start`
   - Env vars: `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` (long random values), `NODE_ENV=production`, `CORS_ORIGIN` (your web app origin).
3. Render runs over HTTPS. Migrations run automatically on start.

Render free services sleep when idle; the first request after idle may take ~30-60s.

## Build Android APK (free, no Play Store)
See **RELEASE_STEPS.md** for the exact commands. Summary:
- Use Expo EAS free tier (`eas build -p android --profile preview`) to produce a signed `.apk`, OR build locally with Android SDK.
- The APK is named/distributed as `LoopLife.apk` via GitHub Releases.

## Security notes
- Passwords hashed with Argon2id. Recovery keys hashed. No plaintext secrets stored.
- Per-user data isolation enforced on the server (every query scoped by authenticated user id).
- Input validated with zod; parameterized SQL queries only.
- Auth endpoints rate-limited; generic login errors.
- HTTPS in production, Helmet security headers, strict CORS.
- Tokens: short-lived JWT access tokens + rotating refresh tokens stored hashed server-side.
- No secrets in repo. Use env vars. See `.env.example`.

## Environment variables
See `.env.example` (app) and `backend/.env.example` (API). Never commit real secrets.

## Versioning
Semver. Current version: **1.0.0** (shown in Settings). Update `app.json` `version`/`android.versionCode` and `package.json` for releases.

## License
Private project deliverable.

