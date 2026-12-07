# RELEASE STEPS (manual / external actions)

This project is built and tested locally. The steps below require human action (accounts, logins, 2FA, secrets) and cannot be completed by the agent.

## 1) Create/secure secrets (do NOT commit)
- Generate strong secrets (32+ chars random):
  - `JWT_ACCESS_SECRET`
  - `JWT_REFRESH_SECRET`
- Keep them in your hosting provider's environment variables only.

## 2) Backend hosting (free) — Neon + Render
1. Create a free PostgreSQL database at https://neon.tech
   - Copy the connection string (use the pooled/ssl connection string if provided).
2. Push this repo to GitHub (private or public).
3. Create a Render Web Service (https://render.com) from the repo.
   - Root directory: `backend`
   - Build command: `npm install && npm run build`
   - Start command: `npm run start`
   - Health check path: `/api/health`
   - Environment variables:
     - `NODE_ENV=production`
     - `DATABASE_URL=<your Neon connection string>`
     - `JWT_ACCESS_SECRET=<random secret>`
     - `JWT_REFRESH_SECRET=<random secret>`
     - `CORS_ORIGIN=https://<your-github-username>.github.io` (and/or your web app URL; comma-separated)
     - `ACCESS_TOKEN_TTL_MINUTES=15`
     - `REFRESH_TOKEN_TTL_DAYS=30`
     - `REFRESH_TOKEN_TTL_DAYS_SHORT=1`
4. Deploy. Migrations run automatically on start (`npm run start` runs the built server which calls migrate).
5. Verify: open `https://<your-render-service>.onrender.com/api/health` -> `{ "ok": true, ... }`

Notes:
- Render free tier sleeps when idle; first request may take 30-60s.
- Keep the DB connection string private.

## 3) Web/PWA hosting (free) — GitHub Pages (for iPhone)
1. In the repo root, create `.env` with:
   `EXPO_PUBLIC_API_URL=https://<your-render-service>.onrender.com`
2. Build the web export:
   ```bash
   npm install
   npx expo export --platform web
   ```
   This creates `dist/`.
3. Publish `dist/` to GitHub Pages:
   - Option A: push `dist/` contents to a `gh-pages` branch and enable Pages.
   - Option B: copy `dist/` contents into `/docs` for Pages (but keep the download page) — easiest is a separate `gh-pages` branch.
   Recommended:
   ```bash
   npm install -g gh-pages
   npx gh-pages -d dist
   ```
4. In GitHub repo Settings → Pages, set source to `gh-pages` branch.
5. Your web app URL will be `https://<username>.github.io/<repo>/`.

iPhone install: open the URL in Safari → Share → Add to Home Screen.

## 4) Android signed release APK (free, no Play Store)

### Option A — Expo EAS (free tier, recommended)
Prereqs: Expo account (free), EAS CLI.

1. Install/login:
   ```bash
   npm install -g eas-cli
   eas login
   ```
2. Set the API URL in `eas.json` (replace `https://YOUR-BACKEND.onrender.com`).
3. Configure project (first time):
   ```bash
   eas build:configure
   ```
4. Build a signed APK:
   ```bash
   eas build -p android --profile preview
   ```
   - When prompted for credentials, let EAS generate an Android keystore (or provide your own).
   - Download the resulting `.apk` when the build finishes.
5. Rename the downloaded file to `LoopLife.apk`.

### Option B — Local build (requires Android SDK/JDK)
1. Install Android Studio + SDK + JDK 17.
2. Generate a keystore (KEEP THIS SAFE, DO NOT COMMIT):
   ```bash
   keytool -genkeypair -v -storetype PKCS12 -keystore looplife-release.keystore -alias looplife -keyalg RSA -keysize 2048 -validity 10000
   ```
3. Create `android/keystore.properties` (DO NOT COMMIT):
   ```
   storePassword=YOUR_STORE_PASSWORD
   keyPassword=YOUR_KEY_PASSWORD
   keyAlias=looplife
   storeFile=../looplife-release.keystore
   ```
4. Prebuild and build:
   ```bash
   npx expo prebuild --platform android
   cd android
   ./gradlew assembleRelease
   ```
5. APK output: `android/app/build/outputs/apk/release/app-release.apk` — rename to `LoopLife.apk`.

## 5) Back up the keystore (CRITICAL)
- Back up `looplife-release.keystore` and its passwords in a secure password manager / offline storage.
- If you lose the keystore or passwords, you **cannot** sign updates with the same key. Users would have to uninstall and reinstall (losing local-only state; server data remains but reinstall is disruptive).
- Never commit the keystore, keystore.properties, or passwords.

## 6) Publish the APK (GitHub Releases, free)
1. In GitHub repo → Releases → "Draft a new release".
2. Tag: `v1.0.0` (target main).
3. Title: `LoopLife v1.0.0`.
4. Upload `LoopLife.apk` as a release asset.
5. Publish release.
6. Update `docs/index.html` download link to your real repo URL:
   `https://github.com/<YOUR_GITHUB_USERNAME>/looplife/releases/latest/download/LoopLife.apk`
7. Enable GitHub Pages for `/docs` (or keep the download page on the Pages site).

## 7) Final configuration checks
- Set real `EXPO_PUBLIC_API_URL` in EAS env / web build env.
- Set CORS_ORIGIN on backend to the exact web app origin(s).
- Confirm HTTPS is used (Render provides it).
- Confirm registration/login works against the deployed backend.
- Confirm "Stay logged in" works on Android APK and web.
- Confirm password recovery (key) works.

## 8) What I (human) must do
- Create Neon/Render/Expo/GitHub accounts and complete any 2FA.
- Provide/enter secrets into hosting dashboards (never into git).
- Run the EAS build or local Android build and accept credential prompts.
- Back up the keystore securely.
- Upload the APK to GitHub Releases.
- Replace placeholder URLs in `docs/index.html`, `README.md`, `eas.json`, and `.env.production.example`.
