# FX Scanner Pro URL

URL-friendly static Forex scanner inspired by a richer mobile React layout, but implemented in plain HTML/CSS/JS so it can be deployed without Node.js and opened from Android by URL.

## What changed

- Rebuilt the UI into a multi-tab scanner: **Scan / Multi / Alerts / History**.
- Added a richer result renderer with cards for:
  - market regime,
  - confidence breakdown,
  - no-trade state,
  - OB/FVG SVG map,
  - key levels,
  - news,
  - MTF,
  - setup cards for buy/sell limit.
- Added local persistence with `localStorage` for:
  - scan history,
  - entry alerts,
  - endpoint/model/key settings.
- Added two run modes:
  - **Demo / offline** — works immediately after deploy,
  - **Proxy endpoint** — accepts AI JSON from your own backend/proxy.

## Important

This is still a **static frontend**.

That means:
- it works by URL,
- it can be hosted for free,
- but for real live AI requests you should use **your own proxy endpoint**,
- because exposing a raw API key in a public browser app is unsafe.

## Run locally on Windows

### Easiest way

Double-click:

```txt
start_windows.bat
```

Then open:

```txt
http://127.0.0.1:8000
```

### If needed manually

```bash
py serve.py
```

or:

```bash
python serve.py
```

## Run locally on macOS / Linux

```bash
python3 serve.py
```

Then open:

```txt
http://127.0.0.1:8000
```

## Deploy for free by URL

Because the app is static, you can deploy it on:

- Netlify Drop
- GitHub Pages
- Cloudflare Pages

Files required for hosting:

```txt
index.html
styles.css
app.js
```

## Recommended real-world architecture

If you want the scanner to use real live AI + web search safely:

1. Host this frontend statically.
2. Create a small backend/proxy endpoint.
3. Let the browser call **your proxy**, not Anthropic directly.
4. The proxy adds the secret API key and returns raw JSON to the frontend.

That architecture keeps the app URL-accessible on Android while avoiding secret leakage.

## Notes

- Demo mode is included so the UI works immediately after deploy.
- Alerts and history are stored in the browser only.
- This project is for informational workflow support and not financial advice.
