import { isStepCount, tool, ToolLoopAgent } from 'ai';
import { z } from 'zod';
import { AnalyzedStock, Timeframe } from '../shared/types';

export interface ScreenerContextData {
  asOfDate: string;
  totalStocks: number;
  breadth: {
    D: { buy: number; sell: number; squeezeOn: number; donBreak: number; bullPct: number };
    W: { buy: number; sell: number; squeezeOn: number; donBreak: number; bullPct: number };
    M: { buy: number; sell: number; squeezeOn: number; donBreak: number; bullPct: number };
  };
  indices: AnalyzedStock[];
  sectors: Array<{
    sector: string;
    percentile: number;
    trend: string;
    chg1D: number;
    chg1W: number;
    chg1M: number;
  }>;
  stocks: AnalyzedStock[];
}

export function createStockAnalystAgent(getScreenerData: () => ScreenerContextData) {
  const model = process.env.AI_GATEWAY_MODEL || 'google/gemini-2.5-flash';

  return new ToolLoopAgent({
    model,
    stopWhen: isStepCount(6),
    instructions: `You are the Smart Stock Analyser AI Assistant for Indian NSE equities across Day (D), Week (W), and Month (M) timeframes.

You have live tools backed by official NSE EOD data and the app's Pine Script v6 MTF engine:
- B1 (Early Buy), B2 (Strong Buy), B3 (Max Breakout Buy)
- S1 (Early Sell), S2 (Strong Sell), S3 (Max Breakdown Sell)
- Donchian (20) Channel & 'D' Breakout
- LazyBear Squeeze Momentum (SQZ ON / OFF)
- Parabolic SAR (BULL / BEAR)
- EMA 21 & EMA 50, ADX (14), RSI (14), Volume Ratio vs 20-bar Avg, 52W High/Low, and RS% vs Nifty 50 (where 100% is parity and >100% outperforms Nifty).

Guidelines:
- Always call the relevant tool(s) before quoting stock prices, signals, or screener lists.
- Never invent stock symbols, prices, or indicator numbers not returned by a tool.
- Format responses cleanly with bullet points or compact tables, always stating the timeframe (Day/Week/Month) and the exact NSE EOD date.
- Remind users briefly that outputs are technical screener analytics, not SEBI-registered investment advice.`,

    tools: {
      getMarketAndSectorOutlook: tool({
        description:
          'Get overall NSE Market Outlook (Nifty 50, Next 50, Midcap 100, Smallcap 100), Day/Week/Month signal breadth, and top/bottom sectors.',
        inputSchema: z.object({
          topSectors: z.number().int().min(3).max(21).optional(),
        }),
        execute: async ({ topSectors = 8 }) => {
          const data = getScreenerData();
          return {
            asOfDate: data.asOfDate,
            totalStocks: data.totalStocks,
            breadth: data.breadth,
            indices: data.indices.map((i) => ({
              symbol: i.symbol,
              name: i.name,
              cmp: i.cmp,
              chg1D: Number(i.chg1D.toFixed(2)),
              chg1W: Number(i.chg1W.toFixed(2)),
              chg1M: Number(i.chg1M.toFixed(2)),
              D: i.mtf.D.shortSignal,
              W: i.mtf.W.shortSignal,
              M: i.mtf.M.shortSignal,
            })),
            topSectors: data.sectors.slice(0, topSectors),
            weakSectors: data.sectors.slice(-5).reverse(),
          };
        },
      }),

      screenStocksByRule: tool({
        description:
          'Screen NSE stocks using Smart Stock Analyser rules across Day (D), Week (W), or Month (M) timeframes.',
        inputSchema: z.object({
          screen: z.enum([
            'trending',
            'price_shockers',
            'volume_shockers',
            'relative_performance',
            'squeeze_breakouts',
            'b3_max',
          ]),
          timeframe: z.enum(['D', 'W', 'M']).default('D'),
          limit: z.number().int().min(1).max(25).default(12),
        }),
        execute: async ({ screen, timeframe, limit }) => {
          const data = getScreenerData();
          const tf: Timeframe = timeframe;

          let matched = data.stocks.filter((s) => {
            const snap = s.mtf[tf];
            const l = snap.latest;
            if (screen === 'trending') {
              return (
                l.ema21 > l.emaSlow &&
                l.close > l.ema21 &&
                l.volRatio > 4.0 &&
                l.sellTier === 0 &&
                snap.chgPct > 0
              );
            }
            if (screen === 'price_shockers') {
              if (tf === 'D') return snap.chgPct > 4;
              if (tf === 'W') return snap.chgPct > 12.5;
              return snap.chgPct > 25;
            }
            if (screen === 'volume_shockers') {
              return l.volRatio > 2.0;
            }
            if (screen === 'relative_performance') {
              return 100 + l.rsScore > 100;
            }
            if (screen === 'squeeze_breakouts') {
              return l.sqzOn || l.dcBreakUp || l.psarFlip;
            }
            return l.buyTier === 3;
          });

          matched = [...matched].sort((a, b) => {
            const sa = a.mtf[tf];
            const sb = b.mtf[tf];
            if (screen === 'volume_shockers') return sb.latest.volRatio - sa.latest.volRatio;
            if (screen === 'relative_performance') return sb.latest.rsScore - sa.latest.rsScore;
            return sb.chgPct - sa.chgPct;
          });

          return {
            asOfDate: data.asOfDate,
            screen,
            timeframe: tf,
            totalMatched: matched.length,
            stocks: matched.slice(0, limit).map((s) => {
              const snap = s.mtf[tf];
              return {
                symbol: s.symbol,
                sector: s.sector,
                mc: s.mc,
                cmp: s.cmp,
                chgPct: Number(snap.chgPct.toFixed(2)),
                signalD: s.mtf.D.shortSignal,
                signalW: s.mtf.W.shortSignal,
                signalM: s.mtf.M.shortSignal,
                ema21: Number(snap.latest.ema21.toFixed(2)),
                ema50: Number(snap.latest.emaSlow.toFixed(2)),
                volRatio: Number(snap.latest.volRatio.toFixed(2)),
                rsi: Number(snap.latest.rsiVal.toFixed(1)),
                adx: Number(snap.latest.adxVal.toFixed(1)),
                rsPct: Number((100 + snap.latest.rsScore).toFixed(2)),
                sqzOn: snap.latest.sqzOn,
                donBreakUp: snap.latest.dcBreakUp,
              };
            }),
          };
        },
      }),

      findTrendReversals: tool({
        description:
          'Find NSE stocks that converted from bearish S1/S2/S3 into bullish B1/B2/B3 signals on Day, Week, or Month.',
        inputSchema: z.object({
          timeframe: z.enum(['D', 'W', 'M']).default('D'),
          fromSellTier: z.enum(['ALL', 'S1', 'S2', 'S3']).default('ALL'),
          maxBarsAgo: z.number().int().min(0).max(10).default(5),
          limit: z.number().int().min(1).max(25).default(12),
        }),
        execute: async ({ timeframe, fromSellTier, maxBarsAgo, limit }) => {
          const data = getScreenerData();
          const tf: Timeframe = timeframe;
          const targetS =
            fromSellTier === 'S1' ? 1 : fromSellTier === 'S2' ? 2 : fromSellTier === 'S3' ? 3 : 0;

          const hits = data.stocks
            .filter((s) => {
              const rev = s.mtf[tf].reversal;
              if (!rev || rev.barsAgo > maxBarsAgo) return false;
              if (targetS !== 0 && rev.fromSellTier !== targetS) return false;
              return true;
            })
            .sort((a, b) => {
              const ra = a.mtf[tf].reversal!;
              const rb = b.mtf[tf].reversal!;
              if (ra.barsAgo !== rb.barsAgo) return ra.barsAgo - rb.barsAgo;
              return b.mtf[tf].chgPct - a.mtf[tf].chgPct;
            });

          return {
            asOfDate: data.asOfDate,
            timeframe: tf,
            totalMatched: hits.length,
            reversals: hits.slice(0, limit).map((s) => {
              const snap = s.mtf[tf];
              const rev = snap.reversal!;
              return {
                symbol: s.symbol,
                sector: s.sector,
                cmp: s.cmp,
                chgPct: Number(snap.chgPct.toFixed(2)),
                conversion: rev.transitionLabel,
                barsAgo: rev.barsAgo,
                fromDate: rev.fromDate,
                toDate: rev.toDate,
                rsi: Number(snap.latest.rsiVal.toFixed(1)),
                adx: Number(snap.latest.adxVal.toFixed(1)),
              };
            }),
          };
        },
      }),

      analyzeStockMTF: tool({
        description:
          'Analyze a specific NSE stock symbol across Day, Week, and Month timeframes including all Pine Script indicators, 52W High/Low, and trend reversal info.',
        inputSchema: z.object({
          symbol: z.string().min(1).max(20),
        }),
        execute: async ({ symbol }) => {
          const data = getScreenerData();
          const clean = symbol.trim().toUpperCase().replace(/\.NS$|\.BO$/i, '');
          const stock =
            data.stocks.find((s) => s.symbol === clean) ??
            data.indices.find((i) => i.symbol === clean);
          if (!stock) {
            return { found: false, symbol: clean, message: `Symbol ${clean} not found in NSE universe.` };
          }

          const fmtTf = (tf: Timeframe) => {
            const s = stock.mtf[tf];
            const l = s.latest;
            return {
              signal: s.tierLabel,
              chgPct: Number(s.chgPct.toFixed(2)),
              ema21: Number(l.ema21.toFixed(2)),
              ema50: Number(l.emaSlow.toFixed(2)),
              adx: Number(l.adxVal.toFixed(1)),
              rsi: Number(l.rsiVal.toFixed(1)),
              psarDir: l.psarDir === 1 ? 'BULL' : 'BEAR',
              psarVal: Number(l.psarVal.toFixed(2)),
              sqzOn: l.sqzOn,
              donBreakUp: l.dcBreakUp,
              donUpper: Number(l.dcUpper.toFixed(2)),
              donMid: Number(l.dcMid.toFixed(2)),
              donLower: Number(l.dcLower.toFixed(2)),
              volRatio: Number(l.volRatio.toFixed(2)),
              rsPct: Number((100 + l.rsScore).toFixed(2)),
              reversal: s.reversal,
            };
          };

          return {
            found: true,
            asOfDate: data.asOfDate,
            symbol: stock.symbol,
            name: stock.name,
            sector: stock.sector,
            subSector: stock.subSector,
            mc: stock.mc,
            cmp: stock.cmp,
            high52W: Number(stock.high52W.toFixed(2)),
            low52W: Number(stock.low52W.toFixed(2)),
            distFrom52H: Number(stock.distFrom52H.toFixed(2)),
            mtfAlignment: stock.mtfAlignment,
            day: fmtTf('D'),
            week: fmtTf('W'),
            month: fmtTf('M'),
          };
        },
      }),
    },
  });
}
