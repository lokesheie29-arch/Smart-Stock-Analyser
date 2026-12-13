import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Clock, Loader2, RefreshCw } from 'lucide-react';
import {
  AnalyzedStock,
  DEFAULT_STRATEGY_PARAMS,
  StockAlertItem,
  StrategyParams,
  Timeframe,
} from '@shared/types';
import { NavPage, Sidebar } from './components/Sidebar';
import { OverviewModule } from './components/OverviewModule';
import {
  BreadthStats,
  OutlookModule,
  SectorSummary,
  SubSectorSummary,
} from './components/OutlookModule';
import { LongTermModule } from './components/LongTermModule';
import { ScreensModule } from './components/ScreensModule';
import { TrendReversalModule } from './components/TrendReversalModule';
import { AiAnalystModule } from './components/AiAnalystModule';
import { StockAlertsModule } from './components/StockAlertsModule';
import { StrategyParamsModule } from './components/StrategyParamsModule';
import { CalculatorsModule, HelpGuideModule } from './components/ResourcesModule';
import { StockDetailModal } from './components/StockDetailModal';

interface ScreenerResponse {
  asOfDate: string;
  availableDates: string[];
  totalNseListed: number;
  liveCount: number;
  totalStocks: number;
  breadth: BreadthStats;
  indices: AnalyzedStock[];
  sectors: SectorSummary[];
  subSectors: SubSectorSummary[];
  stocks: AnalyzedStock[];
}

interface SchedulerState {
  enabled: boolean;
  scheduleLabel: string;
  nextRunAt: string | null;
  lastRunAt: string | null;
  lastSuccessAt: string | null;
  latestNseDate: string | null;
  lastStatus: 'idle' | 'running' | 'success' | 'error';
  lastSummary: string;
  totalSyncedDates: number;
}

const ALERTS_STORAGE_KEY = 'lokesh_mtf_alerts_v1';

export function App() {
  const [activePage, setActivePage] = useState<NavPage>('screens');
  const [data, setData] = useState<ScreenerResponse | null>(null);
  const [params, setParams] = useState<StrategyParams>(DEFAULT_STRATEGY_PARAMS);
  const [asOfDate, setAsOfDate] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [syncingLive, setSyncingLive] = useState<boolean>(false);
  const [syncMessage, setSyncMessage] = useState<string>('');
  const [scheduler, setScheduler] = useState<SchedulerState | null>(null);
  const prevSchedStatusRef = useRef<string>('idle');
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);
  const [sectorFilter, setSectorFilter] = useState<string>('');
  const [subSectorFilter, setSubSectorFilter] = useState<string>('');

  const [alerts, setAlerts] = useState<StockAlertItem[]>(() => {
    try {
      const saved = localStorage.getItem(ALERTS_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as StockAlertItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(alerts));
  }, [alerts]);

  const fetchScreener = useCallback(
    async (nextParams: StrategyParams, nextDate?: string) => {
      setLoading(true);
      try {
        const effectiveDate = nextDate !== undefined ? nextDate : asOfDate;
        const res = await fetch('/api/screener/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            params: nextParams,
            asOfDate: effectiveDate || undefined,
          }),
        });
        const json = (await res.json()) as ScreenerResponse;
        setData(json);
        if (json.asOfDate && (!effectiveDate || !nextDate)) {
          setAsOfDate(json.asOfDate);
        }
      } finally {
        setLoading(false);
      }
    },
    [asOfDate]
  );

  const fetchSchedulerStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/scheduler/status');
      if (!res.ok) return;
      const st = (await res.json()) as SchedulerState;
      const prev = prevSchedStatusRef.current;
      prevSchedStatusRef.current = st.lastStatus;
      setScheduler(st);
      if (prev === 'running' && st.lastStatus === 'success') {
        setSyncMessage(st.lastSummary);
        void fetchScreener(params, '');
      }
    } catch {
      // ignore polling errors
    }
  }, [fetchScreener, params]);

  useEffect(() => {
    fetchScreener(params, '');
    void fetchSchedulerStatus();
    const id = setInterval(() => {
      void fetchSchedulerStatus();
    }, 8000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDateChange = (nextDate: string) => {
    setAsOfDate(nextDate);
    fetchScreener(params, nextDate);
  };

  const handleApplyParams = (nextParams: StrategyParams) => {
    setParams(nextParams);
    fetchScreener(nextParams, asOfDate);
  };

  const handleSyncLive = async () => {
    setSyncingLive(true);
    setSyncMessage('Connecting to nseindia.com...');
    try {
      const res = await fetch('/api/refresh-nse', { method: 'POST' });
      const json = (await res.json()) as {
        ok: boolean;
        scheduler?: SchedulerState;
        snapshot: ScreenerResponse;
      };
      if (json.snapshot) {
        setData(json.snapshot);
        setAsOfDate(json.snapshot.asOfDate);
      }
      if (json.scheduler) {
        setScheduler(json.scheduler);
        setSyncMessage(json.scheduler.lastSummary);
      }
    } catch {
      setSyncMessage('NSE sync failed — continuing with cached data');
    } finally {
      setSyncingLive(false);
    }
  };

  const handleToggleScheduler = async () => {
    if (!scheduler) return;
    try {
      const res = await fetch('/api/scheduler/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !scheduler.enabled }),
      });
      if (res.ok) {
        const next = (await res.json()) as SchedulerState;
        setScheduler(next);
      }
    } catch {
      // ignore
    }
  };

  const handleAddCustomTicker = async (symbol: string) => {
    const res = await fetch('/api/stock/custom', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbol }),
    });
    if (res.ok) {
      await fetchScreener(params, asOfDate);
      const clean = symbol.trim().toUpperCase().replace(/\.NS$|\.BO$/i, '');
      setSelectedSymbol(clean);
    }
  };

  const handleQuickCreateAlert = (stock: AnalyzedStock, tf: Timeframe) => {
    const slPrice = Number((stock.cmp * 0.95).toFixed(2));
    const ptPrice = Number((stock.cmp * 1.15).toFixed(2));
    const sig = stock.mtf[tf].shortSignal;
    const item: StockAlertItem = {
      id: `${stock.symbol}-${Date.now()}`,
      alertName: `${stock.symbol} ${tf} (${sig === '-' ? 'Breakout' : sig})`,
      symbol: stock.symbol,
      sector: stock.sector,
      subSector: stock.subSector,
      mc: stock.mc,
      cmpAtCreate: stock.cmp,
      currentCmp: stock.cmp,
      expiryDate: '2026-12-31',
      stopLossPct: 5,
      profitTargetPct: 15,
      exitPrice: ptPrice,
      slPrice,
      ptPrice,
      strategy:
        stock.mtf[tf].latest.buyTier === 3
          ? 'B3 Breakout Buy Alert'
          : stock.mtf[tf].latest.buyTier === 2
          ? 'B2 Strong Buy Alert'
          : 'B1 Early Buy Alert',
      timeframe: tf,
      status: 'Active',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setAlerts((prev) => [item, ...prev]);
    setSelectedSymbol(null);
    setActivePage('alerts');
  };

  const reversalCount = data
    ? data.stocks.filter(
        (s) => s.mtf.D.reversal !== null && s.mtf.D.reversal.barsAgo <= 5
      ).length
    : 0;

  return (
    <div className="min-h-screen flex bg-[#f4f7fa] text-slate-800">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        alertCount={alerts.length}
        reversalCount={reversalCount}
        liveCount={data?.liveCount ?? 0}
        totalStocks={data?.totalStocks ?? 0}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Utility Strip */}
        <header className="bg-white border-b border-slate-200 px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-20">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="font-bold text-slate-800">
              Smart Stock Analyser
            </span>
            <span>·</span>
            <span>Timeframes: Day (D) · Week (W) · Month (M)</span>
            {data && (
              <>
                <span>·</span>
                <span className="text-[#084b83] font-semibold">
                  As of {data.asOfDate}
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {scheduler && (
              <button
                type="button"
                onClick={handleToggleScheduler}
                title={`${scheduler.lastSummary}${
                  scheduler.nextRunAt
                    ? ` | Next run: ${new Date(scheduler.nextRunAt).toLocaleString('en-IN', {
                        timeZone: 'Asia/Kolkata',
                      })} IST`
                    : ''
                }`}
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  scheduler.enabled
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    : 'border-slate-200 bg-slate-100 text-slate-600'
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                <span>
                  Auto-Sync 5:00 PM IST: {scheduler.enabled ? 'ON' : 'OFF'}
                </span>
                {scheduler.latestNseDate && (
                  <span className="ml-1 rounded bg-white/80 px-1.5 py-0.5 text-[10px] font-bold text-[#084b83]">
                    NSE {scheduler.latestNseDate}
                  </span>
                )}
              </button>
            )}

            {syncMessage && (
              <span className="text-[11px] font-medium text-slate-600 bg-slate-100 px-2.5 py-1 rounded max-w-[300px] truncate" title={syncMessage}>
                {syncMessage}
              </span>
            )}

            <button
              type="button"
              onClick={handleSyncLive}
              disabled={syncingLive || scheduler?.lastStatus === 'running'}
              className="rounded-lg border border-[#084b83] text-[#084b83] hover:bg-blue-50 disabled:opacity-60 px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  syncingLive || scheduler?.lastStatus === 'running' ? 'animate-spin' : ''
                }`}
              />
              {syncingLive || scheduler?.lastStatus === 'running'
                ? 'Syncing NSE...'
                : 'Sync NSE Website'}
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 p-5 max-w-[1600px] w-full mx-auto">
          {!data && loading ? (
            <div className="py-24 flex items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-[#084b83]" />
              Evaluating Day, Week, and Month PineScript indicators across NSE universe...
            </div>
          ) : data ? (
            <>
              {activePage === 'overview' && (
                <OverviewModule
                  stocks={data.stocks}
                  onSelectSymbol={setSelectedSymbol}
                  onAddCustomTicker={handleAddCustomTicker}
                  onJumpToScreens={() => setActivePage('screens')}
                />
              )}

              {activePage === 'ai' && (
                <AiAnalystModule
                  asOfDate={asOfDate}
                  onSelectSymbol={setSelectedSymbol}
                />
              )}

              {activePage === 'outlook' && (
                <OutlookModule
                  indices={data.indices}
                  sectors={data.sectors}
                  subSectors={data.subSectors}
                  breadth={data.breadth}
                  totalNseListed={data.totalNseListed}
                  onSelectSymbol={setSelectedSymbol}
                  onDrillToSector={(sec, sub) => {
                    setSectorFilter(sec);
                    setSubSectorFilter(sub ?? '');
                    setActivePage('screens');
                  }}
                />
              )}

              {activePage === 'longterm' && (
                <LongTermModule
                  stocks={data.stocks}
                  onSelectSymbol={setSelectedSymbol}
                />
              )}

              {activePage === 'screens' && (
                <ScreensModule
                  stocks={data.stocks}
                  asOfDate={asOfDate}
                  availableDates={data.availableDates ?? []}
                  onChangeDate={handleDateChange}
                  onSelectSymbol={setSelectedSymbol}
                  initialSectorFilter={sectorFilter}
                  initialSubSectorFilter={subSectorFilter}
                  onClearSectorFilter={() => {
                    setSectorFilter('');
                    setSubSectorFilter('');
                  }}
                />
              )}

              {activePage === 'reversal' && (
                <TrendReversalModule
                  stocks={data.stocks}
                  asOfDate={asOfDate}
                  availableDates={data.availableDates ?? []}
                  onChangeDate={handleDateChange}
                  onSelectSymbol={setSelectedSymbol}
                />
              )}

              {activePage === 'alerts' && (
                <StockAlertsModule
                  stocks={data.stocks}
                  alerts={alerts}
                  onAddAlert={(item) => setAlerts((prev) => [item, ...prev])}
                  onDeleteAlert={(id) =>
                    setAlerts((prev) => prev.filter((a) => a.id !== id))
                  }
                  onDeleteExpired={() =>
                    setAlerts((prev) => prev.filter((a) => a.status !== 'Expired'))
                  }
                  onSelectSymbol={setSelectedSymbol}
                />
              )}

              {activePage === 'strategy' && (
                <StrategyParamsModule
                  params={params}
                  applying={loading}
                  onApply={handleApplyParams}
                />
              )}

              {activePage === 'calculators' && <CalculatorsModule />}
              {activePage === 'help' && <HelpGuideModule />}
            </>
          ) : null}

          <footer className="mt-6 pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between text-[11px] text-slate-400">
            <span>
              Last Updated: {data?.asOfDate ?? asOfDate} · Pine Script v6 MTF Engine (Day / Week / Month)
            </span>
            <span>
              Signals: B1–B3 / S1–S3 · Donchian (20) · LazyBear Squeeze · PSAR · Mansfield RS vs Nifty
            </span>
          </footer>
        </main>
      </div>

      {/* Interactive Stock Detail + Candlestick + MTF Dashboard Modal */}
      <StockDetailModal
        symbol={selectedSymbol}
        params={params}
        asOfDate={asOfDate}
        onClose={() => setSelectedSymbol(null)}
        onQuickCreateAlert={handleQuickCreateAlert}
      />
    </div>
  );
}

export default App;
