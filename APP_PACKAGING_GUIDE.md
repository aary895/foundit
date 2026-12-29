# Running FOUNDIT! as a Real PC & Mobile App (No Extra Tools Needed)

---

## 1. Windows PC App (Ready Now — Zero Installs!)

- **Fast launcher (already built):** `desktop\dist-installer\win-unpacked\FOUNDIT!.exe`
- **Single portable file (74 MB):** `desktop\dist-installer\FOUNDIT.exe`

Double-click either file to run **FOUNDIT!** in its own dedicated native window with zero dev servers, zero browser tabs, and zero extra software. All your reports, chats, and photos persist inside `%APPDATA%\FOUNDIT!`.

---

## 2. Direct Android `.apk` (Free Cloud Build — No Android Studio or Java!)

This repo includes a ready-to-run GitHub Actions workflow ([.github/workflows/build-android-apk.yml](.github/workflows/build-android-apk.yml)) that compiles **`FOUNDIT-Android.apk`** in the cloud for free:

1. **Create a free GitHub repository** and push this `foundit/` folder to `main`.
2. *(Recommended so your phone connects from anywhere)* **Deploy the backend free on Render** using the included [render.yaml](render.yaml) — it gives you a live HTTPS URL like `https://foundit-app.onrender.com`.
3. In GitHub, open the **Actions** tab → select **Build Android APK** → click **Run workflow** → paste your Render HTTPS URL into `backend_url` → click **Run workflow**.
4. Wait ~3–4 minutes → scroll down to **Artifacts** → download **`FOUNDIT-Android-APK`** → unzip it on your Android phone and tap **`FOUNDIT-Android.apk`** to install!

*(You can also save your Render URL once under GitHub **Settings → Secrets and variables → Actions → Variables** as `FOUNDIT_BACKEND_URL`, so every future push builds a fresh APK automatically.)*

---

## 3. Instant iPhone & Android Home-Screen App (Zero APK Needed)

Once deployed on Render (HTTPS), open that link once in **Safari (iPhone)** or **Chrome (Android)** and tap **Add to Home Screen / Install App**. It opens full-screen with the **FOUNDIT!** icon and native bottom tab bar (`Home`, `Browse`, `Report`, `Matches`, `Chat`).

---

## 4. Optional Local Developer Alternatives

- **Electron dev launch:** `npm run start:desktop` or double-click `desktop/Launch-FOUNDIT.bat`.
- **Rebuild portable `.exe`:** `npm run build:exe`.
- **React Native / Expo starter:** `mobile/` (`cd mobile && npm install && npm start`).
