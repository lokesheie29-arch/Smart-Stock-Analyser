import assert from 'node:assert/strict';
import {
  analyzeStockMTF,
  calcDMI,
  calcEMA,
  calcParabolicSAR,
  calcRSI,
  resampleBars,
} from '../shared/pineEngine';
import { BENCHMARK_INDEX, STOCK_UNIVERSE } from '../shared/universe';
import { generateSeededBars } from './seedGenerator';

const bench = generateSeededBars(BENCHMARK_INDEX);
const sample = STOCK_UNIVERSE[0];
const daily = generateSeededBars(sample);

// 1. Resampling test
const weekly = resampleBars(daily, 'W');
const monthly = resampleBars(daily, 'M');
assert.ok(daily.length > 700, 'Should have 700+ daily bars');
assert.ok(weekly.length > 140, 'Should have 140+ weekly bars');
assert.ok(monthly.length > 32, 'Should have 32+ monthly bars');

// 2. Indicator primitives sanity checks
const closes = daily.map((b) => b.close);
const highs = daily.map((b) => b.high);
const lows = daily.map((b) => b.low);
const ema20 = calcEMA(closes, 20);
const rsi14 = calcRSI(closes, 14);
const dmi = calcDMI(highs, lows, closes, 14, 14);
const psar = calcParabolicSAR(highs, lows, closes);

assert.ok(Number.isFinite(ema20[ema20.length - 1]), 'EMA20 should be finite');
const lastRsi = rsi14[rsi14.length - 1];
assert.ok(lastRsi >= 0 && lastRsi <= 100, 'RSI must be in [0, 100]');
assert.ok(dmi.adx[dmi.adx.length - 1] >= 0, 'ADX must be >= 0');
assert.ok(Number.isFinite(psar[psar.length - 1]), 'PSAR should be finite');

// 3. Full MTF signal evaluation across all universe stocks
let buyCount = 0;
let sellCount = 0;
let squeezeCount = 0;
for (const meta of STOCK_UNIVERSE) {
  const bars = generateSeededBars(meta);
  const res = analyzeStockMTF(meta, bars, bench);
  assert.ok(res.mtf.D.latest && res.mtf.W.latest && res.mtf.M.latest, `${meta.symbol} has D/W/M`);
  assert.ok(res.high52W >= res.low52W, `${meta.symbol} 52W High >= 52W Low`);
  if (res.mtf.D.latest.buyTier > 0) buyCount++;
  if (res.mtf.D.latest.sellTier > 0) sellCount++;
  if (res.mtf.D.latest.sqzOn) squeezeCount++;
}

console.log(
  `Engine verification passed! Universe=${STOCK_UNIVERSE.length}, D-Buys=${buyCount}, D-Sells=${sellCount}, D-SqueezeON=${squeezeCount}`
);
