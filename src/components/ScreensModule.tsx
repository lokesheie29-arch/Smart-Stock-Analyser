import React, { useMemo, useState } from 'react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Flame,
  History,
  Info,
  Search,
  Sparkles,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import { AnalyzedStock, MarketCapCategory, Timeframe } from '@shared/types';
import { formatINR, formatIndianInt, formatPct } from '../utils/formatters';
import { SignalBadge } from './SignalBadge';
import { SymbolCell } from './SymbolCell';

export type ScreenTab =
  | 'trending'
  | 'price_shockers'
  | 'volume_shockers'
  | 'relative_performance'
  | 'squeeze_breakouts';

interface ScreensModuleProps {
  stocks: AnalyzedStock[];
  asOfDate: string;
  availableDates: string[];
  onChangeDate: (date: string) => void;
  onSelectSymbol: (symbol: string) => void;
  initialSectorFilter?: string;
  initialSubSectorFilter?: string;
  onClearSectorFilter?: () => void;
}

type SortDir = 'asc' | 'desc';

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

export const ScreensModule: React.FC<ScreensModuleProps> = ({
  stocks,
  asOfDate,
  availableDates,
  onChangeDate,
  onSelectSymbol,
  initialSectorFilter = '',
  initialSubSectorFilter = '',
  onClearSectorFilter,
}) => {
  const [tab, setTab] = useState<ScreenTab>('trending');
  const [tf, setTf] = useState<Timeframe>('D');
  const [rpHorizon, setRpHorizon] = useState<'SHORT' | 'LONG'>('SHORT');
  const [searchQuery, setSearchQuery] = useState('');
  const [mcFilter, setMcFilter] = useState<'ALL' | MarketCapCategory>('ALL');
  const [signalFilter, setSignalFilter] = useState<
    'ALL' | 'B3' | 'B2' | 'B1' | 'SELL' | 'MTF_ALIGNED' | 'DON_D' | 'SQZ_ON'
  >('ALL');
  const [sortCol, setSortCol] = useState<string>('default');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [showInfo, setShowInfo] = useState(false);
  const [showAllRows, setShowAllRows] = useState(false);

  const toggleSort = (col: string) => {
    if (sortCol === col) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortCol(col);
      setSortDir('desc');
    }
  };

  const handleTabChange = (next: ScreenTab) => {
    setTab(next);
    setSortCol('default');
    setSortDir('desc');
    setShowAllRows(false);
  };

  const activeSnap = (s: AnalyzedStock) => {
    const activeTf: Timeframe =
      tab === 'relative_performance' && rpHorizon === 'LONG' ? 'M' : tf;
    return s.mtf[activeTf];
  };

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = stocks.filter((s) => {
      if (initialSectorFilter && s.sector !== initialSectorFilter) return false;
      if (initialSubSectorFilter && s.subSector !== initialSubSectorFilter) return false;
      if (mcFilter !== 'ALL' && s.mc !== mcFilter) return false;
      if (
        q &&
        !s.symbol.toLowerCase().includes(q) &&
        !s.sector.toLowerCase().includes(q) &&
        !s.subSector.toLowerCase().includes(q)
      ) {
        return false;
      }

      const fullSnap = activeSnap(s);
      const snap = fullSnap.latest;
      if (signalFilter === 'B3' && snap.buyTier !== 3) return false;
      if (signalFilter === 'B2' && snap.buyTier < 2) return false;
      if (signalFilter === 'B1' && snap.buyTier !== 1) return false;
      if (signalFilter === 'SELL' && snap.sellTier === 0) return false;
      if (signalFilter === 'MTF_ALIGNED' && s.mtfAlignment !== 'ALL_BULL') return false;
      if (signalFilter === 'DON_D' && !snap.dcBreakUp) return false;
      if (signalFilter === 'SQZ_ON' && !snap.sqzOn) return false;

      if (tab === 'trending') {
        return (
          snap.ema21 > snap.emaSlow &&
          snap.close > snap.ema21 &&
          snap.volRatio > 4.0 &&
          snap.sellTier === 0 &&
          fullSnap.chgPct > 0
        );
      }
      if (tab === 'volume_shockers') {
        return snap.volRatio > 2.0;
      }
      if (tab === 'price_shockers') {
        if (tf === 'D') return fullSnap.chgPct > 4;
        if (tf === 'W') return fullSnap.chgPct > 12.5;
        return fullSnap.chgPct > 25;
      }
      if (tab === 'relative_performance') {
        return 100 + snap.rsScore > 100;
      }
      if (tab === 'squeeze_breakouts') {
        return snap.sqzOn || snap.sqzOff || snap.dcBreakUp || snap.psarFlip;
      }
      return true;
    });

    const dir = sortDir === 'desc' ? -1 : 1;

    list = [...list].sort((a, b) => {
      const sa = activeSnap(a);
      const sb = activeSnap(b);

      if (sortCol === 'default') {
        if (tab === 'trending') {
          return sb.chgPct - sa.chgPct;
        }
        if (tab === 'price_shockers') {
          return sb.chgPct - sa.chgPct;
        }
        if (tab === 'volume_shockers') {
          return sb.latest.volRatio - sa.latest.volRatio;
        }
        if (tab === 'relative_performance') {
          return sb.latest.rsScore - sa.latest.rsScore;
        }
        if (tab === 'squeeze_breakouts') {
          const rank = (x: AnalyzedStock) => {
            const lx = activeSnap(x).latest;
            return (
              (lx.dcBreakUp ? 40 : 0) +
              (lx.sqzOn ? 30 : 0) +
              (lx.psarFlip ? 20 : 0) +
              lx.buyTier * 10
            );
          };
          return rank(b) - rank(a);
        }
      }

      switch (sortCol) {
        case 'symbol':
          return dir * b.symbol.localeCompare(a.symbol);
        case 'sector':
          return dir * b.sector.localeCompare(a.sector);
        case 'subSector':
          return dir * b.subSector.localeCompare(a.subSector);
        case 'mc':
          return dir * b.mc.localeCompare(a.mc);
        case 'ema21':
          return dir * (sa.latest.ema21 - sb.latest.ema21);
        case 'ema50':
          return dir * (sa.latest.emaSlow - sb.latest.emaSlow);
        case 'cmp':
          return dir * (a.cmp - b.cmp);
        case 'chg':
          return dir * (sa.chgPct - sb.chgPct);
        case 'vol':
          return dir * (sa.latest.volume - sb.latest.volume);
        case 'avgVol':
          return dir * (sa.latest.avgVol - sb.latest.avgVol);
        case 'volJump':
          return dir * (sa.latest.volRatio - sb.latest.volRatio);
        case 'rs':
          return dir * (sa.latest.rsScore - sb.latest.rsScore);
        case 'adx':
          return dir * (sa.latest.adxVal - sb.latest.adxVal);
        case 'rsi':
          return dir * (sa.latest.rsiVal - sb.latest.rsiVal);
        default:
          return 0;
      }
    });

    return list;
  }, [
    stocks,
    tab,
    tf,
    rpHorizon,
    searchQuery,
    mcFilter,
    signalFilter,
    sortCol,
    sortDir,
    initialSectorFilter,
    initialSubSectorFilter,
  ]);

  const thSort = (label: string, col: string, alignRight = false) => (
    <th
      onClick={() => toggleSort(col)}
      className={`px-3 py-2.5 cursor-pointer select-none whitespace-nowrap hover:bg-[#063b68] ${
        alignRight ? 'text-right' : 'text-left'
      }`}
    >
      {label}{' '}
      <span className="text-[9px] opacity-80">
        {sortCol === col ? (sortDir === 'desc' ? '▼' : '▲') : '▼'}
      </span>
    </th>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-900">Screens</h1>
        {(initialSectorFilter || initialSubSectorFilter) && (
          <div className="flex items-center gap-2 bg-blue-50 border border-blue-200 text-[#084b83] text-xs font-semibold px-3 py-1 rounded-full">
            <span>
              Filtered: {initialSectorFilter}
              {initialSubSectorFilter ? ` / ${initialSubSectorFilter}` : ''}
            </span>
            <button
              type="button"
              onClick={onClearSectorFilter}
              className="hover:text-red-600 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs">
        {/* 5-Tab Bar matching Freedom Analytics */}
        <div className="grid grid-cols-2 sm:grid-cols-5 border-b border-slate-200 text-[13px] font-semibold">
          <button
            type="button"
            onClick={() => handleTabChange('trending')}
            className={`py-3.5 flex items-center justify-center gap-1.5 border-b-2 cursor-pointer transition-colors ${
              tab === 'trending'
                ? 'border-[#084b83] text-[#084b83]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Flame className="h-4 w-4 text-[#f97316]" />
            <span>Trending</span>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('price_shockers')}
            className={`py-3.5 flex items-center justify-center gap-1.5 border-b-2 cursor-pointer transition-colors ${
              tab === 'price_shockers'
                ? 'border-[#084b83] text-[#084b83]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <TrendingUp className="h-4 w-4" />
            <span>Price Shockers</span>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('volume_shockers')}
            className={`py-3.5 flex items-center justify-center gap-1.5 border-b-2 cursor-pointer transition-colors ${
              tab === 'volume_shockers'
                ? 'border-[#084b83] text-[#084b83]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Zap className="h-4 w-4" />
            <span>Volume Shockers</span>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('relative_performance')}
            className={`py-3.5 flex items-center justify-center gap-1.5 border-b-2 cursor-pointer transition-colors ${
              tab === 'relative_performance'
                ? 'border-[#084b83] text-[#084b83]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Activity className="h-4 w-4 text-emerald-600" />
            <span>Relative Performance</span>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('squeeze_breakouts')}
            className={`py-3.5 flex items-center justify-center gap-1.5 border-b-2 cursor-pointer transition-colors ${
              tab === 'squeeze_breakouts'
                ? 'border-[#084b83] text-[#084b83]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Sparkles className="h-4 w-4 text-amber-500" />
            <span>Squeeze & Breakouts</span>
          </button>
        </div>

        {/* Controls Bar: Select Date + [Day | Week | Month] + Filters + Table Info */}
        <div className="p-4 space-y-3 border-b border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Select Date with Previous Trading Dates Dropdown + Stepper + Calendar */}
              <div className="flex items-center gap-1 rounded-md border border-slate-300 bg-white px-1.5 py-1 relative">
                <span className="absolute -top-2 left-2 bg-white px-1 text-[10px] font-medium text-slate-500">
                  Select Date
                </span>
                <button
                  type="button"
                  title="Previous trading day"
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
                  aria-label="Select previous trading date"
                  value={asOfDate}
                  onChange={(e) => onChangeDate(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer pr-1"
                >
                  {availableDates.map((d, i) => (
                    <option key={d} value={d}>
                      {formatShortDate(d)}
                      {i === 0 ? ' (Latest)' : i === 1 ? ' (-1D)' : i === 5 ? ' (-1W)' : i === 21 ? ' (-1M)' : i === 63 ? ' (-3M)' : ''}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  title="Next trading day"
                  disabled={availableDates.length === 0 || availableDates.indexOf(asOfDate) <= 0}
                  onClick={() => {
                    const idx = availableDates.indexOf(asOfDate);
                    if (idx > 0) {
                      onChangeDate(availableDates[idx - 1]);
                    }
                  }}
                  className="p-0.5 rounded hover:bg-slate-100 disabled:opacity-35 text-slate-600 cursor-pointer"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>

                <input
                  type="date"
                  value={asOfDate}
                  min={availableDates[availableDates.length - 1] ?? undefined}
                  max={availableDates[0] ?? undefined}
                  onChange={(e) => e.target.value && onChangeDate(e.target.value)}
                  className="border-l border-slate-200 pl-1.5 text-[11px] font-medium text-slate-600 focus:outline-none w-[112px]"
                />
              </div>

              {/* Quick History Lookback Presets */}
              {availableDates.length > 0 && (
                <div className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                  {(
                    [
                      ['Latest', 0],
                      ['-1D', 1],
                      ['-1W', 5],
                      ['-1M', 21],
                      ['-3M', 63],
                      ['-6M', 126],
                    ] as const
                  ).map(([label, offset]) => {
                    const targetDate = availableDates[Math.min(offset, availableDates.length - 1)];
                    const active = asOfDate === targetDate;
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => onChangeDate(targetDate)}
                        className={`px-2 py-1 rounded cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#084b83] text-white'
                            : 'text-slate-600 hover:bg-white hover:text-[#084b83]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Day / Week / Month Switcher (exact screenshot style) */}
              <div className="inline-flex rounded-md border border-[#084b83] overflow-hidden">
                {(['D', 'W', 'M'] as Timeframe[]).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setTf(item);
                      setRpHorizon(item === 'M' ? 'LONG' : 'SHORT');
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

              {/* Relative Performance Short/Long Toggle */}
              {tab === 'relative_performance' && (
                <div className="inline-flex rounded-md border border-[#084b83] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setRpHorizon('SHORT');
                      if (tf === 'M') setTf('D');
                    }}
                    className={`px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      rpHorizon === 'SHORT'
                        ? 'bg-[#084b83] text-white'
                        : 'bg-white text-[#084b83]'
                    }`}
                  >
                    SHORT TERM
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRpHorizon('LONG');
                      setTf('M');
                    }}
                    className={`px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      rpHorizon === 'LONG'
                        ? 'bg-[#084b83] text-white'
                        : 'bg-white text-[#084b83]'
                    }`}
                  >
                    LONG TERM
                  </button>
                </div>
              )}

              {/* Search */}
              <div className="relative w-52">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Symbol or sector..."
                  className="w-full rounded-md border border-slate-300 bg-white pl-8 pr-2.5 py-1.5 text-xs focus:outline-none focus:border-[#084b83]"
                />
              </div>

              {/* Market Cap Filter */}
              <select
                value={mcFilter}
                onChange={(e) => setMcFilter(e.target.value as 'ALL' | MarketCapCategory)}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:outline-none focus:border-[#084b83]"
              >
                <option value="ALL">All Caps</option>
                <option value="Large Cap">Large Cap</option>
                <option value="Mid Cap">Mid Cap</option>
                <option value="Small Cap">Small Cap</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => setShowInfo((v) => !v)}
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#084b83] cursor-pointer"
            >
              <span>Table Info</span>
              <Info className="h-4 w-4 text-[#f97316]" />
            </button>
          </div>

          {/* PineScript Signal Quick Filter Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['ALL', 'All Stocks'],
                ['B3', 'B3 (MAX)'],
                ['B2', 'B2+ (Strong)'],
                ['B1', 'B1 (Early)'],
                ['MTF_ALIGNED', 'D+W+M Bull Aligned'],
                ['DON_D', "Donchian 'D' Breakout"],
                ['SQZ_ON', 'Squeeze ON'],
                ['SELL', 'S1–S3 Bearish'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSignalFilter(key)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer transition-colors ${
                  signalFilter === key
                    ? 'bg-[#084b83] text-white border-[#084b83]'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
            <span className="ml-auto flex items-center gap-2 text-[11px] text-slate-400 font-medium">
              {tab === 'trending' && (
                <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-emerald-700 font-semibold">
                  Filter: CMP &gt; EMA 21 &gt; EMA 50 · Vol &gt; 4.0x Avg (High → Low)
                </span>
              )}
              {tab === 'volume_shockers' && (
                <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-emerald-700 font-semibold">
                  Filter: Vol &gt; 2.0x Avg (High → Low)
                </span>
              )}
              {tab === 'price_shockers' && (
                <span className="inline-flex items-center rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[#084b83] font-semibold">
                  Filter: {tf === 'D' ? 'Day > +4%' : tf === 'W' ? 'Week > +12.5%' : 'Month > +25%'} (High → Low)
                </span>
              )}
              {tab === 'relative_performance' && (
                <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-emerald-700 font-semibold">
                  Filter: RS% &gt; 100% ({rpHorizon === 'SHORT' ? 'Short Term' : 'Long Term'}, High → Low)
                </span>
              )}
              {availableDates.length > 0 && asOfDate !== availableDates[0] && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-amber-700 font-semibold">
                  <History className="h-3 w-3" />
                  Historical: {formatShortDate(asOfDate)}
                </span>
              )}
              <span>
                Showing {filteredAndSorted.length} stocks ({tf === 'D' ? 'Daily' : tf === 'W' ? 'Weekly' : 'Monthly'} engine)
              </span>
            </span>
          </div>

          {showInfo && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3 text-xs text-slate-700 space-y-1">
              <div className="font-bold text-[#084b83]">
                Smart Stock Analyser — Column &amp; Tier Definitions
              </div>
              <p>
                <strong>B1 (Early):</strong> Bull Trend + RSI &gt; 50 + Close &gt; Donchian Mid + (Squeeze Bull or PSAR Bull).{' '}
                <strong>B2 (Strong):</strong> B1 + RSI &gt; 55 + ADX ≥ 14 + (Donchian Breakout or Rising Squeeze) + PSAR Bull + Vol &gt; AvgVol.{' '}
                <strong>B3 (Max):</strong> B2 + RSI &gt; 60 + Donchian Upper Breakout (<code>D</code>) + (Vol ≥ 1.5× or Squeeze Off).
              </p>
              <p>
                <strong>S1–S3:</strong> Symmetric bearish tiers below Donchian Mid/Lower with RSI &lt; 50 / 45 / 40.{' '}
                <strong>RS%:</strong> Mansfield Relative Strength vs Nifty 50 over 52 bars.
              </p>
              <p>
                <strong>Trending:</strong> Uptrend only where <code>CMP &gt; EMA 21 &gt; EMA 50</code>, <code>Volume &gt; 4.0× AvgVol</code>, and <code>CHG% &gt; 0</code> (sorted High → Low).{' '}
                <strong>Price Shockers:</strong> Day &gt; +4%, Week &gt; +12.5%, Month &gt; +25% (sorted High → Low).{' '}
                <strong>Volume Shockers:</strong> Period Volume &gt; 2.0× 20-bar Average Volume (sorted High → Low).{' '}
                <strong>Relative Performance:</strong> Relative Strength Ratio % = (RS / 52-bar SMA) × 100 &gt; 100% vs Nifty 50 (Short Term: Day/Week, Long Term: Month).
              </p>
            </div>
          )}
        </div>

        {/* Main Screener Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-[12px] text-left">
            <thead className="bg-[#084b83] text-white uppercase text-[11px]">
              <tr>
                <th className="px-3 py-2.5">#</th>
                {thSort('SYMBOL', 'symbol')}
                {thSort('SECTOR', 'sector')}
                {thSort('SUB SECTOR', 'subSector')}
                {thSort('MC', 'mc')}

                {tab === 'trending' && (
                  <>
                    <th className="px-3 py-2.5 text-center">D · W · M</th>
                    {thSort('EMA 21', 'ema21', true)}
                    {thSort('EMA 50', 'ema50', true)}
                    {thSort('VOL JUMP', 'volJump', true)}
                    {thSort('ADX', 'adx', true)}
                    {thSort('RSI', 'rsi', true)}
                  </>
                )}

                {tab === 'price_shockers' && (
                  <>
                    <th className="px-3 py-2.5 text-center">SIGNAL ({tf})</th>
                    <th className="px-3 py-2.5 text-center">D · W · M</th>
                    <th className="px-3 py-2.5 text-center">PSAR / DON</th>
                  </>
                )}

                {tab === 'volume_shockers' && (
                  <>
                    {thSort("PERIOD VOL", 'vol', true)}
                    {thSort('AVG. VOL', 'avgVol', true)}
                    {thSort('VOL JUMP', 'volJump', true)}
                    <th className="px-3 py-2.5 text-center">SIGNAL ({tf})</th>
                  </>
                )}

                {tab === 'relative_performance' && (
                  <>
                    <th className="px-3 py-2.5 text-center">SIGNAL</th>
                    {thSort('ADX', 'adx', true)}
                    {thSort('RSI', 'rsi', true)}
                    {thSort('RS%', 'rs', true)}
                  </>
                )}

                {tab === 'squeeze_breakouts' && (
                  <>
                    <th className="px-3 py-2.5 text-center">SIGNAL ({tf})</th>
                    <th className="px-3 py-2.5 text-center">SQUEEZE</th>
                    <th className="px-3 py-2.5 text-center">DONCHIAN &apos;D&apos;</th>
                    <th className="px-3 py-2.5 text-center">PSAR</th>
                    {thSort('ADX', 'adx', true)}
                  </>
                )}

                {thSort('CMP', 'cmp', true)}
                {thSort('CHG%', 'chg', true)}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 bg-white">
              {(showAllRows ? filteredAndSorted : filteredAndSorted.slice(0, 200)).map((s, idx) => {
                const snap = activeSnap(s);
                const latest = snap.latest;
                return (
                  <tr
                    key={s.symbol}
                    onClick={() => onSelectSymbol(s.symbol)}
                    className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                  >
                    <td className="px-3 py-2.5 text-slate-500 font-mono-num">
                      {String(idx + 1).padStart(2, '0')}
                    </td>
                    <td className="px-3 py-2.5">
                      <SymbolCell stock={s} onSelect={onSelectSymbol} />
                    </td>
                    <td className="px-3 py-2.5 text-slate-700">{s.sector}</td>
                    <td className="px-3 py-2.5 text-slate-600">{s.subSector}</td>
                    <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">{s.mc}</td>

                    {tab === 'trending' && (
                      <>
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
                          {formatINR(latest.ema21)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-num">
                          {formatINR(latest.emaSlow)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-num font-bold text-emerald-600">
                          {latest.volRatio.toFixed(1)}x
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-num text-slate-700">
                          {latest.adxVal.toFixed(1)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-num text-slate-700">
                          {latest.rsiVal.toFixed(1)}
                        </td>
                      </>
                    )}

                    {tab === 'price_shockers' && (
                      <>
                        <td className="px-3 py-2.5 text-center">
                          <SignalBadge buyTier={latest.buyTier} sellTier={latest.sellTier} />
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
                        <td className="px-3 py-2.5 text-center whitespace-nowrap">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold mr-1 ${
                              latest.psarDir === 1
                                ? 'bg-blue-100 text-blue-700'
                                : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {latest.psarDir === 1 ? 'PSAR ▲' : 'PSAR ▼'}
                          </span>
                          {latest.dcBreakUp && (
                            <span className="px-1.5 py-0.5 rounded bg-orange-500 text-white text-[10px] font-bold">
                              D
                            </span>
                          )}
                        </td>
                      </>
                    )}

                    {tab === 'volume_shockers' && (
                      <>
                        <td className="px-3 py-2.5 text-right font-mono-num">
                          {formatIndianInt(latest.volume)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-num text-slate-600">
                          {formatIndianInt(latest.avgVol)}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right font-mono-num font-bold ${
                            latest.volRatio > 2 ? 'text-emerald-600' : 'text-slate-600'
                          }`}
                        >
                          {latest.volRatio.toFixed(1)}x
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <SignalBadge buyTier={latest.buyTier} sellTier={latest.sellTier} />
                        </td>
                      </>
                    )}

                    {tab === 'relative_performance' && (
                      <>
                        <td className="px-3 py-2.5 text-center">
                          <SignalBadge buyTier={latest.buyTier} sellTier={latest.sellTier} />
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-num">
                          {latest.adxVal.toFixed(1)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-num">
                          {latest.rsiVal.toFixed(1)}
                        </td>
                        <td
                          title={`Mansfield RS vs Nifty: ${latest.rsScore >= 0 ? '+' : ''}${latest.rsScore.toFixed(2)}%`}
                          className={`px-3 py-2.5 text-right font-mono-num font-bold ${
                            100 + latest.rsScore > 100 ? 'text-emerald-600' : 'text-red-600'
                          }`}
                        >
                          {(100 + latest.rsScore).toFixed(2)}%
                        </td>
                      </>
                    )}

                    {tab === 'squeeze_breakouts' && (
                      <>
                        <td className="px-3 py-2.5 text-center">
                          <SignalBadge buyTier={latest.buyTier} sellTier={latest.sellTier} />
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          {latest.sqzOn ? (
                            <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[11px] font-bold">
                              SQZ ON
                            </span>
                          ) : (
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                latest.sqzVal >= 0
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : 'bg-red-100 text-red-700'
                              }`}
                            >
                              FIRED {latest.sqzVal >= 0 ? '▲' : '▼'}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          {latest.dcBreakUp ? (
                            <span className="px-2 py-0.5 rounded bg-orange-500 text-white text-[11px] font-bold">
                              D BREAKOUT
                            </span>
                          ) : latest.dcBreakDown ? (
                            <span className="px-2 py-0.5 rounded bg-red-600 text-white text-[11px] font-bold">
                              D BREAKDOWN
                            </span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                              latest.psarFlip
                                ? 'bg-indigo-600 text-white'
                                : latest.psarDir === 1
                                ? 'bg-blue-50 text-blue-700'
                                : 'bg-red-50 text-red-700'
                            }`}
                          >
                            {latest.psarFlip
                              ? latest.psarDir === 1
                                ? 'NEW BULL FLIP'
                                : 'NEW BEAR FLIP'
                              : latest.psarDir === 1
                              ? 'BULL'
                              : 'BEAR'}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-num">
                          {latest.adxVal.toFixed(1)}
                        </td>
                      </>
                    )}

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

              {filteredAndSorted.length === 0 && (
                <tr>
                  <td colSpan={12} className="px-4 py-10 text-center text-slate-400 text-xs">
                    {tab === 'trending'
                      ? `No NSE stocks matched CMP > EMA 21 > EMA 50 and Volume > 4.0x Avg on ${formatShortDate(asOfDate)} (${tf === 'D' ? 'Day' : tf === 'W' ? 'Week' : 'Month'}).`
                      : tab === 'volume_shockers'
                      ? `No tracked stocks had > 2.0x average volume on ${formatShortDate(asOfDate)} (${tf === 'D' ? 'Day' : tf === 'W' ? 'Week' : 'Month'}).`
                      : tab === 'price_shockers'
                      ? `No tracked stocks gained more than ${tf === 'D' ? '4%' : tf === 'W' ? '12.5%' : '25%'} on ${formatShortDate(asOfDate)} (${tf === 'D' ? 'Day' : tf === 'W' ? 'Week' : 'Month'}).`
                      : tab === 'relative_performance'
                      ? `No tracked stocks had RS% > 100% on ${formatShortDate(asOfDate)} (${rpHorizon === 'SHORT' ? 'Short Term' : 'Long Term'}).`
                      : 'No stocks matched the selected Day/Week/Month filter criteria.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {!showAllRows && filteredAndSorted.length > 200 && (
          <div className="p-3 border-t border-slate-100 text-center bg-slate-50/50">
            <button
              type="button"
              onClick={() => setShowAllRows(true)}
              className="px-4 py-1.5 rounded-lg border border-[#084b83] text-xs font-semibold text-[#084b83] hover:bg-blue-50 cursor-pointer"
            >
              Show all {filteredAndSorted.length} matching stocks (showing top 200)
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
