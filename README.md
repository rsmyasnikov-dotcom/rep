# FX Limit Planner Pro

Mobile-first static dashboard for conservative Forex day-trading analysis. The app is designed to be opened from an Android phone via URL and helps a trader validate a `buy_limit`, `sell_limit`, or strict `no_trade` decision.

## Features

- Conservative setup scoring based on D1/H4/H1 alignment.
- News-lock filter that blocks new entries when a high-impact event is too close.
- Value-zone aware entry planning with RR validation.
- JSON and text prompt output for automation or LLM workflows.
- Responsive layout for phone screens.

## Run locally

Because the app is static, any simple web server works.

### Python

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Notes

This demo does **not** connect to live broker or news APIs yet. It provides a better mobile workflow and a structured decision engine that can later be wired to live market data.
