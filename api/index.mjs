// server/index.ts
import express from "express";
import cors from "cors";
import fs4 from "node:fs";
import path4 from "node:path";

// shared/types.ts
var DEFAULT_STRATEGY_PARAMS = {
  adxLen: 14,
  adxThresh: 14,
  rsiLen: 14,
  fastEMALen: 20,
  slowEMALen: 50,
  donLen: 20,
  showDon: true,
  showDonTag: true,
  bbLen: 20,
  bbMult: 2,
  kcLen: 20,
  kcMult: 1.5,
  useTrueRng: true,
  show52High: true,
  show52Low: true,
  showRS: true,
  rsSymbol: "NSE:NIFTY",
  rsPeriod: 52,
  sarStart: 0.02,
  sarInc: 0.02,
  sarMax: 0.2,
  showLabels: true,
  hlState: true,
  onlyNewSig: false,
  volLen: 20,
  volMult: 1.5,
  showEMA: true
};

// shared/pineEngine.ts
function calcSMA(src, len) {
  const out = new Array(src.length).fill(NaN);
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
function calcEMA(src, len) {
  const out = new Array(src.length).fill(NaN);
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
function calcRMA(src, len) {
  const out = new Array(src.length).fill(NaN);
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
function calcStdev(src, len) {
  const out = new Array(src.length).fill(NaN);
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
function calcTrueRange(high, low, close) {
  const out = new Array(high.length).fill(NaN);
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
function calcRSI(close, len) {
  const n = close.length;
  const upArr = new Array(n).fill(NaN);
  const downArr = new Array(n).fill(NaN);
  for (let i = 1; i < n; i++) {
    const chg = close[i] - close[i - 1];
    upArr[i] = chg > 0 ? chg : 0;
    downArr[i] = chg < 0 ? -chg : 0;
  }
  const rmaUp = calcRMA(upArr, len);
  const rmaDown = calcRMA(downArr, len);
  const out = new Array(n).fill(NaN);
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
function calcDMI(high, low, close, diLen, adxLen) {
  const n = high.length;
  const tr = calcTrueRange(high, low, close);
  const plusDM = new Array(n).fill(0);
  const minusDM = new Array(n).fill(0);
  for (let i = 1; i < n; i++) {
    const up = high[i] - high[i - 1];
    const down = low[i - 1] - low[i];
    plusDM[i] = up > down && up > 0 ? up : 0;
    minusDM[i] = down > up && down > 0 ? down : 0;
  }
  const trur = calcRMA(tr, diLen);
  const rmaPlus = calcRMA(plusDM, diLen);
  const rmaMinus = calcRMA(minusDM, diLen);
  const diPlus = new Array(n).fill(NaN);
  const diMinus = new Array(n).fill(NaN);
  const dx = new Array(n).fill(NaN);
  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(trur[i]) || trur[i] === 0) continue;
    const p = 100 * rmaPlus[i] / trur[i];
    const m = 100 * rmaMinus[i] / trur[i];
    diPlus[i] = p;
    diMinus[i] = m;
    const sum = p + m;
    dx[i] = sum === 0 ? 0 : 100 * Math.abs(p - m) / sum;
  }
  const adx = calcRMA(dx, adxLen);
  return { diPlus, diMinus, adx };
}
function calcLinreg(src, len, offset = 0) {
  const out = new Array(src.length).fill(NaN);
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
function calcParabolicSAR(high, low, close, start = 0.02, inc = 0.02, maxAF = 0.2) {
  const n = high.length;
  const out = new Array(n).fill(NaN);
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
function getISOWeekKey(dateStr) {
  const d = /* @__PURE__ */ new Date(`${dateStr}T00:00:00Z`);
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 864e5 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}
function resampleBars(dailyBars, tf) {
  if (tf === "D") return dailyBars;
  const groups = /* @__PURE__ */ new Map();
  for (const b of dailyBars) {
    const key = tf === "W" ? getISOWeekKey(b.time) : b.time.slice(0, 7);
    let arr = groups.get(key);
    if (!arr) {
      arr = [];
      groups.set(key, arr);
    }
    arr.push(b);
  }
  const result = [];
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
      volume
    });
  }
  return result;
}
function tierText(b, s) {
  if (b === 3) return "B3 (MAX)";
  if (b === 2) return "B2 (STRONG)";
  if (b === 1) return "B1 (EARLY)";
  if (s === 3) return "S3 (MAX)";
  if (s === 2) return "S2 (STRONG)";
  if (s === 1) return "S1 (EARLY)";
  return "NEUTRAL";
}
function shortTierCode(b, s) {
  if (b > 0) return `B${b}`;
  if (s > 0) return `S${s}`;
  return "-";
}
function evaluateTimeframeBars(bars, benchBars, params = DEFAULT_STRATEGY_PARAMS) {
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
  const dcUpper = new Array(n).fill(NaN);
  const dcLower = new Array(n).fill(NaN);
  const dcMid = new Array(n).fill(NaN);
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
  const bbBasis = calcSMA(close, params.bbLen);
  const bbStdev = calcStdev(close, params.bbLen);
  const kcMA = calcSMA(close, params.kcLen);
  const tr = calcTrueRange(high, low, close);
  const kcRngSrc = params.useTrueRng ? tr : high.map((h, i) => h - low[i]);
  const kcRngSMA = calcSMA(kcRngSrc, params.kcLen);
  const smaCloseKC = calcSMA(close, params.kcLen);
  const sqzInput = new Array(n).fill(NaN);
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
  const psarArr = calcParabolicSAR(high, low, close, params.sarStart, params.sarInc, params.sarMax);
  const avgVolArr = calcSMA(volume, params.volLen);
  const benchMap = /* @__PURE__ */ new Map();
  for (let i = 1; i < benchBars.length; i++) {
    benchMap.set(benchBars[i].time, benchBars[i - 1].close);
  }
  const rsRawArr = new Array(n).fill(NaN);
  let lastBenchPrev = benchBars.length > 0 ? benchBars[0].close : NaN;
  for (let i = 0; i < n; i++) {
    const matched = benchMap.get(bars[i].time);
    if (matched !== void 0) lastBenchPrev = matched;
    if (Number.isFinite(lastBenchPrev) && lastBenchPrev > 0) {
      rsRawArr[i] = close[i] / lastBenchPrev;
    }
  }
  const rsBaseArr = calcSMA(rsRawArr, Math.min(params.rsPeriod, Math.max(10, n - 1)));
  const results = [];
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
    const psarDir = psarBull ? 1 : -1;
    const prevPsarDir = i > 0 ? results[i - 1].psarDir : psarDir;
    const psarFlip = i > 0 && psarDir !== prevPsarDir;
    const avgVol = avgVolArr[i];
    const hasVol = Number.isFinite(v) && v > 0 && Number.isFinite(avgVol) && avgVol > 0;
    const volNormal = hasVol ? v > avgVol : true;
    const volStrong = hasVol ? v > avgVol * params.volMult : Number.isFinite(adxVal) && adxVal > params.adxThresh * 1.25;
    const volRatio = hasVol ? v / avgVol : 1;
    const bullTrend = (eF > eS || psarBull) && (dp > dm || Number.isFinite(dM) && c > dM);
    const bearTrend = (eF < eS || psarBear) && (dm > dp || Number.isFinite(dM) && c < dM);
    const buy1 = bullTrend && Number.isFinite(rsiVal) && rsiVal > 50 && Number.isFinite(dM) && c > dM && (sqzBull || psarBull);
    const buy2 = buy1 && rsiVal > 55 && Number.isFinite(adxVal) && adxVal >= params.adxThresh && (dcBreakUp || sqzBullStrong) && psarBull && volNormal;
    const buy3 = buy2 && rsiVal > 60 && dcBreakUp && (volStrong || sqzOff);
    const sell1 = bearTrend && Number.isFinite(rsiVal) && rsiVal < 50 && Number.isFinite(dM) && c < dM && (sqzBear || psarBear);
    const sell2 = sell1 && rsiVal < 45 && Number.isFinite(adxVal) && adxVal >= params.adxThresh && (dcBreakDown || sqzBearStrong) && psarBear && volNormal;
    const sell3 = sell2 && rsiVal < 40 && dcBreakDown && (volStrong || sqzOff);
    const buyTier = buy3 ? 3 : buy2 ? 2 : buy1 ? 1 : 0;
    const sellTier = sell3 ? 3 : sell2 ? 2 : sell1 ? 1 : 0;
    const prevBuy = i > 0 ? results[i - 1].buyTier : 0;
    const prevSell = i > 0 ? results[i - 1].sellTier : 0;
    const newBuyTier = buyTier === 3 && prevBuy !== 3 ? 3 : buyTier === 2 && prevBuy !== 2 && prevBuy !== 3 ? 2 : buyTier === 1 && prevBuy === 0 ? 1 : 0;
    const newSellTier = sellTier === 3 && prevSell !== 3 ? 3 : sellTier === 2 && prevSell !== 2 && prevSell !== 3 ? 2 : sellTier === 1 && prevSell === 0 ? 1 : 0;
    const rsRaw = rsRawArr[i];
    const rsBase = rsBaseArr[i];
    const rsScore = Number.isFinite(rsRaw) && Number.isFinite(rsBase) && rsBase > 0 ? (rsRaw / rsBase - 1) * 100 : 0;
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
      bearState
    });
  }
  return results;
}
function detectTrendReversal(evaluated) {
  const n = evaluated.length;
  if (n < 2) return null;
  const latest = evaluated[n - 1];
  if (latest.buyTier === 0) return null;
  let buyStartIdx = n - 1;
  while (buyStartIdx > 0 && evaluated[buyStartIdx - 1].buyTier > 0) {
    buyStartIdx--;
  }
  const barsAgo = n - 1 - buyStartIdx;
  if (barsAgo > 10 || buyStartIdx === 0) return null;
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
        transitionLabel: `S${fromSellTier} \u2192 B${toBuyTier}`
      };
    }
  }
  return null;
}
function buildSnapshot(tf, bars, benchBars, params) {
  const evaluated = evaluateTimeframeBars(bars, benchBars, params);
  const latest = evaluated[evaluated.length - 1];
  const prevClose = evaluated.length >= 2 ? evaluated[evaluated.length - 2].close : latest.open;
  const chgPct = prevClose > 0 ? (latest.close - prevClose) / prevClose * 100 : 0;
  return {
    timeframe: tf,
    latest,
    prevClose,
    chgPct,
    tierLabel: tierText(latest.buyTier, latest.sellTier),
    shortSignal: shortTierCode(latest.buyTier, latest.sellTier),
    reversal: detectTrendReversal(evaluated),
    bars: evaluated
  };
}
function pctChangeFromOffset(bars, lookback) {
  if (bars.length < 2) return 0;
  const idx = Math.max(0, bars.length - 1 - lookback);
  const base = bars[idx].close;
  const cur = bars[bars.length - 1].close;
  return base > 0 ? (cur - base) / base * 100 : 0;
}
function analyzeStockMTF(meta, dailyBars, benchDailyBars, params = DEFAULT_STRATEGY_PARAMS, dataSource = "seeded", asOfDate) {
  const filteredDaily = asOfDate ? dailyBars.filter((b) => b.time <= asOfDate) : dailyBars;
  const workingDaily = filteredDaily.length >= 60 ? filteredDaily : dailyBars;
  const filteredBench = asOfDate ? benchDailyBars.filter((b) => b.time <= workingDaily[workingDaily.length - 1].time) : benchDailyBars;
  const workingBench = filteredBench.length >= 60 ? filteredBench : benchDailyBars;
  const weeklyBars = resampleBars(workingDaily, "W");
  const monthlyBars = resampleBars(workingDaily, "M");
  const benchWeekly = resampleBars(workingBench, "W");
  const benchMonthly = resampleBars(workingBench, "M");
  const snapD = buildSnapshot("D", workingDaily, workingBench, params);
  const snapW = buildSnapshot("W", weeklyBars, benchWeekly, params);
  const snapM = buildSnapshot("M", monthlyBars, benchMonthly, params);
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
  const distFrom52H = high52W > 0 ? (cmp - high52W) / high52W * 100 : 0;
  const dB = snapD.latest.buyTier;
  const wB = snapW.latest.buyTier;
  const mB = snapM.latest.buyTier;
  const dS = snapD.latest.sellTier;
  const wS = snapW.latest.sellTier;
  const mS = snapM.latest.sellTier;
  let mtfAlignment = "MIXED";
  if (dB > 0 && wB > 0 && mB > 0) mtfAlignment = "ALL_BULL";
  else if (dS > 0 && wS > 0 && mS > 0) mtfAlignment = "ALL_BEAR";
  else if (dB + wB + mB > dS + wS + mS && (dB > 0 || wB > 0)) mtfAlignment = "BULL_BIAS";
  else if (dS + wS + mS > dB + wB + mB && (dS > 0 || wS > 0)) mtfAlignment = "BEAR_BIAS";
  const tierScore = dB * 8 + wB * 10 + mB * 12 - (dS * 8 + wS * 10 + mS * 12);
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
      M: snapM
    },
    mtfAlignment,
    bullScore: rawScore,
    dataSource,
    lastUpdated: workingDaily[workingDaily.length - 1].time
  };
}

// shared/universe.ts
var NSE_SUBSECTORS = [
  // Auto
  { sector: "Auto", subSector: "Auto Components", nseCount: 71 },
  { sector: "Auto", subSector: "Automobiles", nseCount: 26 },
  { sector: "Auto", subSector: "Automotive - OEM", nseCount: 15 },
  { sector: "Auto", subSector: "Tyres", nseCount: 12 },
  // Capital Markets
  { sector: "Capital Markets", subSector: "Asset Mgmt & Broking", nseCount: 46 },
  // Chemicals
  { sector: "Chemicals", subSector: "Agri Inputs", nseCount: 68 },
  { sector: "Chemicals", subSector: "Bulk Chemicals", nseCount: 45 },
  { sector: "Chemicals", subSector: "Dyes & Pigments", nseCount: 20 },
  { sector: "Chemicals", subSector: "Specialty Chemicals", nseCount: 63 },
  // Consumer Durables
  { sector: "Consumer Durables", subSector: "Consumer Durables", nseCount: 41 },
  // Consumption
  { sector: "Consumption", subSector: "Alcoholic Beverages", nseCount: 14 },
  { sector: "Consumption", subSector: "Apparel Manufacturing & Retail", nseCount: 18 },
  { sector: "Consumption", subSector: "Consumer Discretionary", nseCount: 43 },
  { sector: "Consumption", subSector: "Consumer Staples", nseCount: 72 },
  { sector: "Consumption", subSector: "Footwear & Leather", nseCount: 16 },
  { sector: "Consumption", subSector: "Jewelry", nseCount: 33 },
  { sector: "Consumption", subSector: "Paints & Coatings", nseCount: 9 },
  { sector: "Consumption", subSector: "Restaurants & QSR", nseCount: 9 },
  { sector: "Consumption", subSector: "Retail", nseCount: 35 },
  { sector: "Consumption", subSector: "Textile - Spinning", nseCount: 55 },
  { sector: "Consumption", subSector: "Textiles - Processing", nseCount: 37 },
  { sector: "Consumption", subSector: "Textiles & Apparel", nseCount: 51 },
  // Core Housing
  { sector: "Core Housing", subSector: "Ceramic & Stone Products", nseCount: 21 },
  // Defence
  { sector: "Defence", subSector: "Defense & Aerospace", nseCount: 31 },
  // Energy
  { sector: "Energy", subSector: "Cable", nseCount: 18 },
  { sector: "Energy", subSector: "Electrical Equipment", nseCount: 58 },
  { sector: "Energy", subSector: "Heavy Electrical Equipment", nseCount: 31 },
  { sector: "Energy", subSector: "Power Generation", nseCount: 47 },
  // Financial Services
  { sector: "Financial Services", subSector: "Finance - Housing", nseCount: 17 },
  { sector: "Financial Services", subSector: "Finance - Investment", nseCount: 40 },
  { sector: "Financial Services", subSector: "Finance - Others", nseCount: 27 },
  { sector: "Financial Services", subSector: "Insurance", nseCount: 13 },
  { sector: "Financial Services", subSector: "NBFCs", nseCount: 77 },
  { sector: "Financial Services", subSector: "Private Banks", nseCount: 29 },
  { sector: "Financial Services", subSector: "PSU Banks", nseCount: 12 },
  // FMCG
  { sector: "FMCG", subSector: "Agri Commodities", nseCount: 65 },
  // Healthcare
  { sector: "Healthcare", subSector: "Healthcare Devices & Biotech", nseCount: 15 },
  { sector: "Healthcare", subSector: "Hospitals & Diagnostics", nseCount: 36 },
  // Infrastructure
  { sector: "Infrastructure", subSector: "Cement & Materials", nseCount: 58 },
  { sector: "Infrastructure", subSector: "Infra & Construction", nseCount: 69 },
  // IT
  { sector: "IT", subSector: "BPO Services", nseCount: 28 },
  { sector: "IT", subSector: "Consumer Platforms", nseCount: 21 },
  { sector: "IT", subSector: "IT Products & Platforms", nseCount: 55 },
  { sector: "IT", subSector: "IT Services", nseCount: 27 },
  { sector: "IT", subSector: "IT Software", nseCount: 64 },
  // Manufacturing
  { sector: "Manufacturing", subSector: "Batteries", nseCount: 7 },
  { sector: "Manufacturing", subSector: "Engineering - Construction", nseCount: 52 },
  { sector: "Manufacturing", subSector: "Engineering - Industrial Equipments", nseCount: 62 },
  { sector: "Manufacturing", subSector: "Industrial - Pumps/Engines", nseCount: 14 },
  { sector: "Manufacturing", subSector: "Industrials", nseCount: 77 },
  { sector: "Manufacturing", subSector: "Packaging", nseCount: 48 },
  { sector: "Manufacturing", subSector: "Plastic Products", nseCount: 59 },
  // Media
  { sector: "Media", subSector: "Media & Entertainment", nseCount: 42 },
  { sector: "Media", subSector: "Publishing & Print", nseCount: 21 },
  { sector: "Media", subSector: "TV & Broadcasting", nseCount: 18 },
  // Metal
  { sector: "Metal", subSector: "Ferrous Metals", nseCount: 68 },
  { sector: "Metal", subSector: "Metal Products", nseCount: 81 },
  { sector: "Metal", subSector: "Non-Ferrous Metals", nseCount: 21 },
  // Oil & Gas
  { sector: "Oil & Gas", subSector: "Oil & Gas", nseCount: 46 },
  // Pharma
  { sector: "Pharma", subSector: "Pharmaceuticals - APIs", nseCount: 32 },
  { sector: "Pharma", subSector: "Pharmaceuticals - Large & Mid", nseCount: 27 },
  { sector: "Pharma", subSector: "Pharmaceuticals - Small", nseCount: 77 },
  // Railways PSU
  { sector: "Railways PSU", subSector: "Railways", nseCount: 12 },
  // Realty
  { sector: "Realty", subSector: "Real Estate", nseCount: 65 },
  // Services
  { sector: "Services", subSector: "Diversified / Others", nseCount: 30 },
  { sector: "Services", subSector: "EdTech", nseCount: 21 },
  { sector: "Services", subSector: "HR & Staffing", nseCount: 20 },
  { sector: "Services", subSector: "Telecom", nseCount: 33 },
  { sector: "Services", subSector: "Trading", nseCount: 59 },
  // Tourism
  { sector: "Tourism", subSector: "Hotels & Resorts", nseCount: 48 },
  // Transportation & Logistics
  { sector: "Transportation & Logistics", subSector: "Logistics", nseCount: 68 },
  { sector: "Transportation & Logistics", subSector: "Shipping / Port / Airlines", nseCount: 18 }
];
var BENCHMARK_INDEX = {
  symbol: "NIFTY50",
  yahooSymbol: "^NSEI",
  name: "Nifty 50",
  sector: "Broad Market",
  subSector: "Large Cap Index",
  mc: "Large Cap",
  isIndex: true,
  pe: 21
};
var MARKET_INDICES = [
  BENCHMARK_INDEX,
  {
    symbol: "NEXT50",
    yahooSymbol: "^NSMIDCP",
    name: "Nifty Next 50",
    sector: "Broad Market",
    subSector: "Next 50 Index",
    mc: "Large Cap",
    isIndex: true,
    pe: 19
  },
  {
    symbol: "NIFTY500",
    yahooSymbol: "^CRSLDX",
    name: "Nifty 500",
    sector: "Broad Market",
    subSector: "Broad Index",
    mc: "Large Cap",
    isIndex: true,
    pe: 23
  },
  {
    symbol: "MIDCAP100",
    yahooSymbol: "^CNXMIDCAP",
    name: "Midcap 100",
    sector: "Broad Market",
    subSector: "Midcap Index",
    mc: "Mid Cap",
    isIndex: true,
    pe: 30
  },
  {
    symbol: "SMALLCAP100",
    yahooSymbol: "^CNXSC",
    name: "Smallcap 100",
    sector: "Broad Market",
    subSector: "Smallcap Index",
    mc: "Small Cap",
    isIndex: true,
    pe: 33
  },
  {
    symbol: "MICROCAP250",
    yahooSymbol: "^CNXSC",
    name: "Microcap 250",
    sector: "Broad Market",
    subSector: "Microcap Index",
    mc: "Small Cap",
    isIndex: true,
    pe: 29
  }
];
var STOCK_UNIVERSE = [
  // Auto
  { symbol: "ROLEXRINGS", yahooSymbol: "ROLEXRINGS.NS", name: "Rolex Rings Limited", sector: "Auto", subSector: "Auto Components", mc: "Small Cap" },
  { symbol: "SHARDAMOTR", yahooSymbol: "SHARDAMOTR.NS", name: "Sharda Motor Industries", sector: "Auto", subSector: "Auto Components", mc: "Small Cap" },
  { symbol: "SHANTIGEAR", yahooSymbol: "SHANTIGEAR.NS", name: "Shanthi Gears Limited", sector: "Auto", subSector: "Auto Components", mc: "Small Cap" },
  { symbol: "CARRARO", yahooSymbol: "CARRARO.NS", name: "Carraro India Limited", sector: "Auto", subSector: "Auto Components", mc: "Small Cap" },
  { symbol: "RACLGEAR", yahooSymbol: "RACLGEAR.NS", name: "RACL Geartech Limited", sector: "Auto", subSector: "Auto Components", mc: "Small Cap" },
  { symbol: "MOTHERSON", yahooSymbol: "MOTHERSON.NS", name: "Samvardhana Motherson", sector: "Auto", subSector: "Auto Components", mc: "Large Cap" },
  { symbol: "FORCEMOT", yahooSymbol: "FORCEMOT.NS", name: "Force Motors Limited", sector: "Auto", subSector: "Automobiles", mc: "Small Cap" },
  { symbol: "ATHERENERG", yahooSymbol: "ATHERENERG.NS", name: "Ather Energy Limited", sector: "Auto", subSector: "Automobiles", mc: "Small Cap" },
  { symbol: "EICHERMOT", yahooSymbol: "EICHERMOT.NS", name: "Eicher Motors Limited", sector: "Auto", subSector: "Automobiles", mc: "Large Cap" },
  { symbol: "TMPV", yahooSymbol: "TMPV.NS", name: "Tata Motors Passenger Veh", sector: "Auto", subSector: "Automotive - OEM", mc: "Large Cap" },
  { symbol: "TMCV", yahooSymbol: "TMCV.NS", name: "Tata Motors Commercial Veh", sector: "Auto", subSector: "Automotive - OEM", mc: "Large Cap" },
  { symbol: "MARUTI", yahooSymbol: "MARUTI.NS", name: "Maruti Suzuki India Ltd", sector: "Auto", subSector: "Automotive - OEM", mc: "Large Cap" },
  { symbol: "M&M", yahooSymbol: "M&M.NS", name: "Mahindra & Mahindra Ltd", sector: "Auto", subSector: "Automotive - OEM", mc: "Large Cap" },
  { symbol: "MRF", yahooSymbol: "MRF.NS", name: "MRF Limited", sector: "Auto", subSector: "Tyres", mc: "Mid Cap" },
  { symbol: "APOLLOTYRE", yahooSymbol: "APOLLOTYRE.NS", name: "Apollo Tyres Limited", sector: "Auto", subSector: "Tyres", mc: "Mid Cap" },
  { symbol: "CEATLTD", yahooSymbol: "CEATLTD.NS", name: "CEAT Limited", sector: "Auto", subSector: "Tyres", mc: "Small Cap" },
  // Capital Markets
  { symbol: "BSE", yahooSymbol: "BSE.NS", name: "BSE Limited", sector: "Capital Markets", subSector: "Asset Mgmt & Broking", mc: "Mid Cap" },
  { symbol: "CDSL", yahooSymbol: "CDSL.NS", name: "Central Depository Services", sector: "Capital Markets", subSector: "Asset Mgmt & Broking", mc: "Mid Cap" },
  { symbol: "ANGELONE", yahooSymbol: "ANGELONE.NS", name: "Angel One Limited", sector: "Capital Markets", subSector: "Asset Mgmt & Broking", mc: "Mid Cap" },
  { symbol: "MCX", yahooSymbol: "MCX.NS", name: "Multi Commodity Exchange", sector: "Capital Markets", subSector: "Asset Mgmt & Broking", mc: "Mid Cap" },
  // Chemicals
  { symbol: "DEEPAKFERT", yahooSymbol: "DEEPAKFERT.NS", name: "Deepak Fertilisers", sector: "Chemicals", subSector: "Agri Inputs", mc: "Small Cap" },
  { symbol: "PIIND", yahooSymbol: "PIIND.NS", name: "PI Industries Limited", sector: "Chemicals", subSector: "Agri Inputs", mc: "Mid Cap" },
  { symbol: "COROMANDEL", yahooSymbol: "COROMANDEL.NS", name: "Coromandel International", sector: "Chemicals", subSector: "Agri Inputs", mc: "Mid Cap" },
  { symbol: "ACI", yahooSymbol: "ACI.NS", name: "Archean Chemical Ind", sector: "Chemicals", subSector: "Bulk Chemicals", mc: "Small Cap" },
  { symbol: "CHEMPLASTS", yahooSymbol: "CHEMPLASTS.NS", name: "Chemplast Sanmar Ltd", sector: "Chemicals", subSector: "Bulk Chemicals", mc: "Small Cap" },
  { symbol: "TATACHEM", yahooSymbol: "TATACHEM.NS", name: "Tata Chemicals Limited", sector: "Chemicals", subSector: "Bulk Chemicals", mc: "Mid Cap" },
  { symbol: "SUDARSCHEM", yahooSymbol: "SUDARSCHEM.NS", name: "Sudarshan Chemical Ind", sector: "Chemicals", subSector: "Dyes & Pigments", mc: "Small Cap" },
  { symbol: "BODALCHEM", yahooSymbol: "BODALCHEM.NS", name: "Bodal Chemicals Limited", sector: "Chemicals", subSector: "Dyes & Pigments", mc: "Small Cap" },
  { symbol: "HSCL", yahooSymbol: "HSCL.NS", name: "Himadri Speciality Chemical", sector: "Chemicals", subSector: "Specialty Chemicals", mc: "Small Cap" },
  { symbol: "SRF", yahooSymbol: "SRF.NS", name: "SRF Limited", sector: "Chemicals", subSector: "Specialty Chemicals", mc: "Large Cap" },
  { symbol: "NAVINFLUOR", yahooSymbol: "NAVINFLUOR.NS", name: "Navin Fluorine Intl", sector: "Chemicals", subSector: "Specialty Chemicals", mc: "Mid Cap" },
  // Consumer Durables
  { symbol: "DIXON", yahooSymbol: "DIXON.NS", name: "Dixon Technologies India", sector: "Consumer Durables", subSector: "Consumer Durables", mc: "Mid Cap" },
  { symbol: "HAVELLS", yahooSymbol: "HAVELLS.NS", name: "Havells India Limited", sector: "Consumer Durables", subSector: "Consumer Durables", mc: "Large Cap" },
  { symbol: "VOLTAS", yahooSymbol: "VOLTAS.NS", name: "Voltas Limited", sector: "Consumer Durables", subSector: "Consumer Durables", mc: "Mid Cap" },
  // Consumption
  { symbol: "UNITDSPR", yahooSymbol: "UNITDSPR.NS", name: "United Spirits Limited", sector: "Consumption", subSector: "Alcoholic Beverages", mc: "Large Cap" },
  { symbol: "RADICO", yahooSymbol: "RADICO.NS", name: "Radico Khaitan Limited", sector: "Consumption", subSector: "Alcoholic Beverages", mc: "Mid Cap" },
  { symbol: "RAYMOND", yahooSymbol: "RAYMOND.NS", name: "Raymond Limited", sector: "Consumption", subSector: "Apparel Manufacturing & Retail", mc: "Small Cap" },
  { symbol: "ABFRL", yahooSymbol: "ABFRL.NS", name: "Aditya Birla Fashion", sector: "Consumption", subSector: "Apparel Manufacturing & Retail", mc: "Mid Cap" },
  { symbol: "BLUEDART", yahooSymbol: "BLUEDART.NS", name: "Blue Dart Express", sector: "Transportation & Logistics", subSector: "Logistics", mc: "Mid Cap" },
  { symbol: "DELHIVERY", yahooSymbol: "DELHIVERY.NS", name: "Delhivery Limited", sector: "Transportation & Logistics", subSector: "Logistics", mc: "Mid Cap" },
  { symbol: "INDIGO", yahooSymbol: "INDIGO.NS", name: "InterGlobe Aviation Ltd", sector: "Transportation & Logistics", subSector: "Shipping / Port / Airlines", mc: "Large Cap" },
  { symbol: "GESHIP", yahooSymbol: "GESHIP.NS", name: "Great Eastern Shipping", sector: "Transportation & Logistics", subSector: "Shipping / Port / Airlines", mc: "Small Cap" },
  { symbol: "ETHOSLTD", yahooSymbol: "ETHOSLTD.NS", name: "Ethos Limited", sector: "Consumption", subSector: "Consumer Discretionary", mc: "Small Cap" },
  { symbol: "BATAINDIA", yahooSymbol: "BATAINDIA.NS", name: "Bata India Limited", sector: "Consumption", subSector: "Footwear & Leather", mc: "Mid Cap" },
  { symbol: "RELAXO", yahooSymbol: "RELAXO.NS", name: "Relaxo Footwears Ltd", sector: "Consumption", subSector: "Footwear & Leather", mc: "Mid Cap" },
  { symbol: "TITAN", yahooSymbol: "TITAN.NS", name: "Titan Company Limited", sector: "Consumption", subSector: "Jewelry", mc: "Large Cap" },
  { symbol: "KALYANKJIL", yahooSymbol: "KALYANKJIL.NS", name: "Kalyan Jewellers India", sector: "Consumption", subSector: "Jewelry", mc: "Mid Cap" },
  { symbol: "ASIANPAINT", yahooSymbol: "ASIANPAINT.NS", name: "Asian Paints Limited", sector: "Consumption", subSector: "Paints & Coatings", mc: "Large Cap" },
  { symbol: "BERGEPAINT", yahooSymbol: "BERGEPAINT.NS", name: "Berger Paints India", sector: "Consumption", subSector: "Paints & Coatings", mc: "Mid Cap" },
  { symbol: "JUBLFOOD", yahooSymbol: "JUBLFOOD.NS", name: "Jubilant FoodWorks", sector: "Consumption", subSector: "Restaurants & QSR", mc: "Mid Cap" },
  { symbol: "DEVYANI", yahooSymbol: "DEVYANI.NS", name: "Devyani International", sector: "Consumption", subSector: "Restaurants & QSR", mc: "Mid Cap" },
  { symbol: "STYLEBAAZA", yahooSymbol: "STYLEBAAZA.NS", name: "Baazar Style Retail Ltd", sector: "Consumption", subSector: "Retail", mc: "Small Cap" },
  { symbol: "TRENT", yahooSymbol: "TRENT.NS", name: "Trent Limited", sector: "Consumption", subSector: "Retail", mc: "Large Cap" },
  { symbol: "DMART", yahooSymbol: "DMART.NS", name: "Avenue Supermarts Ltd", sector: "Consumption", subSector: "Retail", mc: "Large Cap" },
  { symbol: "HINDUNILVR", yahooSymbol: "HINDUNILVR.NS", name: "Hindustan Unilever Ltd", sector: "Consumption", subSector: "Consumer Staples", mc: "Large Cap" },
  { symbol: "ITC", yahooSymbol: "ITC.NS", name: "ITC Limited", sector: "Consumption", subSector: "Consumer Staples", mc: "Large Cap" },
  { symbol: "ICIL", yahooSymbol: "ICIL.NS", name: "Indo Count Industries", sector: "Consumption", subSector: "Textile - Spinning", mc: "Small Cap" },
  { symbol: "VTL", yahooSymbol: "VTL.NS", name: "Vardhman Textiles Ltd", sector: "Consumption", subSector: "Textile - Spinning", mc: "Small Cap" },
  { symbol: "ALOKINDS", yahooSymbol: "ALOKINDS.NS", name: "Alok Industries Ltd", sector: "Consumption", subSector: "Textiles - Processing", mc: "Small Cap" },
  { symbol: "WELSPUNLIV", yahooSymbol: "WELSPUNLIV.NS", name: "Welspun Living Limited", sector: "Consumption", subSector: "Textiles & Apparel", mc: "Small Cap" },
  { symbol: "PAGEIND", yahooSymbol: "PAGEIND.NS", name: "Page Industries Limited", sector: "Consumption", subSector: "Textiles & Apparel", mc: "Mid Cap" },
  // Core Housing
  { symbol: "KAJARIACER", yahooSymbol: "KAJARIACER.NS", name: "Kajaria Ceramics Ltd", sector: "Core Housing", subSector: "Ceramic & Stone Products", mc: "Mid Cap" },
  { symbol: "CERA", yahooSymbol: "CERA.NS", name: "Cera Sanitaryware Ltd", sector: "Core Housing", subSector: "Ceramic & Stone Products", mc: "Small Cap" },
  // Defence
  { symbol: "DATAPATTNS", yahooSymbol: "DATAPATTNS.NS", name: "Data Patterns (India) Ltd", sector: "Defence", subSector: "Defense & Aerospace", mc: "Small Cap" },
  { symbol: "ROSSTECH", yahooSymbol: "ROSSTECH.NS", name: "Rossell Techsys Ltd", sector: "Defence", subSector: "Defense & Aerospace", mc: "Small Cap" },
  { symbol: "C2C", yahooSymbol: "C2C.NS", name: "C2C Advanced Systems Ltd", sector: "Defence", subSector: "Defense & Aerospace", mc: "Small Cap" },
  { symbol: "BEL", yahooSymbol: "BEL.NS", name: "Bharat Electronics Ltd", sector: "Defence", subSector: "Defense & Aerospace", mc: "Large Cap" },
  { symbol: "HAL", yahooSymbol: "HAL.NS", name: "Hindustan Aeronautics Ltd", sector: "Defence", subSector: "Defense & Aerospace", mc: "Large Cap" },
  { symbol: "MAZDOCK", yahooSymbol: "MAZDOCK.NS", name: "Mazagon Dock Shipbuilders", sector: "Defence", subSector: "Defense & Aerospace", mc: "Mid Cap" },
  // Energy
  { symbol: "ADVAIT", yahooSymbol: "ADVAIT.NS", name: "Advait Energy Transitions", sector: "Energy", subSector: "Cable", mc: "Small Cap" },
  { symbol: "KEI", yahooSymbol: "KEI.NS", name: "KEI Industries Limited", sector: "Energy", subSector: "Cable", mc: "Mid Cap" },
  { symbol: "CENTUM", yahooSymbol: "CENTUM.NS", name: "Centum Electronics Ltd", sector: "Energy", subSector: "Electrical Equipment", mc: "Small Cap" },
  { symbol: "VIKRAMSOLR", yahooSymbol: "VIKRAMSOLR.NS", name: "Vikram Solar Limited", sector: "Energy", subSector: "Electrical Equipment", mc: "Small Cap" },
  { symbol: "SIEMENS", yahooSymbol: "SIEMENS.NS", name: "Siemens Limited", sector: "Energy", subSector: "Heavy Electrical Equipment", mc: "Large Cap" },
  { symbol: "ABB", yahooSymbol: "ABB.NS", name: "ABB India Limited", sector: "Energy", subSector: "Heavy Electrical Equipment", mc: "Large Cap" },
  { symbol: "SOLARWORLD", yahooSymbol: "SOLARWORLD.NS", name: "SolarWorld Energy", sector: "Energy", subSector: "Power Generation", mc: "Small Cap" },
  { symbol: "NTPC", yahooSymbol: "NTPC.NS", name: "NTPC Limited", sector: "Energy", subSector: "Power Generation", mc: "Large Cap" },
  { symbol: "POWERGRID", yahooSymbol: "POWERGRID.NS", name: "Power Grid Corp of India", sector: "Energy", subSector: "Power Generation", mc: "Large Cap" },
  // Financial Services
  { symbol: "LICHSGFIN", yahooSymbol: "LICHSGFIN.NS", name: "LIC Housing Finance", sector: "Financial Services", subSector: "Finance - Housing", mc: "Mid Cap" },
  { symbol: "AAVAS", yahooSymbol: "AAVAS.NS", name: "Aavas Financiers Ltd", sector: "Financial Services", subSector: "Finance - Housing", mc: "Small Cap" },
  { symbol: "JIOFIN", yahooSymbol: "JIOFIN.NS", name: "Jio Financial Services", sector: "Financial Services", subSector: "Finance - Investment", mc: "Large Cap" },
  { symbol: "TFCILTD", yahooSymbol: "TFCILTD.NS", name: "Tourism Finance Corp", sector: "Financial Services", subSector: "Finance - Others", mc: "Small Cap" },
  { symbol: "SBILIFE", yahooSymbol: "SBILIFE.NS", name: "SBI Life Insurance Co", sector: "Financial Services", subSector: "Insurance", mc: "Large Cap" },
  { symbol: "HDFCLIFE", yahooSymbol: "HDFCLIFE.NS", name: "HDFC Life Insurance Co", sector: "Financial Services", subSector: "Insurance", mc: "Large Cap" },
  { symbol: "BAJFINANCE", yahooSymbol: "BAJFINANCE.NS", name: "Bajaj Finance Limited", sector: "Financial Services", subSector: "NBFCs", mc: "Large Cap" },
  { symbol: "CHOLAFIN", yahooSymbol: "CHOLAFIN.NS", name: "Cholamandalam Inv & Fin", sector: "Financial Services", subSector: "NBFCs", mc: "Large Cap" },
  { symbol: "HDFCBANK", yahooSymbol: "HDFCBANK.NS", name: "HDFC Bank Limited", sector: "Financial Services", subSector: "Private Banks", mc: "Large Cap" },
  { symbol: "ICICIBANK", yahooSymbol: "ICICIBANK.NS", name: "ICICI Bank Limited", sector: "Financial Services", subSector: "Private Banks", mc: "Large Cap" },
  { symbol: "SBIN", yahooSymbol: "SBIN.NS", name: "State Bank of India", sector: "Financial Services", subSector: "PSU Banks", mc: "Large Cap" },
  { symbol: "BANKBARODA", yahooSymbol: "BANKBARODA.NS", name: "Bank of Baroda", sector: "Financial Services", subSector: "PSU Banks", mc: "Large Cap" },
  // FMCG
  { symbol: "CUPID", yahooSymbol: "CUPID.NS", name: "Cupid Limited", sector: "FMCG", subSector: "Agri Commodities", mc: "Small Cap" },
  { symbol: "PATANJALI", yahooSymbol: "PATANJALI.NS", name: "Patanjali Foods Ltd", sector: "FMCG", subSector: "Agri Commodities", mc: "Mid Cap" },
  { symbol: "LTFOODS", yahooSymbol: "LTFOODS.NS", name: "LT Foods Limited", sector: "FMCG", subSector: "Agri Commodities", mc: "Small Cap" },
  // Healthcare
  { symbol: "POLYMED", yahooSymbol: "POLYMED.NS", name: "Poly Medicure Limited", sector: "Healthcare", subSector: "Healthcare Devices & Biotech", mc: "Mid Cap" },
  { symbol: "SYNGENE", yahooSymbol: "SYNGENE.NS", name: "Syngene International", sector: "Healthcare", subSector: "Healthcare Devices & Biotech", mc: "Mid Cap" },
  { symbol: "MAXHEALTH", yahooSymbol: "MAXHEALTH.NS", name: "Max Healthcare Institute", sector: "Healthcare", subSector: "Hospitals & Diagnostics", mc: "Large Cap" },
  { symbol: "APOLLOHOSP", yahooSymbol: "APOLLOHOSP.NS", name: "Apollo Hospitals Ent", sector: "Healthcare", subSector: "Hospitals & Diagnostics", mc: "Large Cap" },
  // Infrastructure
  { symbol: "ULTRACEMCO", yahooSymbol: "ULTRACEMCO.NS", name: "UltraTech Cement Ltd", sector: "Infrastructure", subSector: "Cement & Materials", mc: "Large Cap" },
  { symbol: "AMBUJACEM", yahooSymbol: "AMBUJACEM.NS", name: "Ambuja Cements Limited", sector: "Infrastructure", subSector: "Cement & Materials", mc: "Large Cap" },
  { symbol: "LT", yahooSymbol: "LT.NS", name: "Larsen & Toubro Limited", sector: "Infrastructure", subSector: "Infra & Construction", mc: "Large Cap" },
  { symbol: "NCC", yahooSymbol: "NCC.NS", name: "NCC Limited", sector: "Infrastructure", subSector: "Infra & Construction", mc: "Small Cap" },
  // IT
  { symbol: "FSL", yahooSymbol: "FSL.NS", name: "Firstsource Solutions", sector: "IT", subSector: "BPO Services", mc: "Small Cap" },
  { symbol: "ECLERX", yahooSymbol: "ECLERX.NS", name: "eClerx Services Limited", sector: "IT", subSector: "BPO Services", mc: "Small Cap" },
  { symbol: "NAUKRI", yahooSymbol: "NAUKRI.NS", name: "Info Edge (India) Ltd", sector: "IT", subSector: "Consumer Platforms", mc: "Large Cap" },
  { symbol: "ETERNAL", yahooSymbol: "ETERNAL.NS", name: "Eternal Limited (Zomato)", sector: "IT", subSector: "Consumer Platforms", mc: "Large Cap" },
  { symbol: "RATEGAIN", yahooSymbol: "RATEGAIN.NS", name: "RateGain Travel Technologies", sector: "IT", subSector: "IT Products & Platforms", mc: "Small Cap" },
  { symbol: "KPITTECH", yahooSymbol: "KPITTECH.NS", name: "KPIT Technologies Ltd", sector: "IT", subSector: "IT Products & Platforms", mc: "Mid Cap" },
  { symbol: "TCS", yahooSymbol: "TCS.NS", name: "Tata Consultancy Services", sector: "IT", subSector: "IT Services", mc: "Large Cap" },
  { symbol: "INFY", yahooSymbol: "INFY.NS", name: "Infosys Limited", sector: "IT", subSector: "IT Services", mc: "Large Cap" },
  { symbol: "AURIONPRO", yahooSymbol: "AURIONPRO.NS", name: "Aurionpro Solutions Ltd", sector: "IT", subSector: "IT Software", mc: "Small Cap" },
  { symbol: "SAKSOFT", yahooSymbol: "SAKSOFT.NS", name: "Saksoft Limited", sector: "IT", subSector: "IT Software", mc: "Small Cap" },
  { symbol: "PERSISTENT", yahooSymbol: "PERSISTENT.NS", name: "Persistent Systems Ltd", sector: "IT", subSector: "IT Software", mc: "Mid Cap" },
  { symbol: "COFORGE", yahooSymbol: "COFORGE.NS", name: "Coforge Limited", sector: "IT", subSector: "IT Software", mc: "Mid Cap" },
  // Manufacturing
  { symbol: "EXIDEIND", yahooSymbol: "EXIDEIND.NS", name: "Exide Industries Limited", sector: "Manufacturing", subSector: "Batteries", mc: "Mid Cap" },
  { symbol: "ARE&M", yahooSymbol: "ARE&M.NS", name: "Amara Raja Energy & Mob", sector: "Manufacturing", subSector: "Batteries", mc: "Mid Cap" },
  { symbol: "THERMAX", yahooSymbol: "THERMAX.NS", name: "Thermax Limited", sector: "Manufacturing", subSector: "Engineering - Construction", mc: "Mid Cap" },
  { symbol: "POLYCAB", yahooSymbol: "POLYCAB.NS", name: "Polycab India Limited", sector: "Manufacturing", subSector: "Engineering - Industrial Equipments", mc: "Mid Cap" },
  { symbol: "CUMMINSIND", yahooSymbol: "CUMMINSIND.NS", name: "Cummins India Limited", sector: "Manufacturing", subSector: "Engineering - Industrial Equipments", mc: "Large Cap" },
  { symbol: "GREAVESCOT", yahooSymbol: "GREAVESCOT.NS", name: "Greaves Cotton Limited", sector: "Manufacturing", subSector: "Industrial - Pumps/Engines", mc: "Small Cap" },
  { symbol: "KIRLOSBROS", yahooSymbol: "KIRLOSBROS.NS", name: "Kirloskar Brothers Ltd", sector: "Manufacturing", subSector: "Industrial - Pumps/Engines", mc: "Small Cap" },
  { symbol: "APCOTEXIND", yahooSymbol: "APCOTEXIND.NS", name: "Apcotex Industries Ltd", sector: "Manufacturing", subSector: "Industrials", mc: "Small Cap" },
  { symbol: "STALLION", yahooSymbol: "STALLION.NS", name: "Stallion India Fluorochem", sector: "Manufacturing", subSector: "Industrials", mc: "Small Cap" },
  { symbol: "EPL", yahooSymbol: "EPL.NS", name: "EPL Limited", sector: "Manufacturing", subSector: "Packaging", mc: "Small Cap" },
  { symbol: "UFLEX", yahooSymbol: "UFLEX.NS", name: "Uflex Limited", sector: "Manufacturing", subSector: "Packaging", mc: "Small Cap" },
  { symbol: "ASTRAL", yahooSymbol: "ASTRAL.NS", name: "Astral Limited", sector: "Manufacturing", subSector: "Plastic Products", mc: "Mid Cap" },
  { symbol: "SUPREMEIND", yahooSymbol: "SUPREMEIND.NS", name: "Supreme Industries Ltd", sector: "Manufacturing", subSector: "Plastic Products", mc: "Mid Cap" },
  // Media
  { symbol: "PVRINOX", yahooSymbol: "PVRINOX.NS", name: "PVR INOX Limited", sector: "Media", subSector: "Media & Entertainment", mc: "Small Cap" },
  { symbol: "SAREGAMA", yahooSymbol: "SAREGAMA.NS", name: "Saregama India Limited", sector: "Media", subSector: "Media & Entertainment", mc: "Small Cap" },
  { symbol: "DBCORP", yahooSymbol: "DBCORP.NS", name: "D.B. Corp Limited", sector: "Media", subSector: "Publishing & Print", mc: "Small Cap" },
  { symbol: "SUNTV", yahooSymbol: "SUNTV.NS", name: "Sun TV Network Limited", sector: "Media", subSector: "TV & Broadcasting", mc: "Mid Cap" },
  // Metal
  { symbol: "RATNAVEER", yahooSymbol: "RATNAVEER.NS", name: "Ratnaveer Precision Eng", sector: "Metal", subSector: "Ferrous Metals", mc: "Small Cap" },
  { symbol: "TATASTEEL", yahooSymbol: "TATASTEEL.NS", name: "Tata Steel Limited", sector: "Metal", subSector: "Ferrous Metals", mc: "Large Cap" },
  { symbol: "JSWSTEEL", yahooSymbol: "JSWSTEEL.NS", name: "JSW Steel Limited", sector: "Metal", subSector: "Ferrous Metals", mc: "Large Cap" },
  { symbol: "BHARATFORG", yahooSymbol: "BHARATFORG.NS", name: "Bharat Forge Limited", sector: "Metal", subSector: "Metal Products", mc: "Mid Cap" },
  { symbol: "APLAPOLLO", yahooSymbol: "APLAPOLLO.NS", name: "APL Apollo Tubes Ltd", sector: "Metal", subSector: "Metal Products", mc: "Mid Cap" },
  { symbol: "HINDALCO", yahooSymbol: "HINDALCO.NS", name: "Hindalco Industries Ltd", sector: "Metal", subSector: "Non-Ferrous Metals", mc: "Large Cap" },
  { symbol: "NATIONALUM", yahooSymbol: "NATIONALUM.NS", name: "National Aluminium Co", sector: "Metal", subSector: "Non-Ferrous Metals", mc: "Mid Cap" },
  // Oil & Gas
  { symbol: "RELIANCE", yahooSymbol: "RELIANCE.NS", name: "Reliance Industries Ltd", sector: "Oil & Gas", subSector: "Oil & Gas", mc: "Large Cap" },
  { symbol: "HINDOILEXP", yahooSymbol: "HINDOILEXP.NS", name: "Hindustan Oil Exploration", sector: "Oil & Gas", subSector: "Oil & Gas", mc: "Small Cap" },
  { symbol: "ONGC", yahooSymbol: "ONGC.NS", name: "Oil & Natural Gas Corp", sector: "Oil & Gas", subSector: "Oil & Gas", mc: "Large Cap" },
  // Pharma
  { symbol: "AARTIDRUGS", yahooSymbol: "AARTIDRUGS.NS", name: "Aarti Drugs Limited", sector: "Pharma", subSector: "Pharmaceuticals - APIs", mc: "Small Cap" },
  { symbol: "DIVISLAB", yahooSymbol: "DIVISLAB.NS", name: "Divi's Laboratories Ltd", sector: "Pharma", subSector: "Pharmaceuticals - APIs", mc: "Large Cap" },
  { symbol: "SUNPHARMA", yahooSymbol: "SUNPHARMA.NS", name: "Sun Pharmaceutical Ind", sector: "Pharma", subSector: "Pharmaceuticals - Large & Mid", mc: "Large Cap" },
  { symbol: "CIPLA", yahooSymbol: "CIPLA.NS", name: "Cipla Limited", sector: "Pharma", subSector: "Pharmaceuticals - Large & Mid", mc: "Large Cap" },
  { symbol: "DRREDDY", yahooSymbol: "DRREDDY.NS", name: "Dr. Reddy's Laboratories", sector: "Pharma", subSector: "Pharmaceuticals - Large & Mid", mc: "Large Cap" },
  { symbol: "MARKSANS", yahooSymbol: "MARKSANS.NS", name: "Marksans Pharma Limited", sector: "Pharma", subSector: "Pharmaceuticals - Small", mc: "Small Cap" },
  { symbol: "NEULANDLAB", yahooSymbol: "NEULANDLAB.NS", name: "Neuland Laboratories", sector: "Pharma", subSector: "Pharmaceuticals - Small", mc: "Small Cap" },
  // Railways PSU
  { symbol: "RVNL", yahooSymbol: "RVNL.NS", name: "Rail Vikas Nigam Ltd", sector: "Railways PSU", subSector: "Railways", mc: "Mid Cap" },
  { symbol: "IRCTC", yahooSymbol: "IRCTC.NS", name: "Indian Railway Catering", sector: "Railways PSU", subSector: "Railways", mc: "Mid Cap" },
  { symbol: "IRFC", yahooSymbol: "IRFC.NS", name: "Indian Railway Finance", sector: "Railways PSU", subSector: "Railways", mc: "Large Cap" },
  // Realty
  { symbol: "DLF", yahooSymbol: "DLF.NS", name: "DLF Limited", sector: "Realty", subSector: "Real Estate", mc: "Large Cap" },
  { symbol: "LODHA", yahooSymbol: "LODHA.NS", name: "Macrotech Developers", sector: "Realty", subSector: "Real Estate", mc: "Large Cap" },
  { symbol: "OBEROIRLTY", yahooSymbol: "OBEROIRLTY.NS", name: "Oberoi Realty Limited", sector: "Realty", subSector: "Real Estate", mc: "Mid Cap" },
  // Services
  { symbol: "QUESS", yahooSymbol: "QUESS.NS", name: "Quess Corp Limited", sector: "Services", subSector: "HR & Staffing", mc: "Small Cap" },
  { symbol: "TEAMLEASE", yahooSymbol: "TEAMLEASE.NS", name: "TeamLease Services Ltd", sector: "Services", subSector: "HR & Staffing", mc: "Small Cap" },
  { symbol: "APTECHT", yahooSymbol: "APTECHT.NS", name: "Aptech Limited", sector: "Services", subSector: "EdTech", mc: "Small Cap" },
  { symbol: "MPSLTD", yahooSymbol: "MPSLTD.NS", name: "MPS Limited", sector: "Services", subSector: "EdTech", mc: "Small Cap" },
  { symbol: "BBOX", yahooSymbol: "BBOX.NS", name: "Black Box Limited", sector: "Services", subSector: "Telecom", mc: "Small Cap" },
  { symbol: "BHARTIARTL", yahooSymbol: "BHARTIARTL.NS", name: "Bharti Airtel Limited", sector: "Services", subSector: "Telecom", mc: "Large Cap" },
  { symbol: "REDINGTON", yahooSymbol: "REDINGTON.NS", name: "Redington Limited", sector: "Services", subSector: "Trading", mc: "Mid Cap" },
  { symbol: "MMTC", yahooSymbol: "MMTC.NS", name: "MMTC Limited", sector: "Services", subSector: "Trading", mc: "Small Cap" },
  { symbol: "JUSTDIAL", yahooSymbol: "JUSTDIAL.NS", name: "Just Dial Limited", sector: "Services", subSector: "Diversified / Others", mc: "Small Cap" },
  // Tourism
  { symbol: "THOMASCOOK", yahooSymbol: "THOMASCOOK.NS", name: "Thomas Cook (India) Ltd", sector: "Tourism", subSector: "Hotels & Resorts", mc: "Small Cap" },
  { symbol: "INDHOTEL", yahooSymbol: "INDHOTEL.NS", name: "Indian Hotels Co Ltd", sector: "Tourism", subSector: "Hotels & Resorts", mc: "Large Cap" },
  { symbol: "EIHOTEL", yahooSymbol: "EIHOTEL.NS", name: "EIH Limited", sector: "Tourism", subSector: "Hotels & Resorts", mc: "Small Cap" }
];

// server/seedGenerator.ts
function createRng(seedStr) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 1831565813;
    let t = Math.imul(h ^ h >>> 15, 1 | h);
    t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function generateTradingDays(count) {
  const days = [];
  const istToday = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(/* @__PURE__ */ new Date());
  const d = /* @__PURE__ */ new Date(`${istToday}T00:00:00Z`);
  while (days.length < count) {
    const dow = d.getUTCDay();
    if (dow !== 0 && dow !== 6) {
      days.push(d.toISOString().slice(0, 10));
    }
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return days.reverse();
}
var TRADING_DAYS = generateTradingDays(820);
var PROFILE_OVERRIDES = {
  NIFTY50: { price: 25935, profile: "STEADY_BULL" },
  NEXT50: { price: 73773, profile: "STEADY_BULL" },
  NIFTY500: { price: 24287, profile: "STEADY_BULL" },
  MIDCAP100: { price: 62913, profile: "B2_STRONG" },
  SMALLCAP100: { price: 19950, profile: "B2_STRONG" },
  MICROCAP250: { price: 25258, profile: "B1_EARLY" },
  AURIONPRO: { price: 680.15, profile: "VOL_SHOCKER" },
  CENTUM: { price: 4698.3, profile: "B3_BREAKOUT" },
  DATAPATTNS: { price: 4812, profile: "B3_BREAKOUT" },
  ROSSTECH: { price: 1709.8, profile: "B3_BREAKOUT" },
  ROLEXRINGS: { price: 201.51, profile: "B2_STRONG" },
  FORCEMOT: { price: 24190, profile: "B3_BREAKOUT" },
  ATHERENERG: { price: 2032.9, profile: "B2_STRONG" },
  SHARDAMOTR: { price: 1166.4, profile: "B2_STRONG" },
  AARTIDRUGS: { price: 541.8, profile: "B1_EARLY" },
  CHEMPLASTS: { price: 316.55, profile: "B3_BREAKOUT" },
  VIKRAMSOLR: { price: 165.96, profile: "VOL_SHOCKER" },
  SOLARWORLD: { price: 122, profile: "VOL_SHOCKER" },
  ACI: { price: 536.25, profile: "VOL_SHOCKER" },
  HSCL: { price: 614.1, profile: "B3_BREAKOUT" },
  BHARATFORG: { price: 1967.2, profile: "B2_STRONG" },
  CUPID: { price: 453.75, profile: "B3_BREAKOUT" },
  RATNAVEER: { price: 475.1, profile: "B2_STRONG" },
  RAYMOND: { price: 1383.4, profile: "B3_BREAKOUT" },
  C2C: { price: 194.6, profile: "B3_BREAKOUT" },
  CARRARO: { price: 678.4, profile: "B3_BREAKOUT" },
  GREAVESCOT: { price: 345.25, profile: "B3_BREAKOUT" },
  RELIANCE: { price: 1324.5, profile: "B1_EARLY" },
  TCS: { price: 4185, profile: "B2_STRONG" },
  INFY: { price: 1945, profile: "B2_STRONG" },
  HDFCBANK: { price: 1842, profile: "B1_EARLY" },
  ICICIBANK: { price: 1335, profile: "STEADY_BULL" },
  SBIN: { price: 862, profile: "B2_STRONG" },
  BEL: { price: 318.5, profile: "B3_BREAKOUT" },
  HAL: { price: 4520, profile: "B2_STRONG" },
  MAZDOCK: { price: 2490, profile: "SQUEEZE_COIL" },
  TATAMOTORS: { price: 798, profile: "S2_BEAR" },
  MARUTI: { price: 11420, profile: "SQUEEZE_COIL" },
  SUNPHARMA: { price: 1865, profile: "B2_STRONG" },
  CIPLA: { price: 1510, profile: "SQUEEZE_COIL" },
  DRREDDY: { price: 1275, profile: "B1_EARLY" },
  DLF: { price: 855, profile: "B1_EARLY" },
  TATASTEEL: { price: 148.5, profile: "S3_BREAKDOWN" },
  BAJFINANCE: { price: 7180, profile: "SQUEEZE_COIL" },
  TRENT: { price: 6940, profile: "B2_STRONG" },
  TITAN: { price: 3410, profile: "B1_EARLY" },
  DIXON: { price: 16420, profile: "B3_BREAKOUT" },
  POLYCAB: { price: 7210, profile: "B2_STRONG" },
  PERSISTENT: { price: 6150, profile: "B3_BREAKOUT" },
  COFORGE: { price: 8820, profile: "B2_STRONG" },
  KPITTECH: { price: 1410, profile: "S2_BEAR" },
  LT: { price: 3890, profile: "B1_EARLY" },
  NTPC: { price: 368, profile: "S2_BEAR" },
  POWERGRID: { price: 326, profile: "S3_BREAKDOWN" },
  HINDOILEXP: { price: 222.05, profile: "B2_STRONG" },
  THOMASCOOK: { price: 138.28, profile: "B2_STRONG" },
  STYLEBAAZA: { price: 583.2, profile: "B3_BREAKOUT" },
  DEEPAKFERT: { price: 1509.6, profile: "B2_STRONG" },
  RACLGEAR: { price: 1972.9, profile: "B2_STRONG" },
  SAKSOFT: { price: 149.3, profile: "B2_STRONG" },
  RATEGAIN: { price: 680, profile: "VOL_SHOCKER" },
  APCOTEXIND: { price: 568.8, profile: "VOL_SHOCKER" },
  ADVAIT: { price: 1930.5, profile: "VOL_SHOCKER" },
  STALLION: { price: 190.88, profile: "VOL_SHOCKER" },
  BBOX: { price: 1073.8, profile: "B2_STRONG" },
  TFCILTD: { price: 175.82, profile: "B3_BREAKOUT" },
  INDIGO: { price: 4480, profile: "B2_STRONG" }
};
var PROFILES = [
  "B3_BREAKOUT",
  "B2_STRONG",
  "B1_EARLY",
  "SQUEEZE_COIL",
  "VOL_SHOCKER",
  "S2_BEAR",
  "S3_BREAKDOWN",
  "STEADY_BULL"
];
function generateSeededBars(meta) {
  const rng = createRng(meta.symbol);
  const override = PROFILE_OVERRIDES[meta.symbol];
  const targetEndPrice = override?.price ?? Math.round((250 + rng() * 2400) * 100) / 100;
  const profile = override?.profile ?? PROFILES[Math.floor(rng() * PROFILES.length)];
  const n = TRADING_DAYS.length;
  const rawCloses = new Array(n);
  rawCloses[0] = 100;
  const cyclePeriod = 28 + Math.floor(rng() * 45);
  const cyclePhase = rng() * Math.PI * 2;
  for (let i = 1; i < n; i++) {
    const progress = i / n;
    const noise = (rng() - 0.5) * 0.022;
    const cycleWave = i < n - 30 ? Math.sin(i / cyclePeriod + cyclePhase) * 32e-4 : 0;
    let drift = 1e-4 + cycleWave;
    if (profile === "STEADY_BULL") {
      drift = i > n - 60 ? 18e-4 : 5e-4;
    } else if (profile === "B3_BREAKOUT") {
      if (i > n - 8) drift = 0.019;
      else if (i > n - 35) drift = 3e-3;
      else if (progress > 0.6) drift = 12e-4;
    } else if (profile === "B2_STRONG") {
      if (i > n - 18) drift = 8e-3;
      else if (progress > 0.5) drift = 9e-4;
    } else if (profile === "B1_EARLY") {
      if (i > n - 10) drift = 6e-3;
      else if (i > n - 45) drift = -3e-3;
      else drift = 6e-4;
    } else if (profile === "VOL_SHOCKER") {
      if (i >= n - 2) drift = 0.055;
      else if (i > n - 25) drift = 3e-3;
      else drift = 5e-4;
    } else if (profile === "SQUEEZE_COIL") {
      if (i > n - 25) {
        drift = 0;
        rawCloses[i] = rawCloses[i - 1] * (1 + (rng() - 0.5) * 45e-4);
        continue;
      }
      drift = 6e-4;
    } else if (profile === "S2_BEAR") {
      if (i > n - 25) drift = -9e-3;
      else if (i > n - 90) drift = -3e-3;
      else drift = 5e-4;
    } else if (profile === "S3_BREAKDOWN") {
      if (i > n - 10) drift = -0.017;
      else if (i > n - 60) drift = -4e-3;
      else drift = 3e-4;
    }
    const step = drift + (profile === "SQUEEZE_COIL" ? noise * 0.6 : noise);
    rawCloses[i] = Math.max(5, rawCloses[i - 1] * (1 + step));
  }
  const scale = targetEndPrice / rawCloses[n - 1];
  const baseVol = meta.isIndex ? 0 : Math.round(45e4 + rng() * 38e5);
  const bars = [];
  for (let i = 0; i < n; i++) {
    const close = Number((rawCloses[i] * scale).toFixed(2));
    const prevClose = i > 0 ? Number((rawCloses[i - 1] * scale).toFixed(2)) : close;
    const isCoil = profile === "SQUEEZE_COIL" && i > n - 25;
    const rangePct = isCoil ? 5e-3 : 0.012 + rng() * 0.018;
    const openGap = (rng() - 0.5) * 8e-3;
    const open = Number((prevClose * (1 + openGap)).toFixed(2));
    const bodyHi = Math.max(open, close);
    const bodyLo = Math.min(open, close);
    const high = Number((bodyHi * (1 + rng() * rangePct * 0.6)).toFixed(2));
    const low = Number(Math.max(0.05, bodyLo * (1 - rng() * rangePct * 0.6)).toFixed(2));
    let volMult = 0.65 + rng() * 0.9;
    if ((profile === "VOL_SHOCKER" || profile === "B3_BREAKOUT") && i >= n - 3) {
      volMult = 2.8 + rng() * 2.2;
    } else if (profile === "B2_STRONG" && i >= n - 5) {
      volMult = 1.45 + rng() * 0.9;
    } else if (profile === "S3_BREAKDOWN" && i >= n - 4) {
      volMult = 1.8 + rng() * 1.1;
    }
    bars.push({
      time: TRADING_DAYS[i],
      open,
      high,
      low,
      close,
      volume: meta.isIndex ? 0 : Math.round(baseVol * volMult)
    });
  }
  return bars;
}

// server/nseFetcher.ts
import fs from "node:fs/promises";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var CACHE_ROOT = process.env.VERCEL ? path.join("/tmp", "smart-stock-cache") : path.resolve(process.cwd(), "server", "cache");
var NSE_CACHE_DIR = path.join(CACHE_ROOT, "nse-daily");
var BOOTSTRAP_CANDIDATES = [
  path.resolve(process.cwd(), "server", "data", "nse-bootstrap.json.gz"),
  path.resolve(__dirname, "..", "server", "data", "nse-bootstrap.json.gz"),
  path.resolve(__dirname, "data", "nse-bootstrap.json.gz")
];
var NSE_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "*/*",
  "Accept-Language": "en-US,en;q=0.9",
  Referer: "https://www.nseindia.com/"
};
var INDEX_NAME_TO_SYMBOL = {
  "nifty 50": "NIFTY50",
  "nifty next 50": "NEXT50",
  "nifty 500": "NIFTY500",
  "nifty midcap 100": "MIDCAP100",
  "nifty smallcap 100": "SMALLCAP100",
  "nifty microcap 250": "MICROCAP250"
};
function extractSingleZipCsv(buf) {
  const eocdSig = Buffer.from([80, 75, 5, 6]);
  const eocdOff = buf.lastIndexOf(eocdSig);
  if (eocdOff === -1) {
    throw new Error("Invalid ZIP buffer: EOCD not found");
  }
  const cdOff = buf.readUInt32LE(eocdOff + 16);
  const compMethod = buf.readUInt16LE(cdOff + 10);
  const compSize = buf.readUInt32LE(cdOff + 20);
  const localHdrOff = buf.readUInt32LE(cdOff + 42);
  const fnLen = buf.readUInt16LE(localHdrOff + 26);
  const exLen = buf.readUInt16LE(localHdrOff + 28);
  const dataOffset = localHdrOff + 30 + fnLen + exLen;
  const slice = buf.subarray(dataOffset, dataOffset + compSize);
  const raw = compMethod === 8 ? zlib.inflateRawSync(slice) : slice;
  return raw.toString("utf8");
}
function splitCsvLine(line) {
  const out = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}
function parseNseBhavcopyCsv(csvText, fallbackDate) {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return {};
  const headers = splitCsvLine(lines[0]);
  const colIdx = (name) => headers.indexOf(name);
  const iSym = colIdx("TckrSymb");
  const iSrs = colIdx("SctySrs");
  const iDt = colIdx("TradDt");
  const iOpen = colIdx("OpnPric");
  const iHigh = colIdx("HghPric");
  const iLow = colIdx("LwPric");
  const iClose = colIdx("ClsPric");
  const iVol = colIdx("TtlTradgVol");
  if (iSym === -1 || iOpen === -1 || iClose === -1) return {};
  const map = {};
  const seriesPriority = { EQ: 5, BE: 4, SM: 3, ST: 2, BZ: 1 };
  for (let r = 1; r < lines.length; r++) {
    const cols = splitCsvLine(lines[r]);
    const symbol = (cols[iSym] || "").toUpperCase();
    const series = (cols[iSrs] || "").toUpperCase();
    if (!symbol || !(series in seriesPriority)) continue;
    const existing = map[symbol];
    if (existing && (seriesPriority[existing.series] ?? 0) >= (seriesPriority[series] ?? 0)) {
      continue;
    }
    const open = parseFloat(cols[iOpen]);
    const high = parseFloat(cols[iHigh]);
    const low = parseFloat(cols[iLow]);
    const close = parseFloat(cols[iClose]);
    const volume = Math.round(parseFloat(cols[iVol]) || 0);
    const time = (cols[iDt] || fallbackDate).slice(0, 10);
    if (!Number.isFinite(open) || !Number.isFinite(close) || close <= 0) continue;
    map[symbol] = {
      symbol,
      series,
      bar: {
        time,
        open: Number(open.toFixed(2)),
        high: Number((Number.isFinite(high) ? high : Math.max(open, close)).toFixed(2)),
        low: Number((Number.isFinite(low) ? low : Math.min(open, close)).toFixed(2)),
        close: Number(close.toFixed(2)),
        volume: Math.max(0, volume)
      }
    };
  }
  return map;
}
function parseNseIndexCsv(csvText, dateStr) {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return {};
  const map = {};
  for (let r = 1; r < lines.length; r++) {
    const cols = splitCsvLine(lines[r]);
    const indexName = cols[0];
    const mappedSymbol = INDEX_NAME_TO_SYMBOL[indexName.trim().toLowerCase()];
    if (!mappedSymbol) continue;
    const open = parseFloat(cols[2]);
    const high = parseFloat(cols[3]);
    const low = parseFloat(cols[4]);
    const close = parseFloat(cols[5]);
    const volume = Math.round(parseFloat(cols[8]) || 0);
    const pe = parseFloat(cols[10]);
    if (!Number.isFinite(close) || close <= 0) continue;
    map[mappedSymbol] = {
      indexName,
      pe: Number.isFinite(pe) ? Number(pe.toFixed(1)) : void 0,
      bar: {
        time: dateStr,
        open: Number((Number.isFinite(open) ? open : close).toFixed(2)),
        high: Number((Number.isFinite(high) ? high : close).toFixed(2)),
        low: Number((Number.isFinite(low) ? low : close).toFixed(2)),
        close: Number(close.toFixed(2)),
        volume: Math.max(0, volume)
      }
    };
  }
  return map;
}
async function fetchNseMarketTradeDate() {
  try {
    const res = await fetch("https://www.nseindia.com/api/marketStatus", {
      headers: { ...NSE_HEADERS, Accept: "application/json" },
      signal: AbortSignal.timeout(8e3)
    });
    if (!res.ok) return { tradeDate: null, marketStatus: "Unknown" };
    const json = await res.json();
    const cm = json.marketState?.find((m) => m.market === "Capital Market") ?? json.marketState?.[0];
    const rawDate = cm?.tradeDate || "";
    const match = rawDate.match(/(\d{2})-([A-Za-z]{3})-(\d{4})/);
    if (!match) return { tradeDate: null, marketStatus: cm?.marketStatus || "Unknown" };
    const months = {
      Jan: "01",
      Feb: "02",
      Mar: "03",
      Apr: "04",
      May: "05",
      Jun: "06",
      Jul: "07",
      Aug: "08",
      Sep: "09",
      Oct: "10",
      Nov: "11",
      Dec: "12"
    };
    const iso = `${match[3]}-${months[match[2]] ?? "01"}-${match[1]}`;
    return { tradeDate: iso, marketStatus: cm?.marketStatus || "Closed" };
  } catch {
    return { tradeDate: null, marketStatus: "Offline" };
  }
}
async function readDayBundleCache(dateStr) {
  try {
    const raw = await fs.readFile(path.join(NSE_CACHE_DIR, `${dateStr}.json`), "utf8");
    const parsed = JSON.parse(raw);
    if (parsed && Object.keys(parsed.equities).length > 100 && Object.keys(parsed.indices || {}).length >= 6) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}
async function writeDayBundleCache(bundle) {
  await fs.mkdir(NSE_CACHE_DIR, { recursive: true });
  await fs.writeFile(path.join(NSE_CACHE_DIR, `${bundle.date}.json`), JSON.stringify(bundle), "utf8");
}
async function fetchNseDayBundle(dateStr) {
  const cached = await readDayBundleCache(dateStr);
  if (cached) return cached;
  const [yyyy, mm, dd] = dateStr.split("-");
  const yyyymmdd = `${yyyy}${mm}${dd}`;
  const ddmmyyyy = `${dd}${mm}${yyyy}`;
  const bhavUrl = `https://nsearchives.nseindia.com/content/cm/BhavCopy_NSE_CM_0_0_0_${yyyymmdd}_F_0000.csv.zip`;
  const idxUrl = `https://nsearchives.nseindia.com/content/indices/ind_close_all_${ddmmyyyy}.csv`;
  try {
    const [bhavRes, idxRes] = await Promise.all([
      fetch(bhavUrl, { headers: NSE_HEADERS, signal: AbortSignal.timeout(12e3) }),
      fetch(idxUrl, { headers: NSE_HEADERS, signal: AbortSignal.timeout(1e4) }).catch(() => null)
    ]);
    if (!bhavRes.ok) return null;
    const zipBuf = Buffer.from(await bhavRes.arrayBuffer());
    const csvText = extractSingleZipCsv(zipBuf);
    const equities = parseNseBhavcopyCsv(csvText, dateStr);
    if (Object.keys(equities).length < 100) return null;
    let indices = {};
    if (idxRes && idxRes.ok) {
      const idxText = await idxRes.text();
      indices = parseNseIndexCsv(idxText, dateStr);
    }
    const bundle = { date: dateStr, equities, indices };
    await writeDayBundleCache(bundle);
    return bundle;
  } catch {
    return null;
  }
}
async function loadBootstrapNseBundles() {
  try {
    let gz = null;
    for (const candidate of BOOTSTRAP_CANDIDATES) {
      try {
        gz = await fs.readFile(candidate);
        break;
      } catch {
      }
    }
    if (!gz) return [];
    const json = JSON.parse(zlib.gunzipSync(gz).toString("utf8"));
    const bundles = json.dates.map((date) => ({
      date,
      equities: {},
      indices: {}
    }));
    for (const [sym, rows] of Object.entries(json.equities)) {
      for (let i = 0; i < rows.length; i++) {
        const tuple = rows[i];
        if (!tuple || !bundles[i]) continue;
        bundles[i].equities[sym] = {
          symbol: sym,
          series: "EQ",
          bar: {
            time: bundles[i].date,
            open: tuple[0],
            high: tuple[1],
            low: tuple[2],
            close: tuple[3],
            volume: tuple[4]
          }
        };
      }
    }
    for (const [sym, info] of Object.entries(json.indices)) {
      for (let i = 0; i < info.rows.length; i++) {
        const tuple = info.rows[i];
        if (!tuple || !bundles[i]) continue;
        bundles[i].indices[sym] = {
          indexName: sym,
          pe: i === info.rows.length - 1 ? info.pe : void 0,
          bar: {
            time: bundles[i].date,
            open: tuple[0],
            high: tuple[1],
            low: tuple[2],
            close: tuple[3],
            volume: tuple[4]
          }
        };
      }
    }
    return bundles;
  } catch {
    return [];
  }
}
async function loadAllCachedNseBundles() {
  const byDate = /* @__PURE__ */ new Map();
  const bootstrap = await loadBootstrapNseBundles();
  for (const b of bootstrap) byDate.set(b.date, b);
  try {
    const files = await fs.readdir(NSE_CACHE_DIR);
    const jsonFiles = files.filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
    for (const file of jsonFiles) {
      try {
        const raw = await fs.readFile(path.join(NSE_CACHE_DIR, file), "utf8");
        const parsed = JSON.parse(raw);
        byDate.set(parsed.date, parsed);
      } catch {
      }
    }
  } catch {
  }
  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
}
function getIstDateString(date = /* @__PURE__ */ new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}
function getIstClockParts(date = /* @__PURE__ */ new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "short",
    hour12: false
  }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value || "";
  return {
    dateStr: `${get("year")}-${get("month")}-${get("day")}`,
    hour: Number(get("hour")),
    minute: Number(get("minute")),
    second: Number(get("second")),
    weekday: get("weekday")
  };
}
function listRecentWeekdays(anchorDateStr, calendarDaysBack) {
  const anchor = /* @__PURE__ */ new Date(`${anchorDateStr}T00:00:00Z`);
  const out = [];
  for (let i = 0; i <= calendarDaysBack; i++) {
    const d = new Date(anchor.getTime() - i * 864e5);
    const dow = d.getUTCDay();
    if (dow !== 0 && dow !== 6) {
      out.push(d.toISOString().slice(0, 10));
    }
  }
  return out;
}
async function syncRecentNseDays(calendarDaysBack = 45) {
  const { tradeDate, marketStatus } = await fetchNseMarketTradeDate();
  const anchor = tradeDate ?? getIstDateString();
  const candidates = listRecentWeekdays(anchor, calendarDaysBack);
  const fetchedDates = [];
  const BATCH = 5;
  for (let i = 0; i < candidates.length; i += BATCH) {
    const slice = candidates.slice(i, i + BATCH);
    const results = await Promise.all(slice.map((d) => fetchNseDayBundle(d)));
    for (let j = 0; j < results.length; j++) {
      if (results[j]) fetchedDates.push(slice[j]);
    }
  }
  const allBundles = await loadAllCachedNseBundles();
  const latestNseDate = allBundles.length > 0 ? allBundles[allBundles.length - 1].date : null;
  return {
    fetchedDates: fetchedDates.sort(),
    totalCachedDates: allBundles.length,
    latestNseDate,
    marketStatus
  };
}

// server/scheduler.ts
import fs2 from "node:fs/promises";
import path2 from "node:path";
var STATE_PATH = process.env.VERCEL ? path2.join("/tmp", "smart-stock-cache", "nse-scheduler-state.json") : path2.resolve(process.cwd(), "server", "cache", "nse-scheduler-state.json");
var DEFAULT_STATE = {
  enabled: true,
  scheduleLabel: "Daily 05:00 PM IST (Mon\u2013Fri)",
  nextRunAt: null,
  lastRunAt: null,
  lastSuccessAt: null,
  latestNseDate: null,
  lastStatus: "idle",
  lastSummary: "Waiting for first NSE sync",
  totalSyncedDates: 0
};
function computeNext5PmIstMs(from = /* @__PURE__ */ new Date()) {
  const ist = getIstClockParts(from);
  let candidate = /* @__PURE__ */ new Date(`${ist.dateStr}T17:00:00+05:30`);
  for (let step = 0; step < 8; step++) {
    const parts = getIstClockParts(candidate);
    const isWeekend = parts.weekday === "Sat" || parts.weekday === "Sun";
    if (!isWeekend && candidate.getTime() > from.getTime() + 1e3) {
      return candidate.getTime();
    }
    candidate = new Date(candidate.getTime() + 24 * 60 * 60 * 1e3);
  }
  return candidate.getTime();
}
var NseDailyScheduler = class {
  state = { ...DEFAULT_STATE };
  timer = null;
  onTrigger;
  constructor(onTrigger) {
    this.onTrigger = onTrigger;
  }
  async init(initialLatestNseDate, initialDateCount = 0) {
    await this.loadState();
    if (initialLatestNseDate && (!this.state.latestNseDate || initialLatestNseDate > this.state.latestNseDate)) {
      this.state.latestNseDate = initialLatestNseDate;
      this.state.totalSyncedDates = Math.max(this.state.totalSyncedDates, initialDateCount);
      if (this.state.lastStatus === "idle") {
        this.state.lastStatus = "success";
        this.state.lastSummary = `NSE EOD loaded up to ${initialLatestNseDate} (${initialDateCount} sessions)`;
      }
    }
    if (process.env.VERCEL) {
      this.state.scheduleLabel = "Vercel Cron 05:00 PM IST (11:30 UTC)";
      this.state.nextRunAt = this.state.enabled ? new Date(computeNext5PmIstMs()).toISOString() : null;
      return;
    }
    this.scheduleNext();
    const ist = getIstClockParts();
    const isWeekday = ist.weekday !== "Sat" && ist.weekday !== "Sun";
    const past5Pm = ist.hour > 17 || ist.hour === 17 && ist.minute >= 0;
    const needsTodayCatchUp = isWeekday && past5Pm && this.state.latestNseDate !== ist.dateStr;
    const neverSynced = !this.state.latestNseDate;
    if (this.state.enabled && (needsTodayCatchUp || neverSynced)) {
      void this.runNow("Auto catch-up after 5:00 PM IST");
    }
  }
  getState() {
    return { ...this.state };
  }
  async setEnabled(enabled) {
    this.state.enabled = enabled;
    if (enabled) {
      this.scheduleNext();
    } else {
      if (this.timer) clearTimeout(this.timer);
      this.timer = null;
      this.state.nextRunAt = null;
    }
    await this.saveState();
    return this.getState();
  }
  scheduleNext() {
    if (this.timer) clearTimeout(this.timer);
    if (!this.state.enabled) {
      this.state.nextRunAt = null;
      return;
    }
    const nextMs = computeNext5PmIstMs();
    this.state.nextRunAt = new Date(nextMs).toISOString();
    const delay = Math.max(5e3, nextMs - Date.now());
    this.timer = setTimeout(async () => {
      await this.runNow("Scheduled 5:00 PM IST EOD sync");
      this.scheduleNext();
    }, delay);
  }
  async runNow(reason = "Manual NSE sync") {
    if (this.state.lastStatus === "running") {
      return this.getState();
    }
    this.state.lastStatus = "running";
    this.state.lastRunAt = (/* @__PURE__ */ new Date()).toISOString();
    this.state.lastSummary = `${reason}: fetching NSE Bhavcopy & Indices...`;
    await this.saveState();
    try {
      const res = await this.onTrigger();
      this.state.lastStatus = "success";
      this.state.lastSuccessAt = (/* @__PURE__ */ new Date()).toISOString();
      this.state.latestNseDate = res.latestNseDate ?? this.state.latestNseDate;
      this.state.totalSyncedDates = res.totalCachedDates;
      this.state.lastSummary = res.summary;
    } catch (err) {
      this.state.lastStatus = "error";
      this.state.lastSummary = `NSE sync error: ${err.message}`;
    }
    await this.saveState();
    return this.getState();
  }
  async loadState() {
    try {
      const raw = await fs2.readFile(STATE_PATH, "utf8");
      const parsed = JSON.parse(raw);
      this.state = {
        ...DEFAULT_STATE,
        ...parsed,
        lastStatus: parsed.lastStatus === "running" ? "idle" : parsed.lastStatus ?? "idle"
      };
    } catch {
      this.state = { ...DEFAULT_STATE };
    }
  }
  async saveState() {
    try {
      await fs2.mkdir(path2.dirname(STATE_PATH), { recursive: true });
      await fs2.writeFile(STATE_PATH, JSON.stringify(this.state, null, 2), "utf8");
    } catch {
    }
  }
};

// server/yahooFetcher.ts
import fs3 from "node:fs/promises";
import path3 from "node:path";
var CACHE_DIR = process.env.VERCEL ? path3.join("/tmp", "smart-stock-cache") : path3.resolve(process.cwd(), "server", "cache");
var CACHE_TTL_MS = 6 * 60 * 60 * 1e3;
async function ensureCacheDir() {
  await fs3.mkdir(CACHE_DIR, { recursive: true });
}
function cachePath(yahooSymbol) {
  const safe = yahooSymbol.replace(/[^a-zA-Z0-9._-]/g, "_");
  return path3.join(CACHE_DIR, `${safe}.json`);
}
async function readCachedSeries(yahooSymbol) {
  try {
    const raw = await fs3.readFile(cachePath(yahooSymbol), "utf8");
    const parsed = JSON.parse(raw);
    if (Date.now() - parsed.fetchedAt < CACHE_TTL_MS && parsed.bars.length > 60) {
      return parsed.bars;
    }
    return null;
  } catch {
    return null;
  }
}
async function fetchYahooDailyBars(yahooSymbol) {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      yahooSymbol
    )}?interval=1d&range=5y`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        Accept: "application/json"
      },
      signal: AbortSignal.timeout(8e3)
    });
    if (!res.ok) return null;
    const json = await res.json();
    const result = json.chart?.result?.[0];
    const timestamps = result?.timestamp;
    const quote = result?.indicators?.quote?.[0];
    if (!timestamps || !quote) return null;
    const bars = [];
    for (let i = 0; i < timestamps.length; i++) {
      const o = quote.open?.[i];
      const h = quote.high?.[i];
      const l = quote.low?.[i];
      const c = quote.close?.[i];
      const v = quote.volume?.[i] ?? 0;
      if (o == null || h == null || l == null || c == null || !Number.isFinite(o) || !Number.isFinite(h) || !Number.isFinite(l) || !Number.isFinite(c)) {
        continue;
      }
      const dateStr = new Date(timestamps[i] * 1e3).toISOString().slice(0, 10);
      bars.push({
        time: dateStr,
        open: Number(o.toFixed(2)),
        high: Number(h.toFixed(2)),
        low: Number(l.toFixed(2)),
        close: Number(c.toFixed(2)),
        volume: Math.max(0, Math.round(v))
      });
    }
    if (bars.length < 60) return null;
    await ensureCacheDir();
    await fs3.writeFile(
      cachePath(yahooSymbol),
      JSON.stringify({ fetchedAt: Date.now(), symbol: yahooSymbol, bars }),
      "utf8"
    );
    return bars;
  } catch {
    return null;
  }
}

// server/index.ts
import { pipeAgentUIStreamToResponse } from "ai";

// server/aiAgent.ts
import { isStepCount, tool, ToolLoopAgent } from "ai";
import { z } from "zod";
function createStockAnalystAgent(getScreenerData) {
  const model = process.env.AI_GATEWAY_MODEL || "google/gemini-2.5-flash";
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
        description: "Get overall NSE Market Outlook (Nifty 50, Next 50, Midcap 100, Smallcap 100), Day/Week/Month signal breadth, and top/bottom sectors.",
        inputSchema: z.object({
          topSectors: z.number().int().min(3).max(21).optional()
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
              M: i.mtf.M.shortSignal
            })),
            topSectors: data.sectors.slice(0, topSectors),
            weakSectors: data.sectors.slice(-5).reverse()
          };
        }
      }),
      screenStocksByRule: tool({
        description: "Screen NSE stocks using Smart Stock Analyser rules across Day (D), Week (W), or Month (M) timeframes.",
        inputSchema: z.object({
          screen: z.enum([
            "trending",
            "price_shockers",
            "volume_shockers",
            "relative_performance",
            "squeeze_breakouts",
            "b3_max"
          ]),
          timeframe: z.enum(["D", "W", "M"]).default("D"),
          limit: z.number().int().min(1).max(25).default(12)
        }),
        execute: async ({ screen, timeframe, limit }) => {
          const data = getScreenerData();
          const tf = timeframe;
          let matched = data.stocks.filter((s) => {
            const snap = s.mtf[tf];
            const l = snap.latest;
            if (screen === "trending") {
              return l.ema21 > l.emaSlow && l.close > l.ema21 && l.volRatio > 4 && l.sellTier === 0 && snap.chgPct > 0;
            }
            if (screen === "price_shockers") {
              if (tf === "D") return snap.chgPct > 4;
              if (tf === "W") return snap.chgPct > 12.5;
              return snap.chgPct > 25;
            }
            if (screen === "volume_shockers") {
              return l.volRatio > 2;
            }
            if (screen === "relative_performance") {
              return 100 + l.rsScore > 100;
            }
            if (screen === "squeeze_breakouts") {
              return l.sqzOn || l.dcBreakUp || l.psarFlip;
            }
            return l.buyTier === 3;
          });
          matched = [...matched].sort((a, b) => {
            const sa = a.mtf[tf];
            const sb = b.mtf[tf];
            if (screen === "volume_shockers") return sb.latest.volRatio - sa.latest.volRatio;
            if (screen === "relative_performance") return sb.latest.rsScore - sa.latest.rsScore;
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
                donBreakUp: snap.latest.dcBreakUp
              };
            })
          };
        }
      }),
      findTrendReversals: tool({
        description: "Find NSE stocks that converted from bearish S1/S2/S3 into bullish B1/B2/B3 signals on Day, Week, or Month.",
        inputSchema: z.object({
          timeframe: z.enum(["D", "W", "M"]).default("D"),
          fromSellTier: z.enum(["ALL", "S1", "S2", "S3"]).default("ALL"),
          maxBarsAgo: z.number().int().min(0).max(10).default(5),
          limit: z.number().int().min(1).max(25).default(12)
        }),
        execute: async ({ timeframe, fromSellTier, maxBarsAgo, limit }) => {
          const data = getScreenerData();
          const tf = timeframe;
          const targetS = fromSellTier === "S1" ? 1 : fromSellTier === "S2" ? 2 : fromSellTier === "S3" ? 3 : 0;
          const hits = data.stocks.filter((s) => {
            const rev = s.mtf[tf].reversal;
            if (!rev || rev.barsAgo > maxBarsAgo) return false;
            if (targetS !== 0 && rev.fromSellTier !== targetS) return false;
            return true;
          }).sort((a, b) => {
            const ra = a.mtf[tf].reversal;
            const rb = b.mtf[tf].reversal;
            if (ra.barsAgo !== rb.barsAgo) return ra.barsAgo - rb.barsAgo;
            return b.mtf[tf].chgPct - a.mtf[tf].chgPct;
          });
          return {
            asOfDate: data.asOfDate,
            timeframe: tf,
            totalMatched: hits.length,
            reversals: hits.slice(0, limit).map((s) => {
              const snap = s.mtf[tf];
              const rev = snap.reversal;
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
                adx: Number(snap.latest.adxVal.toFixed(1))
              };
            })
          };
        }
      }),
      analyzeStockMTF: tool({
        description: "Analyze a specific NSE stock symbol across Day, Week, and Month timeframes including all Pine Script indicators, 52W High/Low, and trend reversal info.",
        inputSchema: z.object({
          symbol: z.string().min(1).max(20)
        }),
        execute: async ({ symbol }) => {
          const data = getScreenerData();
          const clean = symbol.trim().toUpperCase().replace(/\.NS$|\.BO$/i, "");
          const stock = data.stocks.find((s) => s.symbol === clean) ?? data.indices.find((i) => i.symbol === clean);
          if (!stock) {
            return { found: false, symbol: clean, message: `Symbol ${clean} not found in NSE universe.` };
          }
          const fmtTf = (tf) => {
            const s = stock.mtf[tf];
            const l = s.latest;
            return {
              signal: s.tierLabel,
              chgPct: Number(s.chgPct.toFixed(2)),
              ema21: Number(l.ema21.toFixed(2)),
              ema50: Number(l.emaSlow.toFixed(2)),
              adx: Number(l.adxVal.toFixed(1)),
              rsi: Number(l.rsiVal.toFixed(1)),
              psarDir: l.psarDir === 1 ? "BULL" : "BEAR",
              psarVal: Number(l.psarVal.toFixed(2)),
              sqzOn: l.sqzOn,
              donBreakUp: l.dcBreakUp,
              donUpper: Number(l.dcUpper.toFixed(2)),
              donMid: Number(l.dcMid.toFixed(2)),
              donLower: Number(l.dcLower.toFixed(2)),
              volRatio: Number(l.volRatio.toFixed(2)),
              rsPct: Number((100 + l.rsScore).toFixed(2)),
              reversal: s.reversal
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
            day: fmtTf("D"),
            week: fmtTf("W"),
            month: fmtTf("M")
          };
        }
      })
    }
  });
}

// server/index.ts
var app = express();
app.use(cors());
app.use(express.json({ limit: "5mb" }));
var stockSeriesStore = /* @__PURE__ */ new Map();
var indexSeriesStore = /* @__PURE__ */ new Map();
var customStocks = [];
var cachedBundles = [];
var storeVersion = 0;
var screenerEvalCache = /* @__PURE__ */ new Map();
function mergeBarsWithNse(existing, nseBars, wasSeeded) {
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
        close: Number((b.close * ratio).toFixed(2))
      }));
    }
  }
  const combinedMap = /* @__PURE__ */ new Map();
  for (const b of prefix) combinedMap.set(b.time, b);
  for (const b of existing) {
    if (b.time >= firstNseDate && !nseMap.has(b.time)) combinedMap.set(b.time, b);
  }
  for (const b of sortedNse) combinedMap.set(b.time, b);
  return Array.from(combinedMap.values()).sort((a, b) => a.time.localeCompare(b.time));
}
function applyNseBundlesToStores(bundles) {
  cachedBundles = bundles;
  if (bundles.length === 0) return { stocksUpdated: 0, indicesUpdated: 0 };
  let stocksUpdated = 0;
  let indicesUpdated = 0;
  for (const [sym, entry] of stockSeriesStore.entries()) {
    const nseBars = [];
    for (const bundle of bundles) {
      const row = bundle.equities[sym];
      if (row) nseBars.push(row.bar);
    }
    if (nseBars.length > 0) {
      const merged = mergeBarsWithNse(entry.bars, nseBars, entry.source === "seeded");
      stockSeriesStore.set(sym, { meta: entry.meta, bars: merged, source: "live" });
      stocksUpdated++;
    }
  }
  const latestBundle = bundles[bundles.length - 1];
  if (latestBundle) {
    for (const [sym, latestRow] of Object.entries(latestBundle.equities)) {
      if (latestRow.series !== "EQ" || stockSeriesStore.has(sym)) continue;
      const nseBars = [];
      for (const bundle of bundles) {
        const row = bundle.equities[sym];
        if (row) nseBars.push(row.bar);
      }
      if (nseBars.length >= 55) {
        nseBars.sort((a, b) => a.time.localeCompare(b.time));
        const avgTurnover = latestRow.bar.close * latestRow.bar.volume / 1e7;
        const mc = avgTurnover >= 120 ? "Large Cap" : avgTurnover >= 25 ? "Mid Cap" : "Small Cap";
        stockSeriesStore.set(sym, {
          meta: {
            symbol: sym,
            yahooSymbol: `${sym}.NS`,
            name: sym,
            sector: "NSE Listed",
            subSector: "EQ Series",
            mc
          },
          bars: nseBars,
          source: "live"
        });
        stocksUpdated++;
      }
    }
  }
  for (const [sym, entry] of indexSeriesStore.entries()) {
    const nseBars = [];
    let latestPe = entry.meta.pe;
    for (const bundle of bundles) {
      const row = bundle.indices[sym];
      if (row) {
        nseBars.push(row.bar);
        if (row.pe !== void 0) latestPe = row.pe;
      }
    }
    if (nseBars.length > 0) {
      const merged = mergeBarsWithNse(entry.bars, nseBars, entry.source === "seeded");
      indexSeriesStore.set(sym, {
        meta: { ...entry.meta, pe: latestPe },
        bars: merged,
        source: "live"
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
      source: cached ? "live" : "seeded"
    });
  }
  for (const st of STOCK_UNIVERSE) {
    const cached = await readCachedSeries(st.yahooSymbol);
    stockSeriesStore.set(st.symbol, {
      meta: st,
      bars: cached ?? generateSeededBars(st),
      source: cached ? "live" : "seeded"
    });
  }
  const nseBundles = await loadAllCachedNseBundles();
  applyNseBundlesToStores(nseBundles);
}
var scheduler = new NseDailyScheduler(async () => {
  const daysBack = process.env.VERCEL ? 7 : 120;
  const syncRes = await syncRecentNseDays(daysBack);
  const allBundles = await loadAllCachedNseBundles();
  const { stocksUpdated, indicesUpdated } = applyNseBundlesToStores(allBundles);
  const summary = syncRes.latestNseDate ? `NSE EOD synced up to ${syncRes.latestNseDate} (${stocksUpdated}/${stockSeriesStore.size} stocks, ${indicesUpdated}/${indexSeriesStore.size} indices)` : "NSE website sync attempted \u2014 using cached/seeded bars";
  return {
    latestNseDate: syncRes.latestNseDate,
    totalCachedDates: syncRes.totalCachedDates,
    summary
  };
});
function getBenchBars() {
  return indexSeriesStore.get(BENCHMARK_INDEX.symbol)?.bars ?? generateSeededBars(BENCHMARK_INDEX);
}
function r2(n) {
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}
function slimLatest(l) {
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
    isOutperforming: l.isOutperforming
  };
}
function stripBarArrays(stock) {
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
      M: { ...stock.mtf.M, prevClose: r2(stock.mtf.M.prevClose), chgPct: r2(stock.mtf.M.chgPct), latest: slimLatest(stock.mtf.M.latest), bars: [] }
    }
  };
}
function buildMarketBreadth(stocks) {
  const countTF = (tf) => {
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
      bullPct: stocks.length > 0 ? Math.round(buy / stocks.length * 100) : 0
    };
  };
  return {
    D: countTF("D"),
    W: countTF("W"),
    M: countTF("M"),
    totalStocks: stocks.length
  };
}
function buildSectorSummaries(stocks) {
  const bySector = /* @__PURE__ */ new Map();
  for (const s of stocks) {
    if (s.sector === "NSE Listed") continue;
    const arr = bySector.get(s.sector) ?? [];
    arr.push(s);
    bySector.set(s.sector, arr);
  }
  return Array.from(bySector.entries()).map(([sector, list]) => {
    const avg = (fn) => list.reduce((acc, item) => acc + fn(item), 0) / list.length;
    const dBull = list.filter((s) => s.mtf.D.latest.buyTier > 0).length;
    const wBull = list.filter((s) => s.mtf.W.latest.buyTier > 0).length;
    const mBull = list.filter((s) => s.mtf.M.latest.buyTier > 0).length;
    const percentile = Math.round(avg((s) => s.percentile));
    return {
      sector,
      count: list.length,
      cmp: Number(avg((s) => s.cmp).toFixed(2)),
      percentile,
      trend: percentile >= 60 ? "UP" : percentile <= 40 ? "DOWN" : "SIDEWAYS",
      dBullPct: Math.round(dBull / list.length * 100),
      wBullPct: Math.round(wBull / list.length * 100),
      mBullPct: Math.round(mBull / list.length * 100),
      chg1D: Number(avg((s) => s.chg1D).toFixed(2)),
      chg1W: Number(avg((s) => s.chg1W).toFixed(2)),
      chg1M: Number(avg((s) => s.chg1M).toFixed(2)),
      chg3M: Number(avg((s) => s.chg3M).toFixed(2)),
      chg6M: Number(avg((s) => s.chg6M).toFixed(2)),
      chg1Y: Number(avg((s) => s.chg1Y).toFixed(2))
    };
  }).sort((a, b) => b.percentile - a.percentile);
}
function buildSubSectorHeatmap(stocks) {
  const bySub = /* @__PURE__ */ new Map();
  for (const s of stocks) {
    const key = `${s.sector}::${s.subSector}`;
    const arr = bySub.get(key) ?? [];
    arr.push(s);
    bySub.set(key, arr);
  }
  return NSE_SUBSECTORS.map((entry) => {
    const key = `${entry.sector}::${entry.subSector}`;
    const list = bySub.get(key) ?? [];
    const pctBull = (tf, offset = 0) => {
      if (list.length === 0) return 0;
      let bull = 0;
      for (const s of list) {
        const bars = s.mtf[tf].bars;
        const bar = bars[Math.max(0, bars.length - 1 - offset)];
        if (bar && bar.buyTier > 0) bull++;
      }
      return Math.round(bull / list.length * 100);
    };
    const dPct = pctBull("D", 0);
    const wPct = pctBull("W", 0);
    const mPct = pctBull("M", 0);
    const prevWPct = pctBull("W", 1);
    const trackedBull = list.filter(
      (s) => s.mtf.D.latest.buyTier > 0 || s.mtf.W.latest.buyTier > 0
    ).length;
    const trendRatio = list.length > 0 ? trackedBull / list.length : 0;
    const trendCount = Math.round(trendRatio * entry.nseCount);
    const rsOutperformPct = list.length > 0 ? Math.round(
      list.filter((s) => s.mtf.D.latest.isOutperforming).length / list.length * 100
    ) : 0;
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
      strengthBucket: wPct >= 50 || dPct >= 50 ? "Strong" : wPct >= 21 || dPct >= 21 ? "Moderate" : "Weak"
    };
  }).sort((a, b) => a.sector.localeCompare(b.sector) || a.subSector.localeCompare(b.subSector));
}
function computeScreenerResponse(params, asOfDate) {
  const benchBars = getBenchBars();
  const availableDates = benchBars.slice(Math.max(0, benchBars.length - 260)).map((b) => b.time).reverse();
  let effectiveDate = availableDates[0] || "2026-12-08";
  if (asOfDate) {
    const matched = availableDates.find((d) => d <= asOfDate);
    effectiveDate = matched || availableDates[availableDates.length - 1] || effectiveDate;
  }
  const indices = Array.from(indexSeriesStore.values()).map(
    (entry) => stripBarArrays(
      analyzeStockMTF(entry.meta, entry.bars, benchBars, params, entry.source, effectiveDate)
    )
  );
  const fullStocks = Array.from(stockSeriesStore.values()).map(
    (entry) => analyzeStockMTF(entry.meta, entry.bars, benchBars, params, entry.source, effectiveDate)
  );
  const sectors = buildSectorSummaries(fullStocks);
  const subSectors = buildSubSectorHeatmap(fullStocks);
  const breadth = buildMarketBreadth(fullStocks);
  const isScreenerActive = (s) => {
    if (s.sector !== "NSE Listed") return true;
    const d = s.mtf.D;
    const w = s.mtf.W;
    const m = s.mtf.M;
    return d.latest.ema21 > d.latest.emaSlow && d.latest.close > d.latest.ema21 && d.latest.volRatio > 4 && d.chgPct > 0 || d.latest.volRatio > 2 || w.latest.volRatio > 2 || d.chgPct > 4 || w.chgPct > 12.5 || m.chgPct > 25 || 100 + d.latest.rsScore > 100 || 100 + w.latest.rsScore > 100 || d.reversal !== null || w.reversal !== null || d.latest.buyTier >= 2 || d.latest.dcBreakUp || d.latest.sqzOn;
  };
  const compactStocks = fullStocks.filter(isScreenerActive).map(stripBarArrays);
  return {
    asOfDate: effectiveDate,
    availableDates,
    totalNseListed: NSE_SUBSECTORS.reduce((acc, s) => acc + s.nseCount, 0),
    liveCount: fullStocks.filter((s) => s.dataSource === "live").length,
    totalStocks: fullStocks.length,
    breadth,
    indices,
    sectors,
    subSectors,
    stocks: compactStocks
  };
}
function evaluateScreener(params, asOfDate) {
  const key = `${storeVersion}::${asOfDate || "latest"}::${JSON.stringify(params)}`;
  const cached = screenerEvalCache.get(key);
  if (cached) return cached;
  const computed = computeScreenerResponse(params, asOfDate);
  if (screenerEvalCache.size > 12) screenerEvalCache.clear();
  screenerEvalCache.set(key, computed);
  return computed;
}
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, stocks: stockSeriesStore.size, indices: indexSeriesStore.size });
});
app.get("/api/screener", (req, res) => {
  const asOfDate = typeof req.query.asOfDate === "string" ? req.query.asOfDate : void 0;
  res.json(evaluateScreener(DEFAULT_STRATEGY_PARAMS, asOfDate));
});
app.post("/api/screener/analyze", (req, res) => {
  const body = req.body;
  const merged = { ...DEFAULT_STRATEGY_PARAMS, ...body.params ?? {} };
  res.json(evaluateScreener(merged, body.asOfDate));
});
app.get("/api/stock/:symbol", (req, res) => {
  const sym = req.params.symbol.toUpperCase();
  const asOfDate = typeof req.query.asOfDate === "string" ? req.query.asOfDate : void 0;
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
app.post("/api/stock/:symbol", (req, res) => {
  const sym = req.params.symbol.toUpperCase();
  const body = req.body;
  const entry = stockSeriesStore.get(sym) ?? indexSeriesStore.get(sym);
  if (!entry) {
    res.status(404).json({ error: `Symbol ${sym} not found` });
    return;
  }
  const merged = { ...DEFAULT_STRATEGY_PARAMS, ...body.params ?? {} };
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
app.post("/api/stock/custom", async (req, res) => {
  const body = req.body;
  const raw = (body.symbol || "").trim().toUpperCase();
  if (!raw) {
    res.status(400).json({ error: "Symbol is required" });
    return;
  }
  const cleanSymbol = raw.replace(/\.NS$|\.BO$/i, "");
  const yahooSymbol = raw.includes(".") || raw.startsWith("^") ? raw : `${cleanSymbol}.NS`;
  const meta = {
    symbol: cleanSymbol,
    yahooSymbol,
    name: `${cleanSymbol} (Custom)`,
    sector: body.sector || "Custom Watchlist",
    subSector: body.subSector || "User Added",
    mc: body.mc || "Mid Cap"
  };
  const nseBars = [];
  for (const bundle of cachedBundles) {
    const row = bundle.equities[cleanSymbol];
    if (row) nseBars.push(row.bar);
  }
  const liveBars = nseBars.length > 0 ? null : await fetchYahooDailyBars(yahooSymbol);
  const baseBars = liveBars ?? generateSeededBars(meta);
  const bars = nseBars.length > 0 ? mergeBarsWithNse(baseBars, nseBars, !liveBars) : baseBars;
  const source = nseBars.length > 0 || liveBars ? "live" : "seeded";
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
app.get("/api/scheduler/status", (_req, res) => {
  res.json(scheduler.getState());
});
app.post("/api/scheduler/toggle", async (req, res) => {
  const body = req.body;
  const next = await scheduler.setEnabled(Boolean(body.enabled));
  res.json(next);
});
app.get("/api/cron/nse-sync", async (_req, res) => {
  const state = await scheduler.runNow("Scheduled 5:00 PM IST Cron sync");
  res.json({ ok: state.lastStatus !== "error", scheduler: state });
});
app.post("/api/refresh-nse", async (_req, res) => {
  const state = await scheduler.runNow("Manual NSE sync");
  res.json({
    ok: state.lastStatus !== "error",
    scheduler: state,
    snapshot: evaluateScreener(DEFAULT_STRATEGY_PARAMS)
  });
});
app.post("/api/refresh-live", async (_req, res) => {
  const state = await scheduler.runNow("Manual NSE sync");
  res.json({
    ok: state.lastStatus !== "error",
    updated: stockSeriesStore.size,
    failed: 0,
    scheduler: state,
    snapshot: evaluateScreener(DEFAULT_STRATEGY_PARAMS)
  });
});
app.get("/api/agent/status", (req, res) => {
  const hasGatewayKey = Boolean(process.env.AI_GATEWAY_API_KEY);
  const headerOidc = req.headers["x-vercel-oidc-token"];
  const hasOidc = Boolean(
    process.env.VERCEL_OIDC_TOKEN || typeof headerOidc === "string" && headerOidc.length > 0
  );
  res.json({
    configured: hasGatewayKey || hasOidc,
    authMode: hasGatewayKey ? "AI_GATEWAY_API_KEY" : hasOidc ? "VERCEL_OIDC" : "unconfigured",
    model: process.env.AI_GATEWAY_MODEL || "google/gemini-2.5-flash"
  });
});
app.post("/api/agent/chat", async (req, res) => {
  const { messages, asOfDate } = req.body;
  if (!Array.isArray(messages)) {
    res.status(400).json({ error: "messages array is required" });
    return;
  }
  const headerOidc = req.headers["x-vercel-oidc-token"];
  if (typeof headerOidc === "string" && headerOidc.length > 0) {
    process.env.VERCEL_OIDC_TOKEN = headerOidc;
  }
  if (!process.env.AI_GATEWAY_API_KEY && !process.env.VERCEL_OIDC_TOKEN) {
    res.status(400).json({
      error: "AI Gateway authentication is missing. In Vercel Dashboard \u2192 Project Settings \u2192 Security, enable Vercel OIDC (or add AI_GATEWAY_API_KEY in Environment Variables) and redeploy."
    });
    return;
  }
  try {
    const agent = createStockAnalystAgent(
      () => evaluateScreener(DEFAULT_STRATEGY_PARAMS, asOfDate)
    );
    await pipeAgentUIStreamToResponse({
      response: res,
      agent,
      uiMessages: messages,
      onError: (err) => {
        console.error("[AI Agent Error]", err);
        if (err instanceof Error) {
          const status = err.statusCode;
          return status ? `${err.message} (HTTP ${status})` : err.message;
        }
        return typeof err === "string" ? err : "AI Agent stream failed";
      }
    });
  } catch (err) {
    if (!res.headersSent) {
      res.status(500).json({ error: err.message || "AI Agent failed" });
    }
  }
});
var distDir = path4.resolve(process.cwd(), "dist");
if (!process.env.VERCEL && fs4.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/")) return next();
    res.sendFile(path4.join(distDir, "index.html"));
  });
}
var readyPromise = null;
function ensureAppReady() {
  if (!readyPromise) {
    readyPromise = (async () => {
      await initStore();
      const latestNse = cachedBundles.length > 0 ? cachedBundles[cachedBundles.length - 1].date : null;
      await scheduler.init(latestNse, cachedBundles.length);
    })();
  }
  return readyPromise;
}
var PORT = Number(process.env.PORT) || 3001;
if (!process.env.VERCEL) {
  ensureAppReady().then(() => {
    app.listen(PORT, () => {
      console.log(`Smart Stock Analyser API running on http://localhost:${PORT}`);
      console.log(`NSE Scheduler: ${scheduler.getState().scheduleLabel}`);
    });
  });
}
var index_default = app;

// server/vercelHandler.ts
async function handler(req, res) {
  try {
    await ensureAppReady();
    return index_default(req, res);
  } catch (err) {
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        error: "Server initialization failed",
        detail: err instanceof Error ? err.message : String(err)
      })
    );
  }
}
export {
  handler as default
};
