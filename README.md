# Flow — Personal Habit Tracker (Web & iPhone PWA)

A lightweight, zero-dependency habit tracker built with Node.js and modern web standards.

## Features
- **Single-User Authentication**: First-run account creation, password hashing (`scrypt`), and signed `HttpOnly` session cookies (`30` days).
- **Habit Tracking**: Add habits with custom icons and colors, check/uncheck daily completions, view a 7-day strip, track streaks, and remove habits.
- **iPhone PWA Ready**: Includes `manifest.webmanifest`, `apple-touch-icon.png`, iOS standalone meta tags, safe-area inset support, and a service worker (`sw.js`).

## Run Locally

```bash
npm start
```

Open `http://localhost:3000` in your browser. On your first visit, you'll be prompted to create your single-user username and password.

## Use on iPhone (PWA)
1. Ensure your iPhone and Mac are on the same Wi-Fi network (or deploy to any Node.js host with HTTPS).
2. Find your Mac's local IP (e.g. `ipconfig getifaddr en0`) and open `http://<your-mac-ip>:3000` in **Safari** on your iPhone.
3. Tap the **Share** button in Safari and select **Add to Home Screen**.
4. Launch **Flow** from your iPhone Home Screen like a native app.

> Note: On local HTTP (`http://<ip>:3000`), iPhone Home Screen standalone mode works, while full offline Service Worker caching requires HTTPS (or `localhost`).

## Run Tests

```bash
npm test
```
