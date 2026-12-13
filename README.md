# Smart Stock Analyser (MTF NSE Analytics)

Multi-timeframe (**Day · Week · Month**) Indian stock market analyser & screener powered by Pine Script v6 indicator logic and official NSE website EOD data.

## Features

- **Screens (`Day` · `Week` · `Month`)**:
  - **Trending**: Strict uptrend stocks where `CMP > EMA 21 > EMA 50` and `Volume > 4.0× Avg Volume`, ranked high to low.
  - **Price Shockers**: `Day > +4%`, `Week > +12.5%`, `Month > +25%` sorted high to low.
  - **Volume Shockers**: `Volume > 2.0× 20-bar Average Volume` sorted high to low.
  - **Relative Performance**: Relative Strength `> 100%` vs Nifty 50 (`Short Term` & `Long Term`).
  - **Squeeze & Breakouts**: LazyBear Squeeze `ON/OFF`, Donchian `(20)` Breakouts (`D`), and Parabolic SAR flips.
  - **Historical Date Replay**: Select previous NSE trading dates (`-1D`, `-1W`, `-1M`, `-3M`, `-6M`, or custom date).
- **Trend Reversal (`S1/S2/S3 → B1/B2/B3`)**: Dedicated module tracking stocks converting from bearish `S1–S3` into bullish `B1–B3` across Day, Week, and Month.
- **Outlook**: Market Outlook (Nifty 50, Next 50, Nifty 500, Midcap 100, Smallcap 100, Microcap 250), Sector Outlook (21 sectors), and Sub-Sector Outlook (72 NSE sub-sectors with full NSE listed counts & heatmaps).
- **Long Term & Stock Alerts**: Weekly + Monthly alignment screener, 52W High/Low tracker, and SL/PT/Signal Stock Alerts.
- **Interactive MTF Chart**: TradingView `lightweight-charts` candlesticks with `B1–B3` / `S1–S3` / `D` markers, Donchian Channel, `EMA 21 / 50`, Parabolic SAR, 52W High/Low lines, Squeeze Momentum histogram, and Pine Script MTF Dashboard.
- **Official NSE EOD Sync & 5:00 PM IST Scheduler**: Collects NSE CM Bhavcopy and Index EOD CSVs directly from `nseindia.com` / `nsearchives.nseindia.com` automatically every weekday at **5:00 PM IST**.

## Quick Start

```bash
npm install
npm run sync:nse   # Optional: pre-fetch latest NSE Bhavcopy & Index EOD
npm run dev        # Starts Express API (:3001) + Vite React UI (:5173)
```

## Production Build & Start

```bash
npm run build
npm start
```
