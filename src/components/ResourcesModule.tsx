import React, { useState } from 'react';
import { BookOpen, Calculator } from 'lucide-react';
import { formatINR } from '../utils/formatters';

export const CalculatorsModule: React.FC = () => {
  const [capital, setCapital] = useState('500000');
  const [riskPct, setRiskPct] = useState('1.5');
  const [entryPrice, setEntryPrice] = useState('1000');
  const [stopLoss, setStopLoss] = useState('940');
  const [targetPrice, setTargetPrice] = useState('1180');

  const cap = parseFloat(capital) || 0;
  const rPct = parseFloat(riskPct) || 0;
  const entry = parseFloat(entryPrice) || 0;
  const sl = parseFloat(stopLoss) || 0;
  const tgt = parseFloat(targetPrice) || 0;

  const maxRiskRs = (cap * rPct) / 100;
  const riskPerShare = Math.max(0.01, Math.abs(entry - sl));
  const qty = entry > 0 && sl > 0 && entry !== sl ? Math.floor(maxRiskRs / riskPerShare) : 0;
  const positionValue = qty * entry;
  const rrRatio = entry > sl ? (tgt - entry) / riskPerShare : 0;
  const expectedProfit = qty * Math.max(0, tgt - entry);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
        <Calculator className="h-5 w-5 text-[#084b83]" />
        Position Sizing &amp; Risk-Reward Calculator
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <h2 className="text-sm font-bold text-[#084b83]">Trade Inputs</h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">
                Trading Capital (₹)
              </label>
              <input
                type="number"
                value={capital}
                onChange={(e) => setCapital(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-num"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">
                Risk Per Trade (%)
              </label>
              <input
                type="number"
                step="0.25"
                value={riskPct}
                onChange={(e) => setRiskPct(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-num"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">
                Entry Price (₹)
              </label>
              <input
                type="number"
                value={entryPrice}
                onChange={(e) => setEntryPrice(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-num"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">
                PSAR / Donchian SL (₹)
              </label>
              <input
                type="number"
                value={stopLoss}
                onChange={(e) => setStopLoss(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-num"
              />
            </div>
            <div className="col-span-2">
              <label className="block font-semibold text-slate-600 mb-1">
                Target Price (₹)
              </label>
              <input
                type="number"
                value={targetPrice}
                onChange={(e) => setTargetPrice(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-num"
              />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <h2 className="text-sm font-bold text-[#084b83]">Calculated Output</h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
              <div className="text-slate-500">Recommended Quantity</div>
              <div className="text-xl font-extrabold font-mono-num text-[#084b83] mt-1">
                {qty} Shares
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
              <div className="text-slate-500">Position Value</div>
              <div className="text-xl font-extrabold font-mono-num text-slate-900 mt-1">
                {formatINR(positionValue)}
              </div>
            </div>
            <div className="rounded-lg bg-red-50 border border-red-200 p-3">
              <div className="text-red-700">Max Risk Amount</div>
              <div className="text-lg font-extrabold font-mono-num text-red-700 mt-1">
                {formatINR(maxRiskRs)}
              </div>
            </div>
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3">
              <div className="text-emerald-700">Reward : Risk / Profit</div>
              <div className="text-lg font-extrabold font-mono-num text-emerald-700 mt-1">
                {rrRatio.toFixed(2)}R ({formatINR(expectedProfit)})
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const HelpGuideModule: React.FC = () => (
  <div className="space-y-4">
    <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
      <BookOpen className="h-5 w-5 text-[#084b83]" />
      Smart Stock Analyser — Signal &amp; Module Guide
    </h1>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs leading-relaxed">
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-2">
        <h2 className="text-sm font-bold text-emerald-700">Buy Tiers (B1 · B2 · B3)</h2>
        <p>
          <strong>B1 (Early Buy):</strong> Bullish Trend (EMA20 &gt; EMA50 or Close &gt; PSAR, and +DI &gt; -DI or Close &gt; Donchian Mid) + RSI &gt; 50 + Close &gt; Donchian Mid + Positive Squeeze or PSAR Bull.
        </p>
        <p>
          <strong>B2 (Strong Buy):</strong> All B1 conditions + RSI &gt; 55 + ADX ≥ 14 + (Donchian Breakout or Rising Squeeze Momentum) + PSAR Bull + Volume &gt; 20-bar Avg Volume.
        </p>
        <p>
          <strong>B3 (Max Breakout Buy):</strong> All B2 conditions + RSI &gt; 60 + Donchian Upper Breakout (<code>D</code>) + Strong Volume (≥ 1.5× Avg) or Squeeze Off Expansion.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-2">
        <h2 className="text-sm font-bold text-red-700">Sell Tiers (S1 · S2 · S3)</h2>
        <p>
          <strong>S1 (Early Sell):</strong> Bearish Trend (EMA20 &lt; EMA50 or Close &lt; PSAR, and -DI &gt; +DI or Close &lt; Donchian Mid) + RSI &lt; 50 + Close &lt; Donchian Mid + Negative Squeeze or PSAR Bear.
        </p>
        <p>
          <strong>S2 (Strong Sell):</strong> All S1 + RSI &lt; 45 + ADX ≥ 14 + (Donchian Breakdown or Falling Squeeze Momentum) + PSAR Bear + Volume &gt; Avg Volume.
        </p>
        <p>
          <strong>S3 (Max Breakdown Sell):</strong> All S2 + RSI &lt; 40 + Donchian Lower Breakdown + Strong Volume (≥ 1.5× Avg) or Squeeze Off.
        </p>
      </div>
    </div>
  </div>
);
