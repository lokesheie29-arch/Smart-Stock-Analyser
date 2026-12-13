import fs from 'node:fs/promises';
import path from 'node:path';
import { OHLCVBar } from '../shared/types';

const CACHE_DIR = process.env.VERCEL
  ? path.join('/tmp', 'smart-stock-cache')
  : path.resolve(process.cwd(), 'server', 'cache');
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

interface CachedSeries {
  fetchedAt: number;
  symbol: string;
  bars: OHLCVBar[];
}

async function ensureCacheDir() {
  await fs.mkdir(CACHE_DIR, { recursive: true });
}

function cachePath(yahooSymbol: string): string {
  const safe = yahooSymbol.replace(/[^a-zA-Z0-9._-]/g, '_');
  return path.join(CACHE_DIR, `${safe}.json`);
}

export async function readCachedSeries(yahooSymbol: string): Promise<OHLCVBar[] | null> {
  try {
    const raw = await fs.readFile(cachePath(yahooSymbol), 'utf8');
    const parsed = JSON.parse(raw) as CachedSeries;
    if (Date.now() - parsed.fetchedAt < CACHE_TTL_MS && parsed.bars.length > 60) {
      return parsed.bars;
    }
    return null;
  } catch {
    return null;
  }
}

export async function fetchYahooDailyBars(yahooSymbol: string): Promise<OHLCVBar[] | null> {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      yahooSymbol
    )}?interval=1d&range=5y`;

    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) return null;
    const json = (await res.json()) as {
      chart?: {
        result?: Array<{
          timestamp?: number[];
          indicators?: {
            quote?: Array<{
              open?: Array<number | null>;
              high?: Array<number | null>;
              low?: Array<number | null>;
              close?: Array<number | null>;
              volume?: Array<number | null>;
            }>;
          };
        }>;
      };
    };

    const result = json.chart?.result?.[0];
    const timestamps = result?.timestamp;
    const quote = result?.indicators?.quote?.[0];
    if (!timestamps || !quote) return null;

    const bars: OHLCVBar[] = [];
    for (let i = 0; i < timestamps.length; i++) {
      const o = quote.open?.[i];
      const h = quote.high?.[i];
      const l = quote.low?.[i];
      const c = quote.close?.[i];
      const v = quote.volume?.[i] ?? 0;
      if (
        o == null ||
        h == null ||
        l == null ||
        c == null ||
        !Number.isFinite(o) ||
        !Number.isFinite(h) ||
        !Number.isFinite(l) ||
        !Number.isFinite(c)
      ) {
        continue;
      }
      const dateStr = new Date(timestamps[i] * 1000).toISOString().slice(0, 10);
      bars.push({
        time: dateStr,
        open: Number(o.toFixed(2)),
        high: Number(h.toFixed(2)),
        low: Number(l.toFixed(2)),
        close: Number(c.toFixed(2)),
        volume: Math.max(0, Math.round(v)),
      });
    }

    if (bars.length < 60) return null;

    await ensureCacheDir();
    await fs.writeFile(
      cachePath(yahooSymbol),
      JSON.stringify({ fetchedAt: Date.now(), symbol: yahooSymbol, bars }),
      'utf8'
    );
    return bars;
  } catch {
    return null;
  }
}
