import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import {
  AnalyzedStock,
  DEFAULT_STRATEGY_PARAMS,
  OHLCVBar,
  StockMetadata,
  StrategyParams,
} from '../shared/types';
import { analyzeStockMTF } from '../shared/pineEngine';
import { BENCHMARK_INDEX, MARKET_INDICES, NSE_SUBSECTORS, STOCK_UNIVERSE } from '../shared/universe';
import { generateSeededBars } from './seedGenerator';
import {
  loadAllCachedNseBundles,
  NseDayBundle,
  syncRecentNseDays,
} from './nseFetcher';
import { NseDailyScheduler } from './scheduler';
import { fetchYahooDailyBars, readCachedSeries } from './yahooFetcher';
import { pipeAgentUIStreamToResponse } from 'ai';
import { createStockAnalystAgent } from './aiAgent';

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

interface SeriesEntry {
  meta: StockMetadata;
  bars: OHLCVBar[];
  source: 'live' | 'seeded';
}

const stockSeriesStore = new Map<string, SeriesEntry>();
const indexSeriesStore = new Map<string, SeriesEntry>();
const customStocks: StockMetadata[] = [];
let cachedBundles: NseDayBundle[] = [];
let storeVersion = 0;
const screenerEvalCache = new Map<string, ReturnType<typeof computeScreenerResponse>>();

function mergeBarsWithNse(
  existing: OHLCVBar[],
  nseBars: OHLCVBar[],
  wasSeeded: boolean
): OHLCVBar[] {
  if (nseBars.length === 0) return existing;

  const sortedNse = [...nseBars].sort((a, b) => a.time.localeCompare(b.time));
  const firstNseDate = sortedNse[0].time;
  const nseMap = new Map(sortedNse.map((b) => [b.time, b]));

  let prefix = existing.filter((b) => b.time < firstNseDate && !nseMap.has(b.time));

  if (wasSeeded && prefix.length > 0 && sortedNse[0].close > 0) {
    const anchorClose = prefix[prefix.length - 1].close;
    const ratio = anchorClose > 0 ? sortedNse[0].open / anchorClose : 1;
    if (Number.isFinite(ratio) && ratio > 0 && Math.abs(ratio - 1) > 0.02) {
      prefix = prefix.map((b) => ({
        ...b,
        open: Number((b.open * ratio).toFixed(2)),
        high: Number((b.high * ratio).toFixed(2)),
        low: Number((b.low * ratio).toFixed(2)),
        close: Number((b.close * ratio).toFixed(2)),
      }));
    }
  }

  const combinedMap = new Map<string, OHLCVBar>();
  for (const b of prefix) combinedMap.set(b.time, b);
  for (const b of existing) {
    if (b.time >= firstNseDate && !nseMap.has(b.time)) combinedMap.set(b.time, b);
  }
  for (const b of sortedNse) combinedMap.set(b.time, b);

  return Array.from(combinedMap.values()).sort((a, b) => a.time.localeCompare(b.time));
}

function applyNseBundlesToStores(bundles: NseDayBundle[]) {
  cachedBundles = bundles;
  if (bundles.length === 0) return { stocksUpdated: 0, indicesUpdated: 0 };

  let stocksUpdated = 0;
  let indicesUpdated = 0;

  for (const [sym, entry] of stockSeriesStore.entries()) {
    const nseBars: OHLCVBar[] = [];
    for (const bundle of bundles) {
      const row = bundle.equities[sym];
      if (row) nseBars.push(row.bar);
    }
    if (nseBars.length > 0) {
      const merged = mergeBarsWithNse(entry.bars, nseBars, entry.source === 'seeded');
      stockSeriesStore.set(sym, { meta: entry.meta, bars: merged, source: 'live' });
      stocksUpdated++;
    }
  }

  // Register all remaining NSE EQ stocks from Bhavcopy with >= 55 trading days
  const latestBundle = bundles[bundles.length - 1];
  if (latestBundle) {
    for (const [sym, latestRow] of Object.entries(latestBundle.equities)) {
      if (latestRow.series !== 'EQ' || stockSeriesStore.has(sym)) continue;
      const nseBars: OHLCVBar[] = [];
      for (const bundle of bundles) {
        const row = bundle.equities[sym];
        if (row) nseBars.push(row.bar);
      }
      if (nseBars.length >= 55) {
        nseBars.sort((a, b) => a.time.localeCompare(b.time));
        const avgTurnover =
          (latestRow.bar.close * latestRow.bar.volume) / 1e7; // Cr
        const mc: StockMetadata['mc'] =
          avgTurnover >= 120 ? 'Large Cap' : avgTurnover >= 25 ? 'Mid Cap' : 'Small Cap';
        stockSeriesStore.set(sym, {
          meta: {
            symbol: sym,
            yahooSymbol: `${sym}.NS`,
            name: sym,
            sector: 'NSE Listed',
            subSector: 'EQ Series',
            mc,
          },
          bars: nseBars,
          source: 'live',
        });
        stocksUpdated++;
      }
    }
  }

  for (const [sym, entry] of indexSeriesStore.entries()) {
    const nseBars: OHLCVBar[] = [];
    let latestPe = entry.meta.pe;
    for (const bundle of bundles) {
      const row = bundle.indices[sym];
      if (row) {
        nseBars.push(row.bar);
        if (row.pe !== undefined) latestPe = row.pe;
      }
    }
    if (nseBars.length > 0) {
      const merged = mergeBarsWithNse(entry.bars, nseBars, entry.source === 'seeded');
      indexSeriesStore.set(sym, {
        meta: { ...entry.meta, pe: latestPe },
        bars: merged,
        source: 'live',
      });
      indicesUpdated++;
    }
  }

  storeVersion++;
  screenerEvalCache.clear();
  return { stocksUpdated, indicesUpdated };
}

async function initStore() {
  for (const idx of MARKET_INDICES) {
    const cached = await readCachedSeries(idx.yahooSymbol);
    indexSeriesStore.set(idx.symbol, {
      meta: idx,
      bars: cached ?? generateSeededBars(idx),
      source: cached ? 'live' : 'seeded',
    });
  }
  for (const st of STOCK_UNIVERSE) {
    const cached = await readCachedSeries(st.yahooSymbol);
    stockSeriesStore.set(st.symbol, {
      meta: st,
      bars: cached ?? generateSeededBars(st),
      source: cached ? 'live' : 'seeded',
    });
  }

  const nseBundles = await loadAllCachedNseBundles();
  applyNseBundlesToStores(nseBundles);
}

const scheduler = new NseDailyScheduler(async () => {
  const daysBack = process.env.VERCEL ? 7 : 120;
  const syncRes = await syncRecentNseDays(daysBack);
  const allBundles = await loadAllCachedNseBundles();
  const { stocksUpdated, indicesUpdated } = applyNseBundlesToStores(allBundles);

  const summary = syncRes.latestNseDate
    ? `NSE EOD synced up to ${syncRes.latestNseDate} (${stocksUpdated}/${stockSeriesStore.size} stocks, ${indicesUpdated}/${indexSeriesStore.size} indices)`
    : 'NSE website sync attempted — using cached/seeded bars';

  return {
    latestNseDate: syncRes.latestNseDate,
    totalCachedDates: syncRes.totalCachedDates,
    summary,
  };
});

function getBenchBars(): OHLCVBar[] {
  return (
    indexSeriesStore.get(BENCHMARK_INDEX.symbol)?.bars ??
    generateSeededBars(BENCHMARK_INDEX)
  );
}

function r2(n: number): number {
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

function slimLatest(l: AnalyzedStock['mtf']['D']['latest']): AnalyzedStock['mtf']['D']['latest'] {
  return {
    time: l.time,
    close: r2(l.close),
    volume: l.volume,
    buyTier: l.buyTier,
    sellTier: l.sellTier,
    newBuyTier: l.newBuyTier,
    newSellTier: l.newSellTier,
    rsiVal: r2(l.rsiVal),
    adxVal: r2(l.adxVal),
    ema21: r2(l.ema21),
    emaFast: r2(l.emaFast),
    emaSlow: r2(l.emaSlow),
    dcBreakUp: l.dcBreakUp,
    dcBreakDown: l.dcBreakDown,
    psarDir: l.psarDir,
    psarFlip: l.psarFlip,
    sqzVal: r2(l.sqzVal),
    sqzOn: l.sqzOn,
    sqzOff: l.sqzOff,
    avgVol: Math.round(l.avgVol),
    volRatio: r2(l.volRatio),
    rsScore: r2(l.rsScore),
    isOutperforming: l.isOutperforming,
  } as AnalyzedStock['mtf']['D']['latest'];
}

function stripBarArrays(stock: AnalyzedStock): AnalyzedStock {
  return {
    ...stock,
    cmp: r2(stock.cmp),
    chg1D: r2(stock.chg1D),
    chg1W: r2(stock.chg1W),
    chg1M: r2(stock.chg1M),
    chg3M: r2(stock.chg3M),
    chg6M: r2(stock.chg6M),
    chg1Y: r2(stock.chg1Y),
    high52W: r2(stock.high52W),
    low52W: r2(stock.low52W),
    distFrom52H: r2(stock.distFrom52H),
    bullScore: r2(stock.bullScore),
    mtf: {
      D: { ...stock.mtf.D, prevClose: r2(stock.mtf.D.prevClose), chgPct: r2(stock.mtf.D.chgPct), latest: slimLatest(stock.mtf.D.latest), bars: [] },
      W: { ...stock.mtf.W, prevClose: r2(stock.mtf.W.prevClose), chgPct: r2(stock.mtf.W.chgPct), latest: slimLatest(stock.mtf.W.latest), bars: [] },
      M: { ...stock.mtf.M, prevClose: r2(stock.mtf.M.prevClose), chgPct: r2(stock.mtf.M.chgPct), latest: slimLatest(stock.mtf.M.latest), bars: [] },
    },
  };
}

function buildMarketBreadth(stocks: AnalyzedStock[]) {
  const countTF = (tf: 'D' | 'W' | 'M') => {
    let buy = 0;
    let sell = 0;
    let squeezeOn = 0;
    let donBreak = 0;
    for (const s of stocks) {
      const snap = s.mtf[tf].latest;
      if (snap.buyTier > 0) buy++;
      if (snap.sellTier > 0) sell++;
      if (snap.sqzOn) squeezeOn++;
      if (snap.dcBreakUp) donBreak++;
    }
    return {
      tf,
      buy,
      sell,
      neutral: stocks.length - buy - sell,
      squeezeOn,
      donBreak,
      bullPct: stocks.length > 0 ? Math.round((buy / stocks.length) * 100) : 0,
    };
  };

  return {
    D: countTF('D'),
    W: countTF('W'),
    M: countTF('M'),
    totalStocks: stocks.length,
  };
}

function buildSectorSummaries(stocks: AnalyzedStock[]) {
  const bySector = new Map<string, AnalyzedStock[]>();
  for (const s of stocks) {
    if (s.sector === 'NSE Listed') continue;
    const arr = bySector.get(s.sector) ?? [];
    arr.push(s);
    bySector.set(s.sector, arr);
  }

  return Array.from(bySector.entries())
    .map(([sector, list]) => {
      const avg = (fn: (s: AnalyzedStock) => number) =>
        list.reduce((acc, item) => acc + fn(item), 0) / list.length;

      const dBull = list.filter((s) => s.mtf.D.latest.buyTier > 0).length;
      const wBull = list.filter((s) => s.mtf.W.latest.buyTier > 0).length;
      const mBull = list.filter((s) => s.mtf.M.latest.buyTier > 0).length;
      const percentile = Math.round(avg((s) => s.percentile));

      return {
        sector,
        count: list.length,
        cmp: Number(avg((s) => s.cmp).toFixed(2)),
        percentile,
        trend: percentile >= 60 ? 'UP' : percentile <= 40 ? 'DOWN' : 'SIDEWAYS',
        dBullPct: Math.round((dBull / list.length) * 100),
        wBullPct: Math.round((wBull / list.length) * 100),
        mBullPct: Math.round((mBull / list.length) * 100),
        chg1D: Number(avg((s) => s.chg1D).toFixed(2)),
        chg1W: Number(avg((s) => s.chg1W).toFixed(2)),
        chg1M: Number(avg((s) => s.chg1M).toFixed(2)),
        chg3M: Number(avg((s) => s.chg3M).toFixed(2)),
        chg6M: Number(avg((s) => s.chg6M).toFixed(2)),
        chg1Y: Number(avg((s) => s.chg1Y).toFixed(2)),
      };
    })
    .sort((a, b) => b.percentile - a.percentile);
}

function buildSubSectorHeatmap(stocks: AnalyzedStock[]) {
  const bySub = new Map<string, AnalyzedStock[]>();
  for (const s of stocks) {
    const key = `${s.sector}::${s.subSector}`;
    const arr = bySub.get(key) ?? [];
    arr.push(s);
    bySub.set(key, arr);
  }

  return NSE_SUBSECTORS.map((entry) => {
    const key = `${entry.sector}::${entry.subSector}`;
    const list = bySub.get(key) ?? [];

    const pctBull = (tf: 'D' | 'W' | 'M', offset = 0) => {
      if (list.length === 0) return 0;
      let bull = 0;
      for (const s of list) {
        const bars = s.mtf[tf].bars;
        const bar = bars[Math.max(0, bars.length - 1 - offset)];
        if (bar && bar.buyTier > 0) bull++;
      }
      return Math.round((bull / list.length) * 100);
    };

    const dPct = pctBull('D', 0);
    const wPct = pctBull('W', 0);
    const mPct = pctBull('M', 0);
    const prevWPct = pctBull('W', 1);
    const trackedBull = list.filter(
      (s) => s.mtf.D.latest.buyTier > 0 || s.mtf.W.latest.buyTier > 0
    ).length;
    const trendRatio = list.length > 0 ? trackedBull / list.length : 0;
    const trendCount = Math.round(trendRatio * entry.nseCount);
    const rsOutperformPct =
      list.length > 0
        ? Math.round(
            (list.filter((s) => s.mtf.D.latest.isOutperforming).length / list.length) * 100
          )
        : 0;

    return {
      sector: entry.sector,
      subSector: entry.subSector,
      total: entry.nseCount,
      trackedCount: list.length,
      trendCount,
      dayPct: dPct,
      weekPct: wPct,
      monthPct: mPct,
      prevWeekPct: prevWPct,
      rsPct: rsOutperformPct,
      strengthBucket:
        wPct >= 50 || dPct >= 50
          ? 'Strong'
          : wPct >= 21 || dPct >= 21
          ? 'Moderate'
          : 'Weak',
    };
  }).sort((a, b) => a.sector.localeCompare(b.sector) || a.subSector.localeCompare(b.subSector));
}

function computeScreenerResponse(params: StrategyParams, asOfDate?: string) {
  const benchBars = getBenchBars();
  const availableDates = benchBars
    .slice(Math.max(0, benchBars.length - 260))
    .map((b) => b.time)
    .reverse();

  let effectiveDate = availableDates[0] || '2026-12-08';
  if (asOfDate) {
    const matched = availableDates.find((d) => d <= asOfDate);
    effectiveDate = matched || availableDates[availableDates.length - 1] || effectiveDate;
  }

  const indices = Array.from(indexSeriesStore.values()).map((entry) =>
    stripBarArrays(
      analyzeStockMTF(entry.meta, entry.bars, benchBars, params, entry.source, effectiveDate)
    )
  );

  const fullStocks = Array.from(stockSeriesStore.values()).map((entry) =>
    analyzeStockMTF(entry.meta, entry.bars, benchBars, params, entry.source, effectiveDate)
  );

  const sectors = buildSectorSummaries(fullStocks);
  const subSectors = buildSubSectorHeatmap(fullStocks);
  const breadth = buildMarketBreadth(fullStocks);

  // Keep all mapped/custom stocks plus active NSE EQ signal/shocker/reversal movers
  // so response JSON always stays safely under Vercel's 4.5 MB limit.
  const isScreenerActive = (s: AnalyzedStock) => {
    if (s.sector !== 'NSE Listed') return true;
    const d = s.mtf.D;
    const w = s.mtf.W;
    const m = s.mtf.M;
    return (
      (d.latest.ema21 > d.latest.emaSlow &&
        d.latest.close > d.latest.ema21 &&
        d.latest.volRatio > 4 &&
        d.chgPct > 0) ||
      d.latest.volRatio > 2 ||
      w.latest.volRatio > 2 ||
      d.chgPct > 4 ||
      w.chgPct > 12.5 ||
      m.chgPct > 25 ||
      100 + d.latest.rsScore > 100 ||
      100 + w.latest.rsScore > 100 ||
      d.reversal !== null ||
      w.reversal !== null ||
      d.latest.buyTier >= 2 ||
      d.latest.dcBreakUp ||
      d.latest.sqzOn
    );
  };

  const compactStocks = fullStocks.filter(isScreenerActive).map(stripBarArrays);

  return {
    asOfDate: effectiveDate,
    availableDates,
    totalNseListed: NSE_SUBSECTORS.reduce((acc, s) => acc + s.nseCount, 0),
    liveCount: fullStocks.filter((s) => s.dataSource === 'live').length,
    totalStocks: fullStocks.length,
    breadth,
    indices,
    sectors,
    subSectors,
    stocks: compactStocks,
  };
}

function evaluateScreener(params: StrategyParams, asOfDate?: string) {
  const key = `${storeVersion}::${asOfDate || 'latest'}::${JSON.stringify(params)}`;
  const cached = screenerEvalCache.get(key);
  if (cached) return cached;
  const computed = computeScreenerResponse(params, asOfDate);
  if (screenerEvalCache.size > 12) screenerEvalCache.clear();
  screenerEvalCache.set(key, computed);
  return computed;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, stocks: stockSeriesStore.size, indices: indexSeriesStore.size });
});

app.get('/api/screener', (req, res) => {
  const asOfDate = typeof req.query.asOfDate === 'string' ? req.query.asOfDate : undefined;
  res.json(evaluateScreener(DEFAULT_STRATEGY_PARAMS, asOfDate));
});

app.post('/api/screener/analyze', (req, res) => {
  const body = req.body as { params?: Partial<StrategyParams>; asOfDate?: string };
  const merged: StrategyParams = { ...DEFAULT_STRATEGY_PARAMS, ...(body.params ?? {}) };
  res.json(evaluateScreener(merged, body.asOfDate));
});

app.get('/api/stock/:symbol', (req, res) => {
  const sym = req.params.symbol.toUpperCase();
  const asOfDate = typeof req.query.asOfDate === 'string' ? req.query.asOfDate : undefined;
  const entry = stockSeriesStore.get(sym) ?? indexSeriesStore.get(sym);
  if (!entry) {
    res.status(404).json({ error: `Symbol ${sym} not found` });
    return;
  }
  const analyzed = analyzeStockMTF(
    entry.meta,
    entry.bars,
    getBenchBars(),
    DEFAULT_STRATEGY_PARAMS,
    entry.source,
    asOfDate
  );
  res.json(analyzed);
});

app.post('/api/stock/:symbol', (req, res) => {
  const sym = req.params.symbol.toUpperCase();
  const body = req.body as { params?: Partial<StrategyParams>; asOfDate?: string };
  const entry = stockSeriesStore.get(sym) ?? indexSeriesStore.get(sym);
  if (!entry) {
    res.status(404).json({ error: `Symbol ${sym} not found` });
    return;
  }
  const merged: StrategyParams = { ...DEFAULT_STRATEGY_PARAMS, ...(body.params ?? {}) };
  const analyzed = analyzeStockMTF(
    entry.meta,
    entry.bars,
    getBenchBars(),
    merged,
    entry.source,
    body.asOfDate
  );
  res.json(analyzed);
});

app.post('/api/stock/custom', async (req, res) => {
  const body = req.body as {
    symbol?: string;
    sector?: string;
    subSector?: string;
    mc?: StockMetadata['mc'];
  };
  const raw = (body.symbol || '').trim().toUpperCase();
  if (!raw) {
    res.status(400).json({ error: 'Symbol is required' });
    return;
  }
  const cleanSymbol = raw.replace(/\.NS$|\.BO$/i, '');
  const yahooSymbol = raw.includes('.') || raw.startsWith('^') ? raw : `${cleanSymbol}.NS`;

  const meta: StockMetadata = {
    symbol: cleanSymbol,
    yahooSymbol,
    name: `${cleanSymbol} (Custom)`,
    sector: body.sector || 'Custom Watchlist',
    subSector: body.subSector || 'User Added',
    mc: body.mc || 'Mid Cap',
  };

  const nseBars: OHLCVBar[] = [];
  for (const bundle of cachedBundles) {
    const row = bundle.equities[cleanSymbol];
    if (row) nseBars.push(row.bar);
  }

  const liveBars = nseBars.length > 0 ? null : await fetchYahooDailyBars(yahooSymbol);
  const baseBars = liveBars ?? generateSeededBars(meta);
  const bars = nseBars.length > 0 ? mergeBarsWithNse(baseBars, nseBars, !liveBars) : baseBars;
  const source: 'live' | 'seeded' = nseBars.length > 0 || liveBars ? 'live' : 'seeded';

  stockSeriesStore.set(cleanSymbol, { meta, bars, source });
  if (!customStocks.some((s) => s.symbol === cleanSymbol)) {
    customStocks.push(meta);
  }

  const analyzed = analyzeStockMTF(
    meta,
    bars,
    getBenchBars(),
    DEFAULT_STRATEGY_PARAMS,
    source
  );
  res.json({ ok: true, source, stock: stripBarArrays(analyzed) });
});

app.get('/api/scheduler/status', (_req, res) => {
  res.json(scheduler.getState());
});

app.post('/api/scheduler/toggle', async (req, res) => {
  const body = req.body as { enabled?: boolean };
  const next = await scheduler.setEnabled(Boolean(body.enabled));
  res.json(next);
});

app.get('/api/cron/nse-sync', async (_req, res) => {
  const state = await scheduler.runNow('Scheduled 5:00 PM IST Cron sync');
  res.json({ ok: state.lastStatus !== 'error', scheduler: state });
});

app.post('/api/refresh-nse', async (_req, res) => {
  const state = await scheduler.runNow('Manual NSE sync');
  res.json({
    ok: state.lastStatus !== 'error',
    scheduler: state,
    snapshot: evaluateScreener(DEFAULT_STRATEGY_PARAMS),
  });
});

app.post('/api/refresh-live', async (_req, res) => {
  const state = await scheduler.runNow('Manual NSE sync');
  res.json({
    ok: state.lastStatus !== 'error',
    updated: stockSeriesStore.size,
    failed: 0,
    scheduler: state,
    snapshot: evaluateScreener(DEFAULT_STRATEGY_PARAMS),
  });
});

app.get('/api/agent/status', (req, res) => {
  const hasGatewayKey = Boolean(process.env.AI_GATEWAY_API_KEY);
  const headerOidc = req.headers['x-vercel-oidc-token'];
  const hasOidc = Boolean(
    process.env.VERCEL_OIDC_TOKEN || (typeof headerOidc === 'string' && headerOidc.length > 0)
  );
  res.json({
    configured: hasGatewayKey || hasOidc,
    authMode: hasGatewayKey ? 'AI_GATEWAY_API_KEY' : hasOidc ? 'VERCEL_OIDC' : 'unconfigured',
    model: process.env.AI_GATEWAY_MODEL || 'google/gemini-2.5-flash',
  });
});

app.post('/api/agent/chat', async (req, res) => {
  const { messages, asOfDate } = req.body as {
    messages?: unknown[];
    asOfDate?: string;
  };
  if (!Array.isArray(messages)) {
    res.status(400).json({ error: 'messages array is required' });
    return;
  }

  const headerOidc = req.headers['x-vercel-oidc-token'];
  if (typeof headerOidc === 'string' && headerOidc.length > 0) {
    process.env.VERCEL_OIDC_TOKEN = headerOidc;
  }

  if (!process.env.AI_GATEWAY_API_KEY && !process.env.VERCEL_OIDC_TOKEN) {
    res.status(400).json({
      error:
        'AI Gateway authentication is missing. In Vercel Dashboard → Project Settings → Security, enable Vercel OIDC (or add AI_GATEWAY_API_KEY in Environment Variables) and redeploy.',
    });
    return;
  }

  try {
    const agent = createStockAnalystAgent(() =>
      evaluateScreener(DEFAULT_STRATEGY_PARAMS, asOfDate)
    );
    await pipeAgentUIStreamToResponse({
      response: res,
      agent,
      uiMessages: messages,
      onError: (err) => {
        console.error('[AI Agent Error]', err);
        if (err instanceof Error) {
          const status = (err as { statusCode?: number }).statusCode;
          return status ? `${err.message} (HTTP ${status})` : err.message;
        }
        return typeof err === 'string' ? err : 'AI Agent stream failed';
      },
    });
  } catch (err) {
    if (!res.headersSent) {
      res.status(500).json({ error: (err as Error).message || 'AI Agent failed' });
    }
  }
});

const distDir = path.resolve(process.cwd(), 'dist');
if (!process.env.VERCEL && fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

let readyPromise: Promise<void> | null = null;

export function ensureAppReady(): Promise<void> {
  if (!readyPromise) {
    readyPromise = (async () => {
      await initStore();
      const latestNse =
        cachedBundles.length > 0 ? cachedBundles[cachedBundles.length - 1].date : null;
      await scheduler.init(latestNse, cachedBundles.length);
    })();
  }
  return readyPromise;
}

const PORT = Number(process.env.PORT) || 3001;

if (!process.env.VERCEL) {
  ensureAppReady().then(() => {
    app.listen(PORT, () => {
      console.log(`Smart Stock Analyser API running on http://localhost:${PORT}`);
      console.log(`NSE Scheduler: ${scheduler.getState().scheduleLabel}`);
    });
  });
}

export default app;
