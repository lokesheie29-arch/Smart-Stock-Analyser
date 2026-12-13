import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Plus,
  Star,
  Trash2,
  XCircle,
  Zap,
} from 'lucide-react';
import { AnalyzedStock, StockAlertItem, Timeframe } from '@shared/types';
import { formatINR } from '../utils/formatters';
import { SignalBadge } from './SignalBadge';
import { SymbolCell } from './SymbolCell';

interface StockAlertsModuleProps {
  stocks: AnalyzedStock[];
  alerts: StockAlertItem[];
  onAddAlert: (alert: StockAlertItem) => void;
  onDeleteAlert: (id: string) => void;
  onDeleteExpired: () => void;
  onSelectSymbol: (symbol: string) => void;
}

const STRATEGIES = [
  'B1 Early Buy Alert',
  'B2 Strong Buy Alert',
  'B3 Breakout Buy Alert',
  'S1 Early Sell Alert',
  'S2 Strong Sell Alert',
  'S3 Breakdown Sell Alert',
  'Donchian Breakout (D)',
  'Squeeze Fire Bullish',
  'PSAR Bull Start Flip',
  'Price Target / Stop Loss',
];

export const StockAlertsModule: React.FC<StockAlertsModuleProps> = ({
  stocks,
  alerts,
  onAddAlert,
  onDeleteAlert,
  onDeleteExpired,
  onSelectSymbol,
}) => {
  const [alertName, setAlertName] = useState('');
  const [symbol, setSymbol] = useState(stocks[0]?.symbol ?? '');
  const [tf, setTf] = useState<Timeframe>('D');
  const [expiryDate, setExpiryDate] = useState('2026-12-31');
  const [slPct, setSlPct] = useState('5');
  const [ptPct, setPtPct] = useState('15');
  const [strategy, setStrategy] = useState(STRATEGIES[2]);
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Triggered' | 'Expired'>(
    'All'
  );

  const selectedStock = useMemo(
    () => stocks.find((s) => s.symbol === symbol) ?? stocks[0],
    [stocks, symbol]
  );

  const cmp = selectedStock?.cmp ?? 0;
  const slNum = parseFloat(slPct) || 0;
  const ptNum = parseFloat(ptPct) || 0;
  const slPrice = cmp > 0 ? Number((cmp * (1 - slNum / 100)).toFixed(2)) : 0;
  const exitPrice = cmp > 0 ? Number((cmp * (1 + ptNum / 100)).toFixed(2)) : 0;

  // Live evaluation of alert statuses against current stock snapshot
  const evaluatedAlerts = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return alerts.map((a) => {
      const st = stocks.find((s) => s.symbol === a.symbol);
      const currentCmp = st?.cmp ?? a.currentCmp;
      let status: StockAlertItem['status'] = a.status;
      let triggeredReason = a.triggeredReason;

      if (a.expiryDate < today && status !== 'Triggered') {
        status = 'Expired';
      } else if (st) {
        const snap = st.mtf[a.timeframe].latest;
        if (currentCmp >= a.ptPrice && a.ptPrice > 0) {
          status = 'Triggered';
          triggeredReason = `Profit Target hit (${formatINR(currentCmp)})`;
        } else if (currentCmp <= a.slPrice && a.slPrice > 0) {
          status = 'Triggered';
          triggeredReason = `Stop Loss hit (${formatINR(currentCmp)})`;
        } else if (a.strategy.startsWith('B3') && snap.buyTier === 3) {
          status = 'Triggered';
          triggeredReason = `${a.timeframe}: B3 MAX Buy active`;
        } else if (a.strategy.startsWith('B2') && snap.buyTier >= 2) {
          status = 'Triggered';
          triggeredReason = `${a.timeframe}: B2+ Strong Buy active`;
        } else if (a.strategy.startsWith('B1') && snap.buyTier >= 1) {
          status = 'Triggered';
          triggeredReason = `${a.timeframe}: B1+ Buy active`;
        } else if (a.strategy.startsWith('S3') && snap.sellTier === 3) {
          status = 'Triggered';
          triggeredReason = `${a.timeframe}: S3 MAX Sell active`;
        } else if (a.strategy.startsWith('Donchian') && snap.dcBreakUp) {
          status = 'Triggered';
          triggeredReason = `${a.timeframe}: Donchian 'D' Breakout`;
        } else if (a.strategy.startsWith('PSAR') && snap.psarFlip && snap.psarDir === 1) {
          status = 'Triggered';
          triggeredReason = `${a.timeframe}: PSAR Bull Start`;
        }
      }

      return { ...a, currentCmp, status, triggeredReason };
    });
  }, [alerts, stocks]);

  const counts = useMemo(() => {
    const total = evaluatedAlerts.length;
    const triggered = evaluatedAlerts.filter((a) => a.status === 'Triggered').length;
    const active = evaluatedAlerts.filter((a) => a.status === 'Active').length;
    const expired = evaluatedAlerts.filter((a) => a.status === 'Expired').length;
    return { total, triggered, active, expired };
  }, [evaluatedAlerts]);

  const filteredAlerts = useMemo(() => {
    if (statusFilter === 'All') return evaluatedAlerts;
    return evaluatedAlerts.filter((a) => a.status === statusFilter);
  }, [evaluatedAlerts, statusFilter]);

  // Live transition-based alert feed from PineScript Section 8
  const liveTransitions = useMemo(() => {
    const events: Array<{
      stock: AnalyzedStock;
      tf: Timeframe;
      kind: 'BUY' | 'SELL' | 'DON';
      label: string;
    }> = [];

    for (const s of stocks) {
      for (const t of ['D', 'W', 'M'] as Timeframe[]) {
        const l = s.mtf[t].latest;
        if (l.newBuyTier > 0) {
          events.push({
            stock: s,
            tf: t,
            kind: 'BUY',
            label: `newB${l.newBuyTier} Triggered`,
          });
        } else if (l.newSellTier > 0) {
          events.push({
            stock: s,
            tf: t,
            kind: 'SELL',
            label: `newS${l.newSellTier} Triggered`,
          });
        } else if (l.dcBreakUp) {
          events.push({
            stock: s,
            tf: t,
            kind: 'DON',
            label: "Donchian 'D' Breakout",
          });
        }
      }
    }
    return events.slice(0, 12);
  }, [stocks]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStock) return;
    const item: StockAlertItem = {
      id: `${selectedStock.symbol}-${Date.now()}`,
      alertName: alertName.trim() || `${selectedStock.symbol} ${tf} ${strategy.split(' ')[0]}`,
      symbol: selectedStock.symbol,
      sector: selectedStock.sector,
      subSector: selectedStock.subSector,
      mc: selectedStock.mc,
      cmpAtCreate: cmp,
      currentCmp: cmp,
      expiryDate,
      stopLossPct: slNum,
      profitTargetPct: ptNum,
      exitPrice,
      slPrice,
      ptPrice: exitPrice,
      strategy,
      timeframe: tf,
      status: 'Active',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    onAddAlert(item);
    setAlertName('');
  };

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-slate-900 uppercase tracking-tight">
        Stock Alerts
      </h1>

      {/* 4 KPI Cards matching Freedom Analytics Stock Alerts screenshot */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-amber-200 bg-white p-4 shadow-xs flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-amber-50 flex items-center justify-center text-amber-500">
              <Star className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-700">Total Alerts</div>
              <div className="text-[11px] text-slate-400">All Alerts in System</div>
            </div>
          </div>
          <span className="text-2xl font-extrabold font-mono-num text-amber-500">
            {String(counts.total).padStart(2, '0')}
          </span>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-white p-4 shadow-xs flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-700">Triggered</div>
              <div className="text-[11px] text-slate-400">Alerts Activated</div>
            </div>
          </div>
          <span className="text-2xl font-extrabold font-mono-num text-emerald-600">
            {String(counts.triggered).padStart(2, '0')}
          </span>
        </div>

        <div className="rounded-xl border border-blue-200 bg-white p-4 shadow-xs flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-blue-50 flex items-center justify-center text-[#0b5fa5]">
              <Zap className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-700">Active</div>
              <div className="text-[11px] text-slate-400">Currently Active</div>
            </div>
          </div>
          <span className="text-2xl font-extrabold font-mono-num text-[#0b5fa5]">
            {String(counts.active).padStart(2, '0')}
          </span>
        </div>

        <div className="rounded-xl border border-red-200 bg-white p-4 shadow-xs flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-red-50 flex items-center justify-center text-red-500">
              <XCircle className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-700">Expired</div>
              <div className="text-[11px] text-slate-400">No Longer Active</div>
            </div>
          </div>
          <span className="text-2xl font-extrabold font-mono-num text-red-500">
            {String(counts.expired).padStart(2, '0')}
          </span>
        </div>
      </div>

      {/* Create Stock Alert Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#084b83] flex items-center gap-2">
            <Bell className="h-4 w-4" />
            Create Stock Alert
          </h2>
          <div className="flex items-center gap-2 text-[11px] text-red-500">
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>Evaluated automatically against D / W / M PineScript signals &amp; SL/PT levels.</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            value={alertName}
            onChange={(e) => setAlertName(e.target.value)}
            placeholder="Alert Name"
            className="rounded-md border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:border-[#084b83]"
          />

          <select
            value={symbol}
            onChange={(e) => setSymbol(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-2 text-xs bg-white focus:outline-none focus:border-[#084b83]"
          >
            {stocks.map((s) => (
              <option key={s.symbol} value={s.symbol}>
                {s.symbol} — {s.sector}
              </option>
            ))}
          </select>

          <input
            type="text"
            readOnly
            value={`CMP: ${formatINR(cmp)}`}
            className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono-num text-slate-700"
          />

          <div className="relative">
            <span className="absolute -top-2 left-2 bg-white px-1 text-[10px] text-slate-500">
              Expiry Date
            </span>
            <input
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:border-[#084b83]"
            />
          </div>

          <input
            type="number"
            step="0.5"
            value={slPct}
            onChange={(e) => setSlPct(e.target.value)}
            placeholder="Stop Loss %"
            className="rounded-md border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:border-[#084b83]"
          />

          <input
            type="number"
            step="0.5"
            value={ptPct}
            onChange={(e) => setPtPct(e.target.value)}
            placeholder="Profit Target %"
            className="rounded-md border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:border-[#084b83]"
          />

          <div className="flex gap-2">
            <input
              type="text"
              readOnly
              value={`Exit: ${formatINR(exitPrice)}`}
              className="w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono-num text-slate-700"
            />
            <select
              value={tf}
              onChange={(e) => setTf(e.target.value as Timeframe)}
              className="rounded-md border border-slate-300 px-2.5 py-2 text-xs font-semibold bg-white text-[#084b83]"
            >
              <option value="D">Day</option>
              <option value="W">Week</option>
              <option value="M">Month</option>
            </select>
          </div>

          <div className="flex gap-2">
            <select
              value={strategy}
              onChange={(e) => setStrategy(e.target.value)}
              className="flex-1 rounded-md border border-slate-300 px-2.5 py-2 text-xs bg-white focus:outline-none focus:border-[#084b83]"
            >
              {STRATEGIES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="rounded-md bg-[#084b83] hover:bg-[#063a66] text-white px-4 py-2 text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Alert
            </button>
          </div>
        </div>
      </form>

      {/* Alert List Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="p-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-bold text-[#084b83]">Alert List</h2>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'All' | 'Active' | 'Triggered' | 'Expired')
              }
              className="rounded-md border border-slate-300 px-2.5 py-1 text-xs bg-white"
            >
              <option value="All">All Alerts</option>
              <option value="Active">Active</option>
              <option value="Triggered">Triggered</option>
              <option value="Expired">Expired</option>
            </select>
            <button
              type="button"
              onClick={onDeleteExpired}
              className="rounded-md bg-[#dc2626] hover:bg-red-700 text-white px-3 py-1 text-xs font-semibold cursor-pointer"
            >
              Delete Expired
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[12px] text-left">
            <thead className="bg-[#084b83] text-white uppercase text-[11px]">
              <tr>
                <th className="px-3 py-2.5">#</th>
                <th className="px-3 py-2.5">Symbol</th>
                <th className="px-3 py-2.5">Sector</th>
                <th className="px-3 py-2.5">Alert Name</th>
                <th className="px-3 py-2.5">TF</th>
                <th className="px-3 py-2.5">Expiry</th>
                <th className="px-3 py-2.5">Strategy</th>
                <th className="px-3 py-2.5 text-right">SL (₹)</th>
                <th className="px-3 py-2.5 text-right">SL%</th>
                <th className="px-3 py-2.5 text-right">PT (₹)</th>
                <th className="px-3 py-2.5 text-right">PT%</th>
                <th className="px-3 py-2.5 text-right">CMP</th>
                <th className="px-3 py-2.5 text-center">Status</th>
                <th className="px-3 py-2.5 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredAlerts.map((a, idx) => {
                const st = stocks.find((s) => s.symbol === a.symbol);
                return (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-mono-num text-slate-500">
                      {String(idx + 1).padStart(2, '0')}
                    </td>
                    <td className="px-3 py-2.5">
                      {st ? (
                        <SymbolCell stock={st} onSelect={onSelectSymbol} />
                      ) : (
                        <span className="font-semibold text-[#0b5fa5]">{a.symbol}</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{a.sector}</td>
                    <td className="px-3 py-2.5 font-medium text-slate-800">{a.alertName}</td>
                    <td className="px-3 py-2.5 font-bold text-[#084b83]">{a.timeframe}</td>
                    <td className="px-3 py-2.5 font-mono-num text-slate-600">{a.expiryDate}</td>
                    <td className="px-3 py-2.5 text-slate-700">{a.strategy}</td>
                    <td className="px-3 py-2.5 text-right font-mono-num text-red-600">
                      {formatINR(a.slPrice)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num">-{a.stopLossPct}%</td>
                    <td className="px-3 py-2.5 text-right font-mono-num text-emerald-600">
                      {formatINR(a.ptPrice)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num">+{a.profitTargetPct}%</td>
                    <td className="px-3 py-2.5 text-right font-mono-num font-semibold">
                      {formatINR(a.currentCmp)}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <span
                        title={a.triggeredReason}
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          a.status === 'Triggered'
                            ? 'bg-emerald-100 text-emerald-700'
                            : a.status === 'Expired'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-blue-100 text-[#084b83]'
                        }`}
                      >
                        {a.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => onDeleteAlert(a.id)}
                        className="text-slate-400 hover:text-red-600 cursor-pointer"
                        title="Delete alert"
                      >
                        <Trash2 className="h-4 w-4 mx-auto" />
                      </button>
                    </td>
                  </tr>
                );
              })}

              {filteredAlerts.length === 0 && (
                <tr>
                  <td colSpan={14} className="px-4 py-8 text-center text-xs text-slate-400">
                    No alerts yet. Create a stock alert above or monitor live PineScript transitions below.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Transition-Based Scanner Feed (Section 8 of PineScript) */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-800">
              Live PineScript Transition Alerts (newB1–B3 / newS1–S3 / Donchian &apos;D&apos;)
            </h2>
            <p className="text-[11px] text-slate-500">
              Fresh signal transitions detected on the latest closed Daily, Weekly, or Monthly candle
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {liveTransitions.map((ev, i) => (
            <div
              key={`${ev.stock.symbol}-${ev.tf}-${i}`}
              onClick={() => onSelectSymbol(ev.stock.symbol)}
              className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5 hover:bg-blue-50/40 cursor-pointer"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-xs text-[#0b5fa5]">{ev.stock.symbol}</span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                    {ev.tf === 'D' ? 'DAILY' : ev.tf === 'W' ? 'WEEKLY' : 'MONTHLY'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">{ev.label}</div>
              </div>
              <SignalBadge
                buyTier={ev.stock.mtf[ev.tf].latest.buyTier}
                sellTier={ev.stock.mtf[ev.tf].latest.sellTier}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
