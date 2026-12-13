import {
  AnalyzedStock,
  DEFAULT_STRATEGY_PARAMS,
  OHLCVBar,
  SignalBarResult,
  SignalTier,
  StockMetadata,
  StrategyParams,
  Timeframe,
  TimeframeSnapshot,
  TrendReversalInfo,
} from './types';

// ============================================================================
// Pine Script v6 Technical Indicator Primitives (exact port)
// ============================================================================

export function calcSMA(src: number[], len: number): number[] {
  const out = new Array<number>(src.length).fill(NaN);
  if (len <= 0) return out;
  let sum = 0;
  let validCount = 0;
  for (let i = 0; i < src.length; i++) {
    const v = src[i];
    if (Number.isFinite(v)) {
      sum += v;
      validCount++;
    }
    if (i >= len) {
      const old = src[i - len];
      if (Number.isFinite(old)) {
        sum -= old;
        validCount--;
      }
    }
    if (i >= len - 1 && validCount === len) {
      out[i] = sum / len;
    }
  }
  return out;
}

export function calcEMA(src: number[], len: number): number[] {
  const out = new Array<number>(src.length).fill(NaN);
  if (len <= 0 || src.length === 0) return out;
  const alpha = 2 / (len + 1);
  let sum = 0;
  let count = 0;
  let started = false;
  let prev = NaN;

  for (let i = 0; i < src.length; i++) {
    const v = src[i];
    if (!Number.isFinite(v)) continue;
    if (!started) {
      sum += v;
      count++;
      if (count === len) {
        prev = sum / len;
        out[i] = prev;
        started = true;
      }
    } else {
      prev = alpha * v + (1 - alpha) * prev;
      out[i] = prev;
    }
  }
  return out;
}

export function calcRMA(src: number[], len: number): number[] {
  const out = new Array<number>(src.length).fill(NaN);
  if (len <= 0 || src.length === 0) return out;
  const alpha = 1 / len;
  let sum = 0;
  let count = 0;
  let started = false;
  let prev = NaN;

  for (let i = 0; i < src.length; i++) {
    const v = src[i];
    if (!Number.isFinite(v)) continue;
    if (!started) {
      sum += v;
      count++;
      if (count === len) {
        prev = sum / len;
        out[i] = prev;
        started = true;
      }
    } else {
      prev = alpha * v + (1 - alpha) * prev;
      out[i] = prev;
    }
  }
  return out;
}

/**
 * PineScript ta.stdev defaults to biased (population) standard deviation.
 */
export function calcStdev(src: number[], len: number): number[] {
  const out = new Array<number>(src.length).fill(NaN);
  if (len <= 0) return out;
  for (let i = len - 1; i < src.length; i++) {
    let sum = 0;
    let valid = true;
    for (let j = i - len + 1; j <= i; j++) {
      if (!Number.isFinite(src[j])) {
        valid = false;
        break;
      }
      sum += src[j];
    }
    if (!valid) continue;
    const mean = sum / len;
    let sq = 0;
    for (let j = i - len + 1; j <= i; j++) {
      const d = src[j] - mean;
      sq += d * d;
    }
    out[i] = Math.sqrt(sq / len);
  }
  return out;
}

export function calcTrueRange(high: number[], low: number[], close: number[]): number[] {
  const out = new Array<number>(high.length).fill(NaN);
  for (let i = 0; i < high.length; i++) {
    if (i === 0) {
      out[i] = high[i] - low[i];
    } else {
      const hl = high[i] - low[i];
      const hc = Math.abs(high[i] - close[i - 1]);
      const lc = Math.abs(low[i] - close[i - 1]);
      out[i] = Math.max(hl, hc, lc);
    }
  }
  return out;
}

export function calcRSI(close: number[], len: number): number[] {
  const n = close.length;
  const upArr = new Array<number>(n).fill(NaN);
  const downArr = new Array<number>(n).fill(NaN);
  for (let i = 1; i < n; i++) {
    const chg = close[i] - close[i - 1];
    upArr[i] = chg > 0 ? chg : 0;
    downArr[i] = chg < 0 ? -chg : 0;
  }
  const rmaUp = calcRMA(upArr, len);
  const rmaDown = calcRMA(downArr, len);
  const out = new Array<number>(n).fill(NaN);
  for (let i = 0; i < n; i++) {
    const u = rmaUp[i];
    const d = rmaDown[i];
    if (!Number.isFinite(u) || !Number.isFinite(d)) continue;
    if (d === 0) out[i] = 100;
    else if (u === 0) out[i] = 0;
    else out[i] = 100 - 100 / (1 + u / d);
  }
  return out;
}

export function calcDMI(
  high: number[],
  low: number[],
  close: number[],
  diLen: number,
  adxLen: number
): { diPlus: number[]; diMinus: number[]; adx: number[] } {
  const n = high.length;
  const tr = calcTrueRange(high, low, close);
  const plusDM = new Array<number>(n).fill(0);
  const minusDM = new Array<number>(n).fill(0);

  for (let i = 1; i < n; i++) {
    const up = high[i] - high[i - 1];
    const down = low[i - 1] - low[i];
    plusDM[i] = up > down && up > 0 ? up : 0;
    minusDM[i] = down > up && down > 0 ? down : 0;
  }

  const trur = calcRMA(tr, diLen);
  const rmaPlus = calcRMA(plusDM, diLen);
  const rmaMinus = calcRMA(minusDM, diLen);

  const diPlus = new Array<number>(n).fill(NaN);
  const diMinus = new Array<number>(n).fill(NaN);
  const dx = new Array<number>(n).fill(NaN);

  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(trur[i]) || trur[i] === 0) continue;
    const p = (100 * rmaPlus[i]) / trur[i];
    const m = (100 * rmaMinus[i]) / trur[i];
    diPlus[i] = p;
    diMinus[i] = m;
    const sum = p + m;
    dx[i] = sum === 0 ? 0 : (100 * Math.abs(p - m)) / sum;
  }

  const adx = calcRMA(dx, adxLen);
  return { diPlus, diMinus, adx };
}

/**
 * PineScript ta.linreg(src, len, offset=0)
 * Fits y = m*x + b for x = 0..len-1 and evaluates at x = len - 1 - offset.
 */
export function calcLinreg(src: number[], len: number, offset = 0): number[] {
  const out = new Array<number>(src.length).fill(NaN);
  if (len <= 1) return out;
  for (let i = len - 1; i < src.length; i++) {
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumXX = 0;
    let valid = true;
    for (let k = 0; k < len; k++) {
      const y = src[i - len + 1 + k];
      if (!Number.isFinite(y)) {
        valid = false;
        break;
      }
      sumX += k;
      sumY += y;
      sumXY += k * y;
      sumXX += k * k;
    }
    if (!valid) continue;
    const denom = len * sumXX - sumX * sumX;
    if (denom === 0) {
      out[i] = sumY / len;
      continue;
    }
    const slope = (len * sumXY - sumX * sumY) / denom;
    const intercept = (sumY - slope * sumX) / len;
    out[i] = intercept + slope * (len - 1 - offset);
  }
  return out;
}

export function calcParabolicSAR(
  high: number[],
  low: number[],
  close: number[],
  start = 0.02,
  inc = 0.02,
  maxAF = 0.2
): number[] {
  const n = high.length;
  const out = new Array<number>(n).fill(NaN);
  if (n < 2) return out;

  let isUp = close[1] >= close[0];
  let sar = isUp ? low[0] : high[0];
  let ep = isUp ? high[1] : low[1];
  let af = start;

  out[0] = sar;
  out[1] = sar;

  for (let i = 2; i < n; i++) {
    let nextSar = sar + af * (ep - sar);

    if (isUp) {
      nextSar = Math.min(nextSar, low[i - 1], low[i - 2]);
      if (low[i] < nextSar) {
        isUp = false;
        sar = Math.max(ep, high[i], high[i - 1]);
        ep = low[i];
        af = start;
      } else {
        sar = nextSar;
        if (high[i] > ep) {
          ep = high[i];
          af = Math.min(af + inc, maxAF);
        }
      }
    } else {
      nextSar = Math.max(nextSar, high[i - 1], high[i - 2]);
      if (high[i] > nextSar) {
        isUp = true;
        sar = Math.min(ep, low[i], low[i - 1]);
        ep = high[i];
        af = start;
      } else {
        sar = nextSar;
        if (low[i] < ep) {
          ep = low[i];
          af = Math.min(af + inc, maxAF);
        }
      }
    }
    out[i] = sar;
  }

  return out;
}

// ============================================================================
// Resampling Daily Bars into Weekly & Monthly Bars
// ============================================================================

function getISOWeekKey(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function resampleBars(dailyBars: OHLCVBar[], tf: Timeframe): OHLCVBar[] {
  if (tf === 'D') return dailyBars;
  const groups = new Map<string, OHLCVBar[]>();
  for (const b of dailyBars) {
    const key = tf === 'W' ? getISOWeekKey(b.time) : b.time.slice(0, 7);
    let arr = groups.get(key);
    if (!arr) {
      arr = [];
      groups.set(key, arr);
    }
    arr.push(b);
  }
  const result: OHLCVBar[] = [];
  for (const arr of groups.values()) {
    let high = -Infinity;
    let low = Infinity;
    let volume = 0;
    for (const item of arr) {
      if (item.high > high) high = item.high;
      if (item.low < low) low = item.low;
      volume += item.volume;
    }
    result.push({
      time: arr[arr.length - 1].time,
      open: arr[0].open,
      high,
      low,
      close: arr[arr.length - 1].close,
      volume,
    });
  }
  return result;
}

// ============================================================================
// Core f_calcSignals + RS Engine
// ============================================================================

export function tierText(b: SignalTier, s: SignalTier): string {
  if (b === 3) return 'B3 (MAX)';
  if (b === 2) return 'B2 (STRONG)';
  if (b === 1) return 'B1 (EARLY)';
  if (s === 3) return 'S3 (MAX)';
  if (s === 2) return 'S2 (STRONG)';
  if (s === 1) return 'S1 (EARLY)';
  return 'NEUTRAL';
}

export function shortTierCode(b: SignalTier, s: SignalTier): string {
  if (b > 0) return `B${b}`;
  if (s > 0) return `S${s}`;
  return '-';
}

export function evaluateTimeframeBars(
  bars: OHLCVBar[],
  benchBars: OHLCVBar[],
  params: StrategyParams = DEFAULT_STRATEGY_PARAMS
): SignalBarResult[] {
  const n = bars.length;
  if (n === 0) return [];

  const close = bars.map((b) => b.close);
  const high = bars.map((b) => b.high);
  const low = bars.map((b) => b.low);
  const volume = bars.map((b) => b.volume);

  const ema21Arr = calcEMA(close, 21);
  const emaFast = calcEMA(close, params.fastEMALen);
  const emaSlow = calcEMA(close, params.slowEMALen);
  const { diPlus, diMinus, adx } = calcDMI(high, low, close, params.adxLen, params.adxLen);
  const rsi = calcRSI(close, params.rsiLen);

  // Donchian Channel shifted by 1 bar
  const dcUpper = new Array<number>(n).fill(NaN);
  const dcLower = new Array<number>(n).fill(NaN);
  const dcMid = new Array<number>(n).fill(NaN);
  for (let i = params.donLen; i < n; i++) {
    let mx = -Infinity;
    let mn = Infinity;
    for (let j = i - params.donLen; j <= i - 1; j++) {
      if (high[j] > mx) mx = high[j];
      if (low[j] < mn) mn = low[j];
    }
    dcUpper[i] = mx;
    dcLower[i] = mn;
    dcMid[i] = (mx + mn) / 2;
  }

  // Squeeze Momentum Indicator (LazyBear Formula)
  const bbBasis = calcSMA(close, params.bbLen);
  const bbStdev = calcStdev(close, params.bbLen);
  const kcMA = calcSMA(close, params.kcLen);
  const tr = calcTrueRange(high, low, close);
  const kcRngSrc = params.useTrueRng ? tr : high.map((h, i) => h - low[i]);
  const kcRngSMA = calcSMA(kcRngSrc, params.kcLen);
  const smaCloseKC = calcSMA(close, params.kcLen);

  const sqzInput = new Array<number>(n).fill(NaN);
  for (let i = params.kcLen - 1; i < n; i++) {
    let hi = -Infinity;
    let lo = Infinity;
    for (let j = i - params.kcLen + 1; j <= i; j++) {
      if (high[j] > hi) hi = high[j];
      if (low[j] < lo) lo = low[j];
    }
    const avgHL = (hi + lo) / 2;
    const midLine = (avgHL + smaCloseKC[i]) / 2;
    sqzInput[i] = close[i] - midLine;
  }
  const sqzValArr = calcLinreg(sqzInput, params.kcLen, 0);

  // Parabolic SAR
  const psarArr = calcParabolicSAR(high, low, close, params.sarStart, params.sarInc, params.sarMax);

  // Volume SMA
  const avgVolArr = calcSMA(volume, params.volLen);

  // Relative Strength vs Benchmark (aligned by date, using bench close[1])
  const benchMap = new Map<string, number>();
  for (let i = 1; i < benchBars.length; i++) {
    benchMap.set(benchBars[i].time, benchBars[i - 1].close);
  }
  const rsRawArr = new Array<number>(n).fill(NaN);
  let lastBenchPrev = benchBars.length > 0 ? benchBars[0].close : NaN;
  for (let i = 0; i < n; i++) {
    const matched = benchMap.get(bars[i].time);
    if (matched !== undefined) lastBenchPrev = matched;
    if (Number.isFinite(lastBenchPrev) && lastBenchPrev > 0) {
      rsRawArr[i] = close[i] / lastBenchPrev;
    }
  }
  const rsBaseArr = calcSMA(rsRawArr, Math.min(params.rsPeriod, Math.max(10, n - 1)));

  const results: SignalBarResult[] = [];
  for (let i = 0; i < n; i++) {
    const c = close[i];
    const v = volume[i];
    const e21 = ema21Arr[i];
    const eF = emaFast[i];
    const eS = emaSlow[i];
    const dp = diPlus[i];
    const dm = diMinus[i];
    const adxVal = adx[i];
    const rsiVal = rsi[i];
    const dU = dcUpper[i];
    const dL = dcLower[i];
    const dM = dcMid[i];

    const dcBreakUp = Number.isFinite(dU) && c > dU;
    const dcBreakDown = Number.isFinite(dL) && c < dL;

    const uBB = bbBasis[i] + params.bbMult * bbStdev[i];
    const lBB = bbBasis[i] - params.bbMult * bbStdev[i];
    const uKC = kcMA[i] + params.kcMult * kcRngSMA[i];
    const lKC = kcMA[i] - params.kcMult * kcRngSMA[i];

    const sqzOn = Number.isFinite(lBB) && Number.isFinite(lKC) && lBB > lKC && uBB < uKC;
    const sqzOff = Number.isFinite(lBB) && Number.isFinite(lKC) && lBB < lKC && uBB > uKC;

    const sqzVal = Number.isFinite(sqzValArr[i]) ? sqzValArr[i] : 0;
    const prevSqz = i > 0 && Number.isFinite(sqzValArr[i - 1]) ? sqzValArr[i - 1] : 0;

    const sqzBull = Number.isFinite(sqzValArr[i]) && sqzVal > 0;
    const sqzBullStrong = sqzBull && sqzVal > prevSqz;
    const sqzBear = Number.isFinite(sqzValArr[i]) && sqzVal < 0;
    const sqzBearStrong = sqzBear && sqzVal < prevSqz;

    const psarVal = psarArr[i];
    const psarBull = Number.isFinite(psarVal) && c > psarVal;
    const psarBear = Number.isFinite(psarVal) && c < psarVal;
    const psarDir: 1 | -1 = psarBull ? 1 : -1;
    const prevPsarDir: 1 | -1 = i > 0 ? results[i - 1].psarDir : psarDir;
    const psarFlip = i > 0 && psarDir !== prevPsarDir;

    const avgVol = avgVolArr[i];
    const hasVol = Number.isFinite(v) && v > 0 && Number.isFinite(avgVol) && avgVol > 0;
    const volNormal = hasVol ? v > avgVol : true;
    const volStrong = hasVol
      ? v > avgVol * params.volMult
      : Number.isFinite(adxVal) && adxVal > params.adxThresh * 1.25;
    const volRatio = hasVol ? v / avgVol : 1;

    const bullTrend =
      (eF > eS || psarBull) && (dp > dm || (Number.isFinite(dM) && c > dM));
    const bearTrend =
      (eF < eS || psarBear) && (dm > dp || (Number.isFinite(dM) && c < dM));

    const buy1 =
      bullTrend &&
      Number.isFinite(rsiVal) &&
      rsiVal > 50 &&
      Number.isFinite(dM) &&
      c > dM &&
      (sqzBull || psarBull);
    const buy2 =
      buy1 &&
      rsiVal > 55 &&
      Number.isFinite(adxVal) &&
      adxVal >= params.adxThresh &&
      (dcBreakUp || sqzBullStrong) &&
      psarBull &&
      volNormal;
    const buy3 = buy2 && rsiVal > 60 && dcBreakUp && (volStrong || sqzOff);

    const sell1 =
      bearTrend &&
      Number.isFinite(rsiVal) &&
      rsiVal < 50 &&
      Number.isFinite(dM) &&
      c < dM &&
      (sqzBear || psarBear);
    const sell2 =
      sell1 &&
      rsiVal < 45 &&
      Number.isFinite(adxVal) &&
      adxVal >= params.adxThresh &&
      (dcBreakDown || sqzBearStrong) &&
      psarBear &&
      volNormal;
    const sell3 = sell2 && rsiVal < 40 && dcBreakDown && (volStrong || sqzOff);

    const buyTier: SignalTier = buy3 ? 3 : buy2 ? 2 : buy1 ? 1 : 0;
    const sellTier: SignalTier = sell3 ? 3 : sell2 ? 2 : sell1 ? 1 : 0;

    const prevBuy = i > 0 ? results[i - 1].buyTier : 0;
    const prevSell = i > 0 ? results[i - 1].sellTier : 0;

    const newBuyTier: SignalTier =
      buyTier === 3 && prevBuy !== 3
        ? 3
        : buyTier === 2 && prevBuy !== 2 && prevBuy !== 3
        ? 2
        : buyTier === 1 && prevBuy === 0
        ? 1
        : 0;

    const newSellTier: SignalTier =
      sellTier === 3 && prevSell !== 3
        ? 3
        : sellTier === 2 && prevSell !== 2 && prevSell !== 3
        ? 2
        : sellTier === 1 && prevSell === 0
        ? 1
        : 0;

    const rsRaw = rsRawArr[i];
    const rsBase = rsBaseArr[i];
    const rsScore =
      Number.isFinite(rsRaw) && Number.isFinite(rsBase) && rsBase > 0
        ? (rsRaw / rsBase - 1) * 100
        : 0;
    const isOutperforming = rsScore > 0;

    const bullState = psarBull && (!params.showRS || isOutperforming || eF >= eS);
    const bearState = psarBear && (!params.showRS || !isOutperforming || eF < eS);

    results.push({
      time: bars[i].time,
      open: bars[i].open,
      high: bars[i].high,
      low: bars[i].low,
      close: c,
      volume: v,
      buyTier,
      sellTier,
      newBuyTier,
      newSellTier,
      rsiVal: Number.isFinite(rsiVal) ? rsiVal : 50,
      adxVal: Number.isFinite(adxVal) ? adxVal : 0,
      diPlus: Number.isFinite(dp) ? dp : 0,
      diMinus: Number.isFinite(dm) ? dm : 0,
      ema21: Number.isFinite(e21) ? e21 : c,
      emaFast: Number.isFinite(eF) ? eF : c,
      emaSlow: Number.isFinite(eS) ? eS : c,
      dcUpper: Number.isFinite(dU) ? dU : high[i],
      dcLower: Number.isFinite(dL) ? dL : low[i],
      dcMid: Number.isFinite(dM) ? dM : c,
      dcBreakUp,
      dcBreakDown,
      psarVal: Number.isFinite(psarVal) ? psarVal : c,
      psarDir,
      psarFlip,
      sqzVal,
      sqzOn,
      sqzOff,
      sqzBullStrong,
      sqzBearStrong,
      avgVol: Number.isFinite(avgVol) ? avgVol : v,
      volRatio,
      rsScore,
      isOutperforming,
      bullState,
      bearState,
    });
  }

  return results;
}

function detectTrendReversal(evaluated: SignalBarResult[]): TrendReversalInfo | null {
  const n = evaluated.length;
  if (n < 2) return null;
  const latest = evaluated[n - 1];
  if (latest.buyTier === 0) return null;

  // Walk back to start of current B1/B2/B3 streak
  let buyStartIdx = n - 1;
  while (buyStartIdx > 0 && evaluated[buyStartIdx - 1].buyTier > 0) {
    buyStartIdx--;
  }
  const barsAgo = n - 1 - buyStartIdx;
  if (barsAgo > 10 || buyStartIdx === 0) return null;

  // Look back up to 10 bars prior to buyStartIdx for an S1/S2/S3 bar
  const minSearchIdx = Math.max(0, buyStartIdx - 10);
  for (let k = buyStartIdx - 1; k >= minSearchIdx; k--) {
    if (evaluated[k].buyTier > 0) return null;
    if (evaluated[k].sellTier > 0) {
      const fromSellTier = evaluated[k].sellTier;
      const toBuyTier = latest.buyTier;
      return {
        fromSellTier,
        toBuyTier,
        fromDate: evaluated[k].time,
        toDate: evaluated[buyStartIdx].time,
        barsAgo,
        transitionLabel: `S${fromSellTier} → B${toBuyTier}`,
      };
    }
  }
  return null;
}

function buildSnapshot(
  tf: Timeframe,
  bars: OHLCVBar[],
  benchBars: OHLCVBar[],
  params: StrategyParams
): TimeframeSnapshot {
  const evaluated = evaluateTimeframeBars(bars, benchBars, params);
  const latest = evaluated[evaluated.length - 1];
  const prevClose = evaluated.length >= 2 ? evaluated[evaluated.length - 2].close : latest.open;
  const chgPct = prevClose > 0 ? ((latest.close - prevClose) / prevClose) * 100 : 0;

  return {
    timeframe: tf,
    latest,
    prevClose,
    chgPct,
    tierLabel: tierText(latest.buyTier, latest.sellTier),
    shortSignal: shortTierCode(latest.buyTier, latest.sellTier),
    reversal: detectTrendReversal(evaluated),
    bars: evaluated,
  };
}

function pctChangeFromOffset(bars: OHLCVBar[], lookback: number): number {
  if (bars.length < 2) return 0;
  const idx = Math.max(0, bars.length - 1 - lookback);
  const base = bars[idx].close;
  const cur = bars[bars.length - 1].close;
  return base > 0 ? ((cur - base) / base) * 100 : 0;
}

export function analyzeStockMTF(
  meta: StockMetadata,
  dailyBars: OHLCVBar[],
  benchDailyBars: OHLCVBar[],
  params: StrategyParams = DEFAULT_STRATEGY_PARAMS,
  dataSource: 'live' | 'seeded' = 'seeded',
  asOfDate?: string
): AnalyzedStock {
  // Optional historical replay up to selected date
  const filteredDaily = asOfDate
    ? dailyBars.filter((b) => b.time <= asOfDate)
    : dailyBars;
  const workingDaily = filteredDaily.length >= 60 ? filteredDaily : dailyBars;

  const filteredBench = asOfDate
    ? benchDailyBars.filter((b) => b.time <= workingDaily[workingDaily.length - 1].time)
    : benchDailyBars;
  const workingBench = filteredBench.length >= 60 ? filteredBench : benchDailyBars;

  const weeklyBars = resampleBars(workingDaily, 'W');
  const monthlyBars = resampleBars(workingDaily, 'M');

  const benchWeekly = resampleBars(workingBench, 'W');
  const benchMonthly = resampleBars(workingBench, 'M');

  const snapD = buildSnapshot('D', workingDaily, workingBench, params);
  const snapW = buildSnapshot('W', weeklyBars, benchWeekly, params);
  const snapM = buildSnapshot('M', monthlyBars, benchMonthly, params);

  // 52W High / Low from Weekly bars shifted by 1
  const wkCount = weeklyBars.length;
  const lookStart = Math.max(0, wkCount - 53);
  const lookEnd = Math.max(1, wkCount - 1);
  let high52W = -Infinity;
  let low52W = Infinity;
  for (let i = lookStart; i < lookEnd; i++) {
    if (weeklyBars[i].high > high52W) high52W = weeklyBars[i].high;
    if (weeklyBars[i].low < low52W) low52W = weeklyBars[i].low;
  }
  if (!Number.isFinite(high52W)) high52W = snapD.latest.high;
  if (!Number.isFinite(low52W)) low52W = snapD.latest.low;

  const cmp = snapD.latest.close;
  const distFrom52H = high52W > 0 ? ((cmp - high52W) / high52W) * 100 : 0;

  // MTF Alignment classification
  const dB = snapD.latest.buyTier;
  const wB = snapW.latest.buyTier;
  const mB = snapM.latest.buyTier;
  const dS = snapD.latest.sellTier;
  const wS = snapW.latest.sellTier;
  const mS = snapM.latest.sellTier;

  let mtfAlignment: AnalyzedStock['mtfAlignment'] = 'MIXED';
  if (dB > 0 && wB > 0 && mB > 0) mtfAlignment = 'ALL_BULL';
  else if (dS > 0 && wS > 0 && mS > 0) mtfAlignment = 'ALL_BEAR';
  else if (dB + wB + mB > dS + wS + mS && (dB > 0 || wB > 0)) mtfAlignment = 'BULL_BIAS';
  else if (dS + wS + mS > dB + wB + mB && (dS > 0 || wS > 0)) mtfAlignment = 'BEAR_BIAS';

  // Composite technical score (0..100 percentile proxy)
  const tierScore = (dB * 8 + wB * 10 + mB * 12) - (dS * 8 + wS * 10 + mS * 12);
  const rsiBonus = (snapD.latest.rsiVal - 50) * 0.4 + (snapW.latest.rsiVal - 50) * 0.3;
  const rsBonus = Math.max(-15, Math.min(20, snapD.latest.rsScore * 0.6));
  const psarBonus = (snapD.latest.psarDir === 1 ? 6 : -6) + (snapW.latest.psarDir === 1 ? 6 : -6);
  const rawScore = 50 + tierScore + rsiBonus + rsBonus + psarBonus;
  const percentile = Math.max(5, Math.min(99, Math.round(rawScore)));

  return {
    ...meta,
    cmp,
    chg1D: snapD.chgPct,
    chg1W: pctChangeFromOffset(workingDaily, 5),
    chg1M: pctChangeFromOffset(workingDaily, 21),
    chg3M: pctChangeFromOffset(workingDaily, 63),
    chg6M: pctChangeFromOffset(workingDaily, 126),
    chg1Y: pctChangeFromOffset(workingDaily, 252),
    high52W,
    low52W,
    distFrom52H,
    percentile,
    mtf: {
      D: snapD,
      W: snapW,
      M: snapM,
    },
    mtfAlignment,
    bullScore: rawScore,
    dataSource,
    lastUpdated: workingDaily[workingDaily.length - 1].time,
  };
}
