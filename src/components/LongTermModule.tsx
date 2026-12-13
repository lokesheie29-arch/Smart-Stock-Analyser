import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Search } from 'lucide-react';
import { AnalyzedStock, MarketCapCategory } from '@shared/types';
import { formatINR, formatPct } from '../utils/formatters';
import { SignalBadge } from './SignalBadge';
import { SymbolCell } from './SymbolCell';

interface LongTermModuleProps {
  stocks: AnalyzedStock[];
  onSelectSymbol: (symbol: string) => void;
}

export const LongTermModule: React.FC<LongTermModuleProps> = ({ stocks, onSelectSymbol }) => {
  const [query, setQuery] = useState('');
  const [mc, setMc] = useState<'ALL' | MarketCapCategory>('ALL');
  const [onlyWMAligned, setOnlyWMAligned] = useState(true);
  const [onlyOutperforming, setOnlyOutperforming] = useState(false);
  const [near52HighOnly, setNear52HighOnly] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return stocks
      .filter((s) => {
        if (mc !== 'ALL' && s.mc !== mc) return false;
        if (
          q &&
          !s.symbol.toLowerCase().includes(q) &&
          !s.sector.toLowerCase().includes(q) &&
          !s.subSector.toLowerCase().includes(q)
        ) {
          return false;
        }
        if (onlyWMAligned && (s.mtf.W.latest.buyTier === 0 || s.mtf.M.latest.buyTier === 0)) {
          return false;
        }
        if (onlyOutperforming && !s.mtf.W.latest.isOutperforming) {
          return false;
        }
        if (near52HighOnly && s.distFrom52H < -10) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.bullScore - a.bullScore);
  }, [stocks, query, mc, onlyWMAligned, onlyOutperforming, near52HighOnly]);

  const wmCount = stocks.filter(
    (s) => s.mtf.W.latest.buyTier > 0 && s.mtf.M.latest.buyTier > 0
  ).length;
  const rsCount = stocks.filter((s) => s.mtf.W.latest.isOutperforming).length;
  const near52HCount = stocks.filter((s) => s.distFrom52H >= -10).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Long Term (Weekly &amp; Monthly MTF)</h1>
          <p className="text-xs text-slate-500">
            Positional &amp; wealth-compounder screen combining Weekly + Monthly PineScript signals, 52W High/Low, and Nifty RS.
          </p>
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div
          onClick={() => setOnlyWMAligned((v) => !v)}
          className={`rounded-xl border p-4 cursor-pointer transition-all bg-white shadow-xs ${
            onlyWMAligned ? 'border-[#084b83] ring-1 ring-[#084b83]/20' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              W + M Bullish Confluence
            </span>
            <Award className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-1 text-2xl font-extrabold font-mono-num text-slate-900">
            {wmCount}
          </div>
          <div className="text-[11px] text-emerald-600 font-semibold mt-0.5">
            {onlyWMAligned ? 'Filter Active' : 'Click to filter'}
          </div>
        </div>

        <div
          onClick={() => setOnlyOutperforming((v) => !v)}
          className={`rounded-xl border p-4 cursor-pointer transition-all bg-white shadow-xs ${
            onlyOutperforming ? 'border-[#084b83] ring-1 ring-[#084b83]/20' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Weekly RS Outperforming Nifty
            </span>
            <CheckCircle2 className="h-4 w-4 text-[#0b5fa5]" />
          </div>
          <div className="mt-1 text-2xl font-extrabold font-mono-num text-slate-900">
            {rsCount}
          </div>
          <div className="text-[11px] text-[#0b5fa5] font-semibold mt-0.5">
            {onlyOutperforming ? 'Filter Active' : 'Click to filter'}
          </div>
        </div>

        <div
          onClick={() => setNear52HighOnly((v) => !v)}
          className={`rounded-xl border p-4 cursor-pointer transition-all bg-white shadow-xs ${
            near52HighOnly ? 'border-[#084b83] ring-1 ring-[#084b83]/20' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Within 10% of 52-Week High
            </span>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-700">
              52H
            </span>
          </div>
          <div className="mt-1 text-2xl font-extrabold font-mono-num text-slate-900">
            {near52HCount}
          </div>
          <div className="text-[11px] text-slate-500 font-semibold mt-0.5">
            {near52HighOnly ? 'Filter Active' : 'Click to filter'}
          </div>
        </div>
      </div>

      {/* Filter Bar + Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-56">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search symbol or sector..."
                className="w-full rounded-md border border-slate-300 bg-white pl-8 pr-2.5 py-1.5 text-xs focus:outline-none focus:border-[#084b83]"
              />
            </div>

            <select
              value={mc}
              onChange={(e) => setMc(e.target.value as 'ALL' | MarketCapCategory)}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="ALL">All Caps</option>
              <option value="Large Cap">Large Cap</option>
              <option value="Mid Cap">Mid Cap</option>
              <option value="Small Cap">Small Cap</option>
            </select>
          </div>

          <span className="text-xs text-slate-500 font-medium">
            {filtered.length} qualifying stocks
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[12px] text-left">
            <thead className="bg-[#084b83] text-white uppercase text-[11px]">
              <tr>
                <th className="px-3 py-2.5">#</th>
                <th className="px-3 py-2.5">SYMBOL</th>
                <th className="px-3 py-2.5">SECTOR</th>
                <th className="px-3 py-2.5">MC</th>
                <th className="px-3 py-2.5 text-center">WEEKLY</th>
                <th className="px-3 py-2.5 text-center">MONTHLY</th>
                <th className="px-3 py-2.5 text-right">52W HIGH</th>
                <th className="px-3 py-2.5 text-right">52W LOW</th>
                <th className="px-3 py-2.5 text-right">FROM 52H</th>
                <th className="px-3 py-2.5 text-right">RS (W)</th>
                <th className="px-3 py-2.5 text-right">CMP</th>
                <th className="px-3 py-2.5 text-right">1Y %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filtered.slice(0, 200).map((s, i) => (
                <tr
                  key={s.symbol}
                  onClick={() => onSelectSymbol(s.symbol)}
                  className="hover:bg-blue-50/40 cursor-pointer"
                >
                  <td className="px-3 py-2.5 text-slate-500 font-mono-num">
                    {String(i + 1).padStart(2, '0')}
                  </td>
                  <td className="px-3 py-2.5">
                    <SymbolCell stock={s} onSelect={onSelectSymbol} />
                  </td>
                  <td className="px-3 py-2.5 text-slate-700">{s.sector}</td>
                  <td className="px-3 py-2.5 text-slate-600">{s.mc}</td>
                  <td className="px-3 py-2.5 text-center">
                    <SignalBadge
                      buyTier={s.mtf.W.latest.buyTier}
                      sellTier={s.mtf.W.latest.sellTier}
                    />
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <SignalBadge
                      buyTier={s.mtf.M.latest.buyTier}
                      sellTier={s.mtf.M.latest.sellTier}
                    />
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono-num text-emerald-700">
                    {formatINR(s.high52W)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono-num text-red-600">
                    {formatINR(s.low52W)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono-num font-semibold">
                    {s.distFrom52H.toFixed(1)}%
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-mono-num font-bold ${
                      s.mtf.W.latest.rsScore >= 0 ? 'text-emerald-600' : 'text-red-600'
                    }`}
                  >
                    {s.mtf.W.latest.rsScore >= 0 ? '+' : ''}
                    {s.mtf.W.latest.rsScore.toFixed(1)}%
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono-num font-semibold">
                    {formatINR(s.cmp)}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-mono-num font-bold ${
                      s.chg1Y >= 0 ? 'text-emerald-600' : 'text-red-600'
                    }`}
                  >
                    {formatPct(s.chg1Y)}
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
