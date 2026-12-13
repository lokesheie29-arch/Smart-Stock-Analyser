import React, { useMemo, useState } from 'react';
import {
  Activity,
  Flame,
  Layers,
  Plus,
  Search,
  Sparkles,
  Zap,
} from 'lucide-react';
import { AnalyzedStock, Timeframe } from '@shared/types';
import { formatINR, formatPct } from '../utils/formatters';
import { SignalBadge } from './SignalBadge';
import { SymbolCell } from './SymbolCell';

interface OverviewModuleProps {
  stocks: AnalyzedStock[];
  onSelectSymbol: (symbol: string) => void;
  onAddCustomTicker: (symbol: string) => Promise<void>;
  onJumpToScreens: () => void;
}

export const OverviewModule: React.FC<OverviewModuleProps> = ({
  stocks,
  onSelectSymbol,
  onAddCustomTicker,
  onJumpToScreens,
}) => {
  const [query, setQuery] = useState('');
  const [matrixFilter, setMatrixFilter] = useState<'ALL' | 'ALL_BULL' | 'B3' | 'SQZ' | 'BEAR'>(
    'ALL'
  );
  const [customTicker, setCustomTicker] = useState('');
  const [adding, setAdding] = useState(false);

  const stats = useMemo(() => {
    const allBull = stocks.filter((s) => s.mtfAlignment === 'ALL_BULL').length;
    const dB3 = stocks.filter((s) => s.mtf.D.latest.buyTier === 3).length;
    const sqzOn = stocks.filter((s) => s.mtf.D.latest.sqzOn || s.mtf.W.latest.sqzOn).length;
    const volShock = stocks.filter((s) => s.mtf.D.latest.volRatio >= 1.5).length;
    return { allBull, dB3, sqzOn, volShock };
  }, [stocks]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return stocks
      .filter((s) => {
        if (q && !s.symbol.toLowerCase().includes(q) && !s.sector.toLowerCase().includes(q)) {
          return false;
        }
        if (matrixFilter === 'ALL_BULL') return s.mtfAlignment === 'ALL_BULL';
        if (matrixFilter === 'B3') {
          return (
            s.mtf.D.latest.buyTier === 3 ||
            s.mtf.W.latest.buyTier === 3 ||
            s.mtf.M.latest.buyTier === 3
          );
        }
        if (matrixFilter === 'SQZ') {
          return s.mtf.D.latest.sqzOn || s.mtf.W.latest.sqzOn;
        }
        if (matrixFilter === 'BEAR') {
          return s.mtf.D.latest.sellTier > 0 || s.mtf.W.latest.sellTier > 0;
        }
        return true;
      })
      .sort((a, b) => b.bullScore - a.bullScore);
  }, [stocks, query, matrixFilter]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTicker.trim()) return;
    setAdding(true);
    try {
      await onAddCustomTicker(customTicker.trim());
      setCustomTicker('');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            MTF Overview (Day · Week · Month)
          </h1>
          <p className="text-xs text-slate-500">
            Multi-timeframe confluence scanner powered by Smart Stock Analyser (Pine Script v6 MTF)
          </p>
        </div>

        <form onSubmit={handleAdd} className="flex items-center gap-2">
          <input
            type="text"
            value={customTicker}
            onChange={(e) => setCustomTicker(e.target.value)}
            placeholder="Add NSE ticker (e.g. WIPRO)"
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs w-48 focus:outline-none focus:border-[#084b83]"
          />
          <button
            type="submit"
            disabled={adding}
            className="rounded-lg bg-[#084b83] hover:bg-[#063a66] disabled:opacity-60 text-white px-3 py-1.5 text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            {adding ? 'Adding...' : 'Analyze Ticker'}
          </button>
        </form>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div
          onClick={() => setMatrixFilter('ALL_BULL')}
          className="rounded-xl border border-emerald-200 bg-white p-4 shadow-xs cursor-pointer hover:border-emerald-400"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>D + W + M Bull Aligned</span>
            <Layers className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold font-mono-num text-emerald-600 mt-1">
            {stats.allBull}
          </div>
          <div className="text-[11px] text-slate-400">All 3 timeframes in B1–B3</div>
        </div>

        <div
          onClick={() => setMatrixFilter('B3')}
          className="rounded-xl border border-teal-200 bg-white p-4 shadow-xs cursor-pointer hover:border-teal-400"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Daily B3 (MAX) Breakouts</span>
            <Flame className="h-4 w-4 text-teal-600" />
          </div>
          <div className="text-2xl font-extrabold font-mono-num text-teal-600 mt-1">
            {stats.dB3}
          </div>
          <div className="text-[11px] text-slate-400">RSI &gt; 60 + Donchian D + Vol</div>
        </div>

        <div
          onClick={() => setMatrixFilter('SQZ')}
          className="rounded-xl border border-amber-200 bg-white p-4 shadow-xs cursor-pointer hover:border-amber-400"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Squeeze ON (Coiling)</span>
            <Sparkles className="h-4 w-4 text-amber-500" />
          </div>
          <div className="text-2xl font-extrabold font-mono-num text-amber-600 mt-1">
            {stats.sqzOn}
          </div>
          <div className="text-[11px] text-slate-400">BB inside KC on Day/Week</div>
        </div>

        <div
          onClick={onJumpToScreens}
          className="rounded-xl border border-blue-200 bg-white p-4 shadow-xs cursor-pointer hover:border-[#084b83]"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Strong Volume (≥ 1.5x)</span>
            <Zap className="h-4 w-4 text-[#0b5fa5]" />
          </div>
          <div className="text-2xl font-extrabold font-mono-num text-[#084b83] mt-1">
            {stats.volShock}
          </div>
          <div className="text-[11px] text-slate-400">Open Volume Shockers →</div>
        </div>
      </div>

      {/* Unified Day / Week / Month MTF Matrix Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-56">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter symbol or sector..."
                className="w-full rounded-md border border-slate-300 px-8 py-1.5 text-xs focus:outline-none focus:border-[#084b83]"
              />
            </div>

            {(
              [
                ['ALL', 'All'],
                ['ALL_BULL', 'D+W+M Bull'],
                ['B3', 'B3 MAX'],
                ['SQZ', 'Squeeze ON'],
                ['BEAR', 'S1–S3 Bear'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setMatrixFilter(k)}
                className={`px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer ${
                  matrixFilter === k
                    ? 'bg-[#084b83] text-white border-[#084b83]'
                    : 'bg-slate-50 text-slate-600 border-slate-200'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Activity className="h-3.5 w-3.5 text-[#084b83]" />
            <span>Click any row to open Interactive D·W·M Chart</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[12px] text-left">
            <thead className="bg-[#084b83] text-white uppercase text-[11px]">
              <tr>
                <th className="px-3 py-2.5">#</th>
                <th className="px-3 py-2.5">SYMBOL</th>
                <th className="px-3 py-2.5">SECTOR</th>
                <th className="px-3 py-2.5 text-center">DAY (D)</th>
                <th className="px-3 py-2.5 text-center">WEEK (W)</th>
                <th className="px-3 py-2.5 text-center">MONTH (M)</th>
                <th className="px-3 py-2.5 text-right">D ADX / RSI</th>
                <th className="px-3 py-2.5 text-center">W SQZ</th>
                <th className="px-3 py-2.5 text-right">M RS%</th>
                <th className="px-3 py-2.5 text-right">CMP</th>
                <th className="px-3 py-2.5 text-right">1D CHG%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {rows.slice(0, 200).map((s, idx) => (
                <tr
                  key={s.symbol}
                  onClick={() => onSelectSymbol(s.symbol)}
                  className="hover:bg-blue-50/40 cursor-pointer"
                >
                  <td className="px-3 py-2.5 font-mono-num text-slate-500">
                    {String(idx + 1).padStart(2, '0')}
                  </td>
                  <td className="px-3 py-2.5">
                    <SymbolCell stock={s} onSelect={onSelectSymbol} />
                  </td>
                  <td className="px-3 py-2.5 text-slate-600">{s.sector}</td>
                  {(['D', 'W', 'M'] as Timeframe[]).map((t) => (
                    <td key={t} className="px-3 py-2.5 text-center">
                      <SignalBadge
                        buyTier={s.mtf[t].latest.buyTier}
                        sellTier={s.mtf[t].latest.sellTier}
                      />
                    </td>
                  ))}
                  <td className="px-3 py-2.5 text-right font-mono-num text-slate-700">
                    {s.mtf.D.latest.adxVal.toFixed(0)} / {s.mtf.D.latest.rsiVal.toFixed(0)}
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    {s.mtf.W.latest.sqzOn ? (
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                        SQZ ON
                      </span>
                    ) : (
                      <span className="text-slate-400 text-[11px]">OFF</span>
                    )}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-mono-num font-bold ${
                      s.mtf.M.latest.rsScore >= 0 ? 'text-emerald-600' : 'text-red-600'
                    }`}
                  >
                    {s.mtf.M.latest.rsScore >= 0 ? '+' : ''}
                    {s.mtf.M.latest.rsScore.toFixed(1)}%
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono-num font-semibold">
                    {formatINR(s.cmp)}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-mono-num font-bold ${
                      s.chg1D >= 0 ? 'text-emerald-600' : 'text-red-600'
                    }`}
                  >
                    {formatPct(s.chg1D)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
