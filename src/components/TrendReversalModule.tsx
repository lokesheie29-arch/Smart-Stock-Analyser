import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  RefreshCcw,
  Search,
} from 'lucide-react';
import { AnalyzedStock, MarketCapCategory, SignalTier, Timeframe } from '@shared/types';
import { formatINR, formatPct } from '../utils/formatters';
import { SignalBadge } from './SignalBadge';
import { SymbolCell } from './SymbolCell';

interface TrendReversalModuleProps {
  stocks: AnalyzedStock[];
  asOfDate: string;
  availableDates: string[];
  onChangeDate: (date: string) => void;
  onSelectSymbol: (symbol: string) => void;
}

function formatShortDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export const TrendReversalModule: React.FC<TrendReversalModuleProps> = ({
  stocks,
  asOfDate,
  availableDates,
  onChangeDate,
  onSelectSymbol,
}) => {
  const [tf, setTf] = useState<Timeframe>('D');
  const [fromFilter, setFromFilter] = useState<0 | SignalTier>(0);
  const [toFilter, setToFilter] = useState<0 | SignalTier>(0);
  const [maxBarsAgo, setMaxBarsAgo] = useState<number>(5);
  const [mcFilter, setMcFilter] = useState<'ALL' | MarketCapCategory>('ALL');
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);

  const allReversalsInTf = useMemo(() => {
    return stocks.filter((s) => {
      const rev = s.mtf[tf].reversal;
      return rev !== null && rev.barsAgo <= maxBarsAgo;
    });
  }, [stocks, tf, maxBarsAgo]);

  const counts = useMemo(() => {
    const s1 = allReversalsInTf.filter((s) => s.mtf[tf].reversal?.fromSellTier === 1).length;
    const s2 = allReversalsInTf.filter((s) => s.mtf[tf].reversal?.fromSellTier === 2).length;
    const s3 = allReversalsInTf.filter((s) => s.mtf[tf].reversal?.fromSellTier === 3).length;
    return { total: allReversalsInTf.length, s1, s2, s3 };
  }, [allReversalsInTf, tf]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allReversalsInTf
      .filter((s) => {
        const rev = s.mtf[tf].reversal!;
        if (fromFilter !== 0 && rev.fromSellTier !== fromFilter) return false;
        if (toFilter !== 0 && rev.toBuyTier !== toFilter) return false;
        if (mcFilter !== 'ALL' && s.mc !== mcFilter) return false;
        if (
          q &&
          !s.symbol.toLowerCase().includes(q) &&
          !s.sector.toLowerCase().includes(q) &&
          !s.subSector.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const ra = a.mtf[tf].reversal!;
        const rb = b.mtf[tf].reversal!;
        if (ra.barsAgo !== rb.barsAgo) return ra.barsAgo - rb.barsAgo;
        if (rb.toBuyTier !== ra.toBuyTier) return rb.toBuyTier - ra.toBuyTier;
        return b.mtf[tf].chgPct - a.mtf[tf].chgPct;
      });
  }, [allReversalsInTf, tf, fromFilter, toFilter, mcFilter, query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <RefreshCcw className="h-5 w-5 text-[#084b83]" />
            Trend Reversal (S1 · S2 · S3 → B1 · B2 · B3)
          </h1>
          <p className="text-xs text-slate-500">
            Stocks converting from bearish S1/S2/S3 into bullish B1/B2/B3 across Day, Week, and Month timeframes.
          </p>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div
          onClick={() => setFromFilter(0)}
          className={`rounded-xl border bg-white p-4 shadow-xs cursor-pointer transition-all ${
            fromFilter === 0 ? 'border-[#084b83] ring-1 ring-[#084b83]/20' : 'border-slate-200'
          }`}
        >
          <div className="text-xs font-semibold text-slate-500">All S → B Reversals</div>
          <div className="text-2xl font-extrabold font-mono-num text-[#084b83] mt-1">
            {counts.total}
          </div>
          <div className="text-[11px] text-slate-400">Within last {maxBarsAgo} bars ({tf})</div>
        </div>

        <div
          onClick={() => setFromFilter(fromFilter === 1 ? 0 : 1)}
          className={`rounded-xl border bg-white p-4 shadow-xs cursor-pointer transition-all ${
            fromFilter === 1 ? 'border-orange-500 ring-1 ring-orange-200' : 'border-slate-200'
          }`}
        >
          <div className="text-xs font-semibold text-slate-500">From S1 → B1/B2/B3</div>
          <div className="text-2xl font-extrabold font-mono-num text-[#ef6c00] mt-1">
            {counts.s1}
          </div>
          <div className="text-[11px] text-slate-400">Early sell turned bullish</div>
        </div>

        <div
          onClick={() => setFromFilter(fromFilter === 2 ? 0 : 2)}
          className={`rounded-xl border bg-white p-4 shadow-xs cursor-pointer transition-all ${
            fromFilter === 2 ? 'border-red-500 ring-1 ring-red-200' : 'border-slate-200'
          }`}
        >
          <div className="text-xs font-semibold text-slate-500">From S2 → B1/B2/B3</div>
          <div className="text-2xl font-extrabold font-mono-num text-[#d32f2f] mt-1">
            {counts.s2}
          </div>
          <div className="text-[11px] text-slate-400">Strong sell turned bullish</div>
        </div>

        <div
          onClick={() => setFromFilter(fromFilter === 3 ? 0 : 3)}
          className={`rounded-xl border bg-white p-4 shadow-xs cursor-pointer transition-all ${
            fromFilter === 3 ? 'border-red-800 ring-1 ring-red-300' : 'border-slate-200'
          }`}
        >
          <div className="text-xs font-semibold text-slate-500">From S3 → B1/B2/B3</div>
          <div className="text-2xl font-extrabold font-mono-num text-[#b71c1c] mt-1">
            {counts.s3}
          </div>
          <div className="text-[11px] text-slate-400">Deep breakdown reversal</div>
        </div>
      </div>

      {/* Filters & Table Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Select Date */}
              <div className="flex items-center gap-1 rounded-md border border-slate-300 bg-white px-1.5 py-1 relative">
                <span className="absolute -top-2 left-2 bg-white px-1 text-[10px] font-medium text-slate-500">
                  Select Date
                </span>
                <button
                  type="button"
                  disabled={
                    availableDates.length === 0 ||
                    availableDates.indexOf(asOfDate) >= availableDates.length - 1
                  }
                  onClick={() => {
                    const idx = availableDates.indexOf(asOfDate);
                    if (idx >= 0 && idx < availableDates.length - 1) {
                      onChangeDate(availableDates[idx + 1]);
                    }
                  }}
                  className="p-0.5 rounded hover:bg-slate-100 disabled:opacity-35 text-slate-600 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <select
                  value={asOfDate}
                  onChange={(e) => onChangeDate(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer pr-1"
                >
                  {availableDates.map((d, i) => (
                    <option key={d} value={d}>
                      {formatShortDate(d)}
                      {i === 0 ? ' (Latest)' : ''}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={availableDates.length === 0 || availableDates.indexOf(asOfDate) <= 0}
                  onClick={() => {
                    const idx = availableDates.indexOf(asOfDate);
                    if (idx > 0) onChangeDate(availableDates[idx - 1]);
                  }}
                  className="p-0.5 rounded hover:bg-slate-100 disabled:opacity-35 text-slate-600 cursor-pointer"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Day / Week / Month Switcher */}
              <div className="inline-flex rounded-md border border-[#084b83] overflow-hidden">
                {(['D', 'W', 'M'] as Timeframe[]).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setTf(item);
                      setShowAll(false);
                    }}
                    className={`px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      tf === item
                        ? 'bg-[#084b83] text-white'
                        : 'bg-white text-[#084b83] hover:bg-blue-50'
                    }`}
                  >
                    {item === 'D' ? 'Day' : item === 'W' ? 'Week' : 'Month'}
                  </button>
                ))}
              </div>

              {/* Reversal Window */}
              <select
                value={maxBarsAgo}
                onChange={(e) => setMaxBarsAgo(Number(e.target.value))}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
              >
                <option value={1}>Fresh Flip (0–1 bar)</option>
                <option value={5}>Recent (≤ 5 bars)</option>
                <option value={10}>Swing Window (≤ 10 bars)</option>
              </select>

              {/* To Buy Tier */}
              <select
                value={toFilter}
                onChange={(e) => setToFilter(Number(e.target.value) as 0 | SignalTier)}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
              >
                <option value={0}>To: All B1 / B2 / B3</option>
                <option value={1}>Converted to B1</option>
                <option value={2}>Converted to B2</option>
                <option value={3}>Converted to B3</option>
              </select>

              <select
                value={mcFilter}
                onChange={(e) => setMcFilter(e.target.value as 'ALL' | MarketCapCategory)}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
              >
                <option value="ALL">All Caps</option>
                <option value="Large Cap">Large Cap</option>
                <option value="Mid Cap">Mid Cap</option>
                <option value="Small Cap">Small Cap</option>
              </select>

              <div className="relative w-48">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Symbol or sector..."
                  className="w-full rounded-md border border-slate-300 bg-white pl-8 pr-2.5 py-1.5 text-xs focus:outline-none focus:border-[#084b83]"
                />
              </div>
            </div>

            <span className="text-[11px] font-medium text-slate-500">
              {filtered.length} reversal stocks ({tf === 'D' ? 'Daily' : tf === 'W' ? 'Weekly' : 'Monthly'})
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[12px] text-left">
            <thead className="bg-[#084b83] text-white uppercase text-[11px]">
              <tr>
                <th className="px-3 py-2.5">#</th>
                <th className="px-3 py-2.5">SYMBOL</th>
                <th className="px-3 py-2.5">SECTOR</th>
                <th className="px-3 py-2.5">MC</th>
                <th className="px-3 py-2.5 text-center">CONVERSION (S → B)</th>
                <th className="px-3 py-2.5">REVERSAL TIMING</th>
                <th className="px-3 py-2.5 text-center">D · W · M</th>
                <th className="px-3 py-2.5 text-right">ADX</th>
                <th className="px-3 py-2.5 text-right">RSI</th>
                <th className="px-3 py-2.5 text-right">CMP</th>
                <th className="px-3 py-2.5 text-right">CHG%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {(showAll ? filtered : filtered.slice(0, 200)).map((s, idx) => {
                const snap = s.mtf[tf];
                const rev = snap.reversal!;
                return (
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
                    <td className="px-3 py-2.5 text-slate-700">{s.sector}</td>
                    <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">{s.mc}</td>
                    <td className="px-3 py-2.5 text-center whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <SignalBadge buyTier={0} sellTier={rev.fromSellTier} compact />
                        <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                        <SignalBadge buyTier={rev.toBuyTier} sellTier={0} />
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-[11px]">
                      <div className="font-semibold text-slate-800">
                        {rev.barsAgo === 0
                          ? 'Flipped Today / Latest Bar'
                          : `${rev.barsAgo} ${rev.barsAgo === 1 ? 'bar' : 'bars'} ago`}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono-num">
                        {rev.fromDate} → {rev.toDate}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-center whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <SignalBadge
                          buyTier={s.mtf.D.latest.buyTier}
                          sellTier={s.mtf.D.latest.sellTier}
                          compact
                        />
                        <SignalBadge
                          buyTier={s.mtf.W.latest.buyTier}
                          sellTier={s.mtf.W.latest.sellTier}
                          compact
                        />
                        <SignalBadge
                          buyTier={s.mtf.M.latest.buyTier}
                          sellTier={s.mtf.M.latest.sellTier}
                          compact
                        />
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num">
                      {snap.latest.adxVal.toFixed(1)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num">
                      {snap.latest.rsiVal.toFixed(1)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num font-semibold text-slate-900">
                      {formatINR(s.cmp)}
                    </td>
                    <td
                      className={`px-3 py-2.5 text-right font-mono-num font-bold ${
                        snap.chgPct >= 0 ? 'text-emerald-600' : 'text-red-600'
                      }`}
                    >
                      {formatPct(snap.chgPct)}
                    </td>
                  </tr>
                );
              })}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan={11} className="px-4 py-10 text-center text-xs text-slate-400">
                    No stocks converted from S1/S2/S3 to B1/B2/B3 within {maxBarsAgo} bars on{' '}
                    {formatShortDate(asOfDate)} ({tf === 'D' ? 'Day' : tf === 'W' ? 'Week' : 'Month'}).
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {!showAll && filtered.length > 200 && (
          <div className="p-3 border-t border-slate-100 text-center bg-slate-50/50">
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="px-4 py-1.5 rounded-lg border border-[#084b83] text-xs font-semibold text-[#084b83] hover:bg-blue-50 cursor-pointer"
            >
              Show all {filtered.length} reversal stocks (showing top 200)
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
