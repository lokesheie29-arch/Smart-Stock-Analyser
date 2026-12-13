import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Info,
  Search,
  Trophy,
  TrendingDown,
} from 'lucide-react';
import { AnalyzedStock, Timeframe } from '@shared/types';
import { formatINR, formatPct } from '../utils/formatters';
import { SignalBadge } from './SignalBadge';
import { SymbolCell } from './SymbolCell';

export interface SectorSummary {
  sector: string;
  count: number;
  cmp: number;
  percentile: number;
  trend: 'UP' | 'DOWN' | 'SIDEWAYS';
  dBullPct: number;
  wBullPct: number;
  mBullPct: number;
  chg1D: number;
  chg1W: number;
  chg1M: number;
  chg3M: number;
  chg6M: number;
  chg1Y: number;
}

export interface SubSectorSummary {
  sector: string;
  subSector: string;
  total: number;
  trackedCount: number;
  trendCount: number;
  dayPct: number;
  weekPct: number;
  monthPct: number;
  prevWeekPct: number;
  rsPct: number;
  strengthBucket: 'Strong' | 'Moderate' | 'Weak';
}

export interface BreadthStats {
  D: { tf: 'D'; buy: number; sell: number; neutral: number; squeezeOn: number; donBreak: number; bullPct: number };
  W: { tf: 'W'; buy: number; sell: number; neutral: number; squeezeOn: number; donBreak: number; bullPct: number };
  M: { tf: 'M'; buy: number; sell: number; neutral: number; squeezeOn: number; donBreak: number; bullPct: number };
  totalStocks: number;
}

interface OutlookModuleProps {
  indices: AnalyzedStock[];
  sectors: SectorSummary[];
  subSectors: SubSectorSummary[];
  breadth: BreadthStats;
  totalNseListed?: number;
  onSelectSymbol: (symbol: string) => void;
  onDrillToSector: (sector: string, subSector?: string) => void;
}

type OutlookTab = 'market' | 'sector' | 'subsector';

function Sparkline({ positive }: { positive: boolean }) {
  const path = positive
    ? 'M0 24 C 16 26, 26 20, 42 22 C 56 24, 68 15, 84 12 C 96 9, 108 6, 120 4'
    : 'M0 6 C 18 8, 30 14, 48 16 C 64 18, 84 22, 102 24 C 110 25, 115 26, 120 27';
  const fillPath = `${path} L 120 30 L 0 30 Z`;
  const stroke = positive ? '#16a34a' : '#dc2626';
  const fill = positive ? 'rgba(22,163,74,0.12)' : 'rgba(220,38,38,0.12)';

  return (
    <svg viewBox="0 0 120 30" className="w-28 h-9 overflow-visible">
      <path d={fillPath} fill={fill} />
      <path d={path} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function heatPillClass(pct: number): string {
  if (pct >= 50) return 'bg-[#22c55e] text-white';
  if (pct >= 21) return 'bg-[#facc15] text-slate-900';
  return 'bg-[#f97316] text-white';
}

export const OutlookModule: React.FC<OutlookModuleProps> = ({
  indices,
  sectors,
  subSectors,
  breadth,
  totalNseListed,
  onSelectSymbol,
  onDrillToSector,
}) => {
  const [tab, setTab] = useState<OutlookTab>('market');
  const [sectorQuery, setSectorQuery] = useState('');
  const [subQuery, setSubQuery] = useState('');
  const [subFilter, setSubFilter] = useState<'All' | 'Strong' | 'Moderate' | 'Weak'>('All');
  const [perfTab, setPerfTab] = useState<'best' | 'worst'>('best');
  const [perfTf, setPerfTf] = useState<Timeframe>('W');

  const filteredSectors = useMemo(() => {
    const q = sectorQuery.trim().toLowerCase();
    if (!q) return sectors;
    return sectors.filter((s) => s.sector.toLowerCase().includes(q));
  }, [sectors, sectorQuery]);

  const groupedSubSectors = useMemo(() => {
    const q = subQuery.trim().toLowerCase();
    const list = subSectors.filter((item) => {
      if (subFilter !== 'All' && item.strengthBucket !== subFilter) return false;
      if (
        q &&
        !item.subSector.toLowerCase().includes(q) &&
        !item.sector.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    const groups = new Map<string, SubSectorSummary[]>();
    for (const item of list) {
      const arr = groups.get(item.sector) ?? [];
      arr.push(item);
      groups.set(item.sector, arr);
    }
    return Array.from(groups.entries());
  }, [subSectors, subQuery, subFilter]);

  const subPerformers = useMemo(() => {
    const getVal = (s: SubSectorSummary) =>
      perfTf === 'D' ? s.dayPct : perfTf === 'W' ? s.weekPct : s.monthPct;
    const sorted = [...subSectors].sort((a, b) =>
      perfTab === 'best' ? getVal(b) - getVal(a) : getVal(a) - getVal(b)
    );
    return sorted
      .filter((s) => (perfTab === 'best' ? getVal(s) >= 50 : getVal(s) <= 20))
      .slice(0, 7)
      .map((s) => ({ ...s, activePct: getVal(s) }));
  }, [subSectors, perfTab, perfTf]);

  return (
    <div className="space-y-4">
      {/* Top Tab Strip matching Freedom Analytics Outlook */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs">
        <div className="grid grid-cols-3 border-b border-slate-200 text-[13px] font-semibold">
          <button
            type="button"
            onClick={() => setTab('market')}
            className={`py-3.5 text-center transition-colors border-b-2 cursor-pointer ${
              tab === 'market'
                ? 'border-[#084b83] text-[#084b83]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Market Outlook
          </button>
          <button
            type="button"
            onClick={() => setTab('sector')}
            className={`py-3.5 text-center transition-colors border-b-2 cursor-pointer ${
              tab === 'sector'
                ? 'border-[#084b83] text-[#084b83]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Sector Outlook
          </button>
          <button
            type="button"
            onClick={() => setTab('subsector')}
            className={`py-3.5 text-center transition-colors border-b-2 flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'subsector'
                ? 'border-[#084b83] text-[#084b83]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>Sub Sector Outlook</span>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#f97316] text-white">
              MTF
            </span>
          </button>
        </div>

        {/* ============================================================
            TAB 1: MARKET OUTLOOK
           ============================================================ */}
        {tab === 'market' && (
          <div className="p-4 space-y-5">
            {/* Benchmark Index Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {indices.map((idx) => {
                const isUp = idx.mtf.D.latest.psarDir === 1;
                return (
                  <div
                    key={idx.symbol}
                    onClick={() => onSelectSymbol(idx.symbol)}
                    className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs hover:border-[#0b5fa5]/50 hover:shadow-sm transition-all cursor-pointer flex items-center justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[14px] text-slate-800">{idx.name}</span>
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            isUp
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-red-50 text-red-700'
                          }`}
                        >
                          {isUp ? '(UPTREND)' : '(DOWNTREND)'}
                        </span>
                      </div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-lg font-extrabold font-mono-num text-slate-900">
                          {Math.round(idx.cmp).toLocaleString('en-IN')}
                        </span>
                        <span
                          className={`text-xs font-semibold font-mono-num ${
                            idx.chg1D >= 0 ? 'text-emerald-600' : 'text-red-600'
                          }`}
                        >
                          {formatPct(idx.chg1D)}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-2">
                        <span className="font-semibold text-slate-700">
                          {idx.percentile}% Percentile
                        </span>
                        <span>|</span>
                        <span>PE {idx.pe ?? 22}</span>
                        <span>|</span>
                        <span className="font-semibold text-[#084b83]">
                          D:{idx.mtf.D.shortSignal} W:{idx.mtf.W.shortSignal} M:{idx.mtf.M.shortSignal}
                        </span>
                      </div>
                    </div>
                    <Sparkline positive={idx.chg1D >= 0 || isUp} />
                  </div>
                );
              })}
            </div>

            {/* MTF Signal Breadth Bar Cards (echoing FII / DII Cash bar cards) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-800">
                      MTF Signal Breadth (Day · Week · Month)
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Bullish (B1–B3) vs Bearish (S1–S3) across {breadth.totalStocks} NSE Stocks
                    </p>
                  </div>
                  <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded">
                    D: {breadth.D.bullPct}% Bullish
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-3 items-end h-28 pt-2">
                  {[breadth.D, breadth.W, breadth.M].map((b) => {
                    const max = Math.max(1, breadth.totalStocks);
                    const buyH = Math.max(8, Math.round((b.buy / max) * 84));
                    const sellH = Math.max(6, Math.round((b.sell / max) * 84));
                    return (
                      <div key={b.tf} className="flex flex-col items-center gap-1.5">
                        <div className="flex items-end gap-2 h-22">
                          <div className="flex flex-col items-center">
                            <span className="text-[10px] font-bold text-emerald-700 mb-0.5">
                              {b.buy}
                            </span>
                            <div
                              style={{ height: `${buyH}px` }}
                              className="w-7 rounded-t bg-[#65a30d]"
                              title={`Bullish: ${b.buy}`}
                            />
                          </div>
                          <div className="flex flex-col items-center">
                            <span className="text-[10px] font-bold text-red-600 mb-0.5">
                              {b.sell}
                            </span>
                            <div
                              style={{ height: `${sellH}px` }}
                              className="w-7 rounded-t bg-[#f87171]"
                              title={`Bearish: ${b.sell}`}
                            />
                          </div>
                        </div>
                        <span className="text-[11px] font-bold text-slate-600">
                          {b.tf === 'D' ? 'DAILY' : b.tf === 'W' ? 'WEEKLY' : 'MONTHLY'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-800">
                      Squeeze & Donchian Breakouts (D · W · M)
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      LazyBear Squeeze ON setups & Donchian (20) Upper Breakouts (`D`)
                    </p>
                  </div>
                  <span className="text-xs font-bold text-[#084b83] bg-blue-50 px-2 py-1 rounded">
                    D Breakouts: {breadth.D.donBreak}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-3 items-end h-28 pt-2">
                  {[breadth.D, breadth.W, breadth.M].map((b) => {
                    const max = Math.max(1, breadth.totalStocks);
                    const sqzH = Math.max(8, Math.round((b.squeezeOn / max) * 84));
                    const donH = Math.max(8, Math.round((b.donBreak / max) * 84));
                    return (
                      <div key={b.tf} className="flex flex-col items-center gap-1.5">
                        <div className="flex items-end gap-2 h-22">
                          <div className="flex flex-col items-center">
                            <span className="text-[10px] font-bold text-amber-600 mb-0.5">
                              {b.squeezeOn}
                            </span>
                            <div
                              style={{ height: `${sqzH}px` }}
                              className="w-7 rounded-t bg-[#f59e0b]"
                              title={`Squeeze ON: ${b.squeezeOn}`}
                            />
                          </div>
                          <div className="flex flex-col items-center">
                            <span className="text-[10px] font-bold text-[#0b5fa5] mb-0.5">
                              {b.donBreak}
                            </span>
                            <div
                              style={{ height: `${donH}px` }}
                              className="w-7 rounded-t bg-[#0b5fa5]"
                              title={`Donchian Breakouts: ${b.donBreak}`}
                            />
                          </div>
                        </div>
                        <span className="text-[11px] font-bold text-slate-600">
                          {b.tf === 'D' ? 'DAILY' : b.tf === 'W' ? 'WEEKLY' : 'MONTHLY'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Index Performance + MTF Table */}
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-[12px] text-left">
                <thead className="bg-[#084b83] text-white uppercase text-[11px]">
                  <tr>
                    <th className="px-3 py-2.5">#</th>
                    <th className="px-3 py-2.5">Index</th>
                    <th className="px-3 py-2.5">Trend</th>
                    <th className="px-3 py-2.5">Day / Week / Month</th>
                    <th className="px-3 py-2.5 text-right">CMP</th>
                    <th className="px-3 py-2.5">Percentile</th>
                    <th className="px-3 py-2.5 text-right">1D</th>
                    <th className="px-3 py-2.5 text-right">1W</th>
                    <th className="px-3 py-2.5 text-right">1M</th>
                    <th className="px-3 py-2.5 text-right">3M</th>
                    <th className="px-3 py-2.5 text-right">6M</th>
                    <th className="px-3 py-2.5 text-right">1Y</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {indices.map((idx, i) => {
                    const pctColor =
                      idx.percentile >= 50 ? 'bg-[#63b995]' : 'bg-[#ef7d7d]';
                    return (
                      <tr key={idx.symbol} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 text-slate-500 font-mono-num">
                          {String(i + 1).padStart(2, '0')}
                        </td>
                        <td className="px-3 py-2.5">
                          <SymbolCell stock={idx} onSelect={onSelectSymbol} />
                        </td>
                        <td className="px-3 py-2.5">
                          {idx.mtf.D.latest.psarDir === 1 ? (
                            <ArrowUpRight className="h-4 w-4 text-emerald-600" />
                          ) : (
                            <ArrowDownRight className="h-4 w-4 text-red-600" />
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-1">
                            <SignalBadge
                              buyTier={idx.mtf.D.latest.buyTier}
                              sellTier={idx.mtf.D.latest.sellTier}
                              compact
                            />
                            <SignalBadge
                              buyTier={idx.mtf.W.latest.buyTier}
                              sellTier={idx.mtf.W.latest.sellTier}
                              compact
                            />
                            <SignalBadge
                              buyTier={idx.mtf.M.latest.buyTier}
                              sellTier={idx.mtf.M.latest.sellTier}
                              compact
                            />
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-num font-semibold">
                          {formatINR(idx.cmp)}
                        </td>
                        <td className="px-3 py-2.5 min-w-[130px]">
                          <div className="w-full h-4 rounded bg-slate-100 overflow-hidden relative border border-slate-200">
                            <div
                              style={{ width: `${idx.percentile}%` }}
                              className={`h-full ${pctColor}`}
                            />
                            <span className="absolute inset-y-0 left-1.5 flex items-center text-[10px] font-bold text-slate-900">
                              {idx.percentile}%
                            </span>
                          </div>
                        </td>
                        {[idx.chg1D, idx.chg1W, idx.chg1M, idx.chg3M, idx.chg6M, idx.chg1Y].map(
                          (v, k) => (
                            <td
                              key={k}
                              className={`px-3 py-2.5 text-right font-mono-num font-medium ${
                                v >= 0 ? 'text-emerald-600' : 'text-red-600'
                              }`}
                            >
                              {formatPct(v)}
                            </td>
                          )
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ============================================================
            TAB 2: SECTOR OUTLOOK
           ============================================================ */}
        {tab === 'sector' && (
          <div className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-500 flex items-center gap-1.5">
                <Info className="h-3.5 w-3.5 text-[#f97316]" />
                Click any sector row to open its stocks in the Day/Week/Month Screener.
              </div>
              <div className="relative w-64">
                <input
                  type="text"
                  value={sectorQuery}
                  onChange={(e) => setSectorQuery(e.target.value)}
                  placeholder="Search with Sector"
                  className="w-full rounded-lg border border-slate-300 bg-white pl-3 pr-9 py-1.5 text-xs focus:outline-none focus:border-[#084b83]"
                />
                <Search className="h-3.5 w-3.5 text-slate-400 absolute right-3 top-2" />
              </div>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-[12px] text-left">
                <thead className="bg-[#084b83] text-white uppercase text-[11px]">
                  <tr>
                    <th className="px-3 py-2.5">#</th>
                    <th className="px-3 py-2.5">Sector</th>
                    <th className="px-3 py-2.5">Trend</th>
                    <th className="px-3 py-2.5 text-center">D / W / M Bull%</th>
                    <th className="px-3 py-2.5 text-right">Avg CMP</th>
                    <th className="px-3 py-2.5">Percentile</th>
                    <th className="px-3 py-2.5 text-right">1D</th>
                    <th className="px-3 py-2.5 text-right">1W</th>
                    <th className="px-3 py-2.5 text-right">1M</th>
                    <th className="px-3 py-2.5 text-right">3M</th>
                    <th className="px-3 py-2.5 text-right">6M</th>
                    <th className="px-3 py-2.5 text-right">1Y</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredSectors.map((sec, i) => (
                    <tr
                      key={sec.sector}
                      onClick={() => onDrillToSector(sec.sector)}
                      className="hover:bg-blue-50/40 cursor-pointer"
                    >
                      <td className="px-3 py-2.5 text-slate-500 font-mono-num">
                        {String(i + 1).padStart(2, '0')}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-[#0b5fa5]">
                        {sec.sector.toUpperCase()}{' '}
                        <span className="text-[10px] text-slate-400 font-normal">
                          ({sec.count})
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        {sec.trend === 'UP' ? (
                          <ArrowUpRight className="h-4 w-4 text-emerald-600" />
                        ) : sec.trend === 'DOWN' ? (
                          <ArrowDownRight className="h-4 w-4 text-red-600" />
                        ) : (
                          <ArrowRight className="h-4 w-4 text-blue-500" />
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono-num text-[11px]">
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                          {sec.dBullPct}% · {sec.wBullPct}% · {sec.mBullPct}%
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono-num">
                        {formatINR(sec.cmp)}
                      </td>
                      <td className="px-3 py-2.5 min-w-[130px]">
                        <div className="w-full h-4 rounded bg-slate-100 overflow-hidden relative border border-slate-200">
                          <div
                            style={{ width: `${sec.percentile}%` }}
                            className={`h-full ${
                              sec.percentile >= 50 ? 'bg-[#63b995]' : 'bg-[#ef7d7d]'
                            }`}
                          />
                          <span className="absolute inset-y-0 left-1.5 flex items-center text-[10px] font-bold text-slate-900">
                            {sec.percentile}%
                          </span>
                        </div>
                      </td>
                      {[sec.chg1D, sec.chg1W, sec.chg1M, sec.chg3M, sec.chg6M, sec.chg1Y].map(
                        (v, k) => (
                          <td
                            key={k}
                            className={`px-3 py-2.5 text-right font-mono-num font-medium ${
                              v >= 0 ? 'text-emerald-600' : 'text-red-600'
                            }`}
                          >
                            {formatPct(v)}
                          </td>
                        )
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ============================================================
            TAB 3: SUB SECTOR OUTLOOK (Heatmap + Best/Worst Card)
           ============================================================ */}
        {tab === 'subsector' && (
          <div className="p-4 space-y-4">
            {/* Search + Filter Pills + Scale Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-64">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={subQuery}
                    onChange={(e) => setSubQuery(e.target.value)}
                    placeholder="Search"
                    className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-[#084b83]"
                  />
                </div>
                {(['All', 'Strong', 'Moderate', 'Weak'] as const).map((bucket) => (
                  <button
                    key={bucket}
                    type="button"
                    onClick={() => setSubFilter(bucket)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                      subFilter === bucket
                        ? 'bg-[#084b83] text-white border-[#084b83]'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {bucket}
                  </button>
                ))}
                <span className="text-[11px] font-semibold text-slate-500 ml-1">
                  {subSectors.length} Sub-Sectors · {(totalNseListed ?? 2756).toLocaleString('en-IN')} NSE Listed Stocks
                </span>
              </div>

              <div className="w-64">
                <div className="h-1.5 rounded-full bg-gradient-to-r from-[#f97316] via-[#facc15] to-[#22c55e]" />
                <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                  <span>Weak (0-20)</span>
                  <span>Moderate (21-49)</span>
                  <span>Strong (50-100)</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
              {/* Main Sub-Sector Heatmap Table */}
              <div className="xl:col-span-8 overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-[12px] text-left">
                  <thead className="bg-[#084b83] text-white uppercase text-[11px]">
                    <tr>
                      <th className="px-3 py-2.5">Sub Sector</th>
                      <th className="px-3 py-2.5 text-center">All</th>
                      <th className="px-3 py-2.5 text-center">Trend</th>
                      <th className="px-2 py-2.5 text-center">Day</th>
                      <th className="px-2 py-2.5 text-center">Week</th>
                      <th className="px-2 py-2.5 text-center">Month</th>
                      <th className="px-2 py-2.5 text-center">RS %</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-slate-100">
                    {groupedSubSectors.map(([sector, items]) => (
                      <React.Fragment key={sector}>
                        <tr className="bg-slate-50">
                          <td
                            colSpan={7}
                            className="px-3 py-1.5 text-[11px] font-bold text-slate-700"
                          >
                            {sector}
                          </td>
                        </tr>
                        {items.map((item) => (
                          <tr
                            key={`${item.sector}-${item.subSector}`}
                            onClick={() => onDrillToSector(item.sector, item.subSector)}
                            className="hover:bg-blue-50/40 cursor-pointer"
                          >
                            <td className="px-3 py-2 text-slate-700 font-medium">
                              {item.subSector}
                            </td>
                            <td
                              className="px-3 py-2 text-center font-semibold text-[#0b5fa5]"
                              title={`${item.total} NSE listed stocks (${item.trackedCount} tracked in MTF scanner)`}
                            >
                              {item.total}
                            </td>
                            <td className="px-3 py-2 text-center font-semibold text-[#f97316]">
                              {item.trendCount}
                            </td>
                            {[item.dayPct, item.weekPct, item.monthPct, item.rsPct].map(
                              (val, idx) => (
                                <td key={idx} className="px-1.5 py-1.5 text-center">
                                  <span
                                    className={`inline-block w-full min-w-[54px] py-1 rounded text-[11px] font-bold font-mono-num ${heatPillClass(
                                      val
                                    )}`}
                                  >
                                    {val}%
                                  </span>
                                </td>
                              )
                            )}
                          </tr>
                        ))}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Right Panel: Best Performers / Worst Performers */}
              <div className="xl:col-span-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
                <div className="flex items-center justify-center gap-1 bg-slate-100 p-1 rounded-full">
                  <button
                    type="button"
                    onClick={() => setPerfTab('best')}
                    className={`flex-1 py-1.5 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                      perfTab === 'best'
                        ? 'bg-[#084b83] text-white shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    <Trophy className="h-3.5 w-3.5" />
                    Best Performers
                  </button>
                  <button
                    type="button"
                    onClick={() => setPerfTab('worst')}
                    className={`flex-1 py-1.5 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                      perfTab === 'worst'
                        ? 'bg-[#084b83] text-white shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    <TrendingDown className="h-3.5 w-3.5" />
                    Worst Performers
                  </button>
                </div>

                {/* Day / Week / Month Timeframe Selector */}
                <div className="flex justify-center gap-1">
                  {(['D', 'W', 'M'] as Timeframe[]).map((tf) => (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => setPerfTf(tf)}
                      className={`px-3 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                        perfTf === tf
                          ? 'bg-[#084b83] text-white border-[#084b83]'
                          : 'bg-white text-[#084b83] border-slate-200'
                      }`}
                    >
                      {tf === 'D' ? 'Day' : tf === 'W' ? 'Week' : 'Month'}
                    </button>
                  ))}
                </div>

                <div
                  className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                    perfTab === 'best'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-orange-50 text-orange-700'
                  }`}
                >
                  {perfTab === 'best' ? 'Strongest' : 'Weakest'} Subsectors ({perfTf === 'D' ? 'Day' : perfTf === 'W' ? 'Week' : 'Month'} MTF Bull%)
                </div>

                {subPerformers.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-200 py-10 text-center space-y-2">
                    <Trophy className="h-8 w-8 mx-auto text-amber-400" />
                    <div className="text-xs text-slate-500">
                      No sub sectors matched threshold
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {subPerformers.map((s) => (
                      <div
                        key={`${s.sector}-${s.subSector}`}
                        onClick={() => onDrillToSector(s.sector, s.subSector)}
                        className="flex items-center justify-between rounded-lg border border-slate-100 p-2.5 hover:bg-slate-50 cursor-pointer"
                      >
                        <div>
                          <div className="text-xs font-semibold text-slate-800">
                            {s.subSector}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {s.sector} · {s.total} stocks
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded text-xs font-bold font-mono-num ${heatPillClass(
                            s.activePct
                          )}`}
                        >
                          {s.activePct}%
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
