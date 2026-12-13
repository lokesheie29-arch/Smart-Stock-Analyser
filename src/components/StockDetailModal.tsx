import React, { useEffect, useRef, useState } from 'react';
import {
  ColorType,
  CrosshairMode,
  IChartApi,
  SeriesMarker,
  Time,
  createChart,
} from 'lightweight-charts';
import { BellPlus, ExternalLink, Loader2, X } from 'lucide-react';
import { AnalyzedStock, StrategyParams, Timeframe } from '@shared/types';
import { formatINR, formatPct, getTierBadgeStyle } from '../utils/formatters';

interface StockDetailModalProps {
  symbol: string | null;
  params: StrategyParams;
  asOfDate: string;
  onClose: () => void;
  onQuickCreateAlert: (stock: AnalyzedStock, tf: Timeframe) => void;
}

export const StockDetailModal: React.FC<StockDetailModalProps> = ({
  symbol,
  params,
  asOfDate,
  onClose,
  onQuickCreateAlert,
}) => {
  const [stock, setStock] = useState<AnalyzedStock | null>(null);
  const [loading, setLoading] = useState(false);
  const [tf, setTf] = useState<Timeframe>('D');
  const [showEMA, setShowEMA] = useState(true);
  const [showDon, setShowDon] = useState(true);
  const [showPSAR, setShowPSAR] = useState(true);
  const [show52W, setShow52W] = useState(true);

  const mainChartRef = useRef<HTMLDivElement | null>(null);
  const sqzChartRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!symbol) return;
    let cancelled = false;
    setLoading(true);
    fetch(`/api/stock/${encodeURIComponent(symbol)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ params, asOfDate }),
    })
      .then((r) => r.json())
      .then((data: AnalyzedStock) => {
        if (!cancelled) setStock(data);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [symbol, params, asOfDate]);

  useEffect(() => {
    if (!stock || !mainChartRef.current || !sqzChartRef.current) return;

    const bars = stock.mtf[tf].bars;
    if (!bars || bars.length === 0) return;

    const visibleBars = bars.slice(-180);

    const chart: IChartApi = createChart(mainChartRef.current, {
      height: 360,
      layout: {
        background: { type: ColorType.Solid, color: '#ffffff' },
        textColor: '#334155',
        fontFamily: 'Inter, sans-serif',
      },
      grid: {
        vertLines: { color: '#f1f5f9' },
        horzLines: { color: '#f1f5f9' },
      },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: '#e2e8f0' },
      timeScale: { borderColor: '#e2e8f0', timeVisible: true },
    });

    const candleSeries = chart.addCandlestickSeries({
      upColor: '#16a34a',
      downColor: '#dc2626',
      borderVisible: false,
      wickUpColor: '#16a34a',
      wickDownColor: '#dc2626',
    });

    candleSeries.setData(
      visibleBars.map((b) => ({
        time: b.time as Time,
        open: b.open,
        high: b.high,
        low: b.low,
        close: b.close,
      }))
    );

    // Signal markers (B1/B2/B3, S1/S2/S3, D)
    const markers: SeriesMarker<Time>[] = [];
    for (let i = 0; i < visibleBars.length; i++) {
      const b = visibleBars[i];
      const showB = params.onlyNewSig ? b.newBuyTier > 0 : b.buyTier > 0;
      const showS = params.onlyNewSig ? b.newSellTier > 0 : b.sellTier > 0;

      if (showB && b.buyTier > 0) {
        markers.push({
          time: b.time as Time,
          position: 'belowBar',
          color: b.buyTier === 3 ? '#008000' : b.buyTier === 2 ? '#228b22' : '#2ea043',
          shape: 'arrowUp',
          text: `B${b.buyTier}`,
        });
      }
      if (showS && b.sellTier > 0) {
        markers.push({
          time: b.time as Time,
          position: 'aboveBar',
          color: b.sellTier === 3 ? '#b71c1c' : b.sellTier === 2 ? '#d32f2f' : '#ef5350',
          shape: 'arrowDown',
          text: `S${b.sellTier}`,
        });
      }
      if (b.dcBreakUp) {
        markers.push({
          time: b.time as Time,
          position: 'aboveBar',
          color: '#f97316',
          shape: 'square',
          text: 'D',
        });
      }
    }
    candleSeries.setMarkers(markers);

    if (showDon) {
      const donU = chart.addLineSeries({ color: 'rgba(13,148,136,0.65)', lineWidth: 1, title: 'Don Upper' });
      const donM = chart.addLineSeries({ color: 'rgba(100,116,139,0.55)', lineWidth: 1, lineStyle: 2, title: 'Don Mid' });
      const donL = chart.addLineSeries({ color: 'rgba(185,28,28,0.6)', lineWidth: 1, title: 'Don Lower' });
      donU.setData(visibleBars.map((b) => ({ time: b.time as Time, value: b.dcUpper })));
      donM.setData(visibleBars.map((b) => ({ time: b.time as Time, value: b.dcMid })));
      donL.setData(visibleBars.map((b) => ({ time: b.time as Time, value: b.dcLower })));
    }

    if (showEMA) {
      const e21 = chart.addLineSeries({ color: '#16a34a', lineWidth: 2, title: 'EMA 21' });
      const e50 = chart.addLineSeries({ color: '#f97316', lineWidth: 2, title: 'EMA 50' });
      e21.setData(visibleBars.map((b) => ({ time: b.time as Time, value: b.ema21 })));
      e50.setData(visibleBars.map((b) => ({ time: b.time as Time, value: b.emaSlow })));
    }

    if (showPSAR) {
      const psarBullSeries = chart.addLineSeries({
        color: '#2563eb',
        lineWidth: 1,
        lineVisible: false,
        pointMarkersVisible: true,
        pointMarkersRadius: 2.5,
        title: 'PSAR',
      });
      psarBullSeries.setData(
        visibleBars.map((b) => ({
          time: b.time as Time,
          value: b.psarVal,
          color: b.psarDir === 1 ? '#2563eb' : '#dc2626',
        }))
      );
    }

    if (show52W) {
      candleSeries.createPriceLine({
        price: stock.high52W,
        color: '#16a34a',
        lineWidth: 1,
        lineStyle: 2,
        axisLabelVisible: true,
        title: '52W H',
      });
      candleSeries.createPriceLine({
        price: stock.low52W,
        color: '#dc2626',
        lineWidth: 1,
        lineStyle: 2,
        axisLabelVisible: true,
        title: '52W L',
      });
    }

    chart.timeScale().fitContent();

    // Squeeze Momentum Sub-Chart
    const sqzChart = createChart(sqzChartRef.current, {
      height: 115,
      layout: {
        background: { type: ColorType.Solid, color: '#ffffff' },
        textColor: '#475569',
        fontFamily: 'Inter, sans-serif',
      },
      grid: {
        vertLines: { color: '#f1f5f9' },
        horzLines: { color: '#f1f5f9' },
      },
      rightPriceScale: { borderColor: '#e2e8f0' },
      timeScale: { borderColor: '#e2e8f0', timeVisible: true },
    });

    const hist = sqzChart.addHistogramSeries({ title: 'Squeeze Momentum' });
    hist.setData(
      visibleBars.map((b, idx) => {
        const prev = idx > 0 ? visibleBars[idx - 1].sqzVal : 0;
        let color = '#94a3b8';
        if (b.sqzVal > 0) color = b.sqzVal > prev ? '#22c55e' : '#15803d';
        else if (b.sqzVal < 0) color = b.sqzVal < prev ? '#ef4444' : '#991b1b';
        return { time: b.time as Time, value: b.sqzVal, color };
      })
    );
    sqzChart.timeScale().fitContent();

    const handleResize = () => {
      if (mainChartRef.current) chart.applyOptions({ width: mainChartRef.current.clientWidth });
      if (sqzChartRef.current) sqzChart.applyOptions({ width: sqzChartRef.current.clientWidth });
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
      sqzChart.remove();
    };
  }, [stock, tf, showEMA, showDon, showPSAR, show52W, params.onlyNewSig]);

  if (!symbol) return null;

  const snap = stock?.mtf[tf];

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-6xl max-h-[92vh] overflow-y-auto">
        {/* Top Modal Header */}
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-extrabold text-[#084b83]">{symbol}</h2>
                {stock && (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                    {stock.sector} · {stock.subSector} · {stock.mc}
                  </span>
                )}
              </div>
              {stock && (
                <div className="text-xs text-slate-500">{stock.name}</div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {stock && (
              <div className="text-right mr-2">
                <div className="text-base font-extrabold font-mono-num text-slate-900">
                  {formatINR(stock.cmp)}
                </div>
                <div
                  className={`text-xs font-bold font-mono-num ${
                    stock.chg1D >= 0 ? 'text-emerald-600' : 'text-red-600'
                  }`}
                >
                  {formatPct(stock.chg1D)} (1D)
                </div>
              </div>
            )}

            {stock && (
              <button
                type="button"
                onClick={() => onQuickCreateAlert(stock, tf)}
                className="px-3 py-1.5 rounded-lg bg-[#084b83] hover:bg-[#063a66] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <BellPlus className="h-3.5 w-3.5" />
                Create Alert
              </button>
            )}

            {stock && !stock.isIndex && (
              <a
                href={`https://www.screener.in/company/${encodeURIComponent(symbol)}/`}
                target="_blank"
                rel="noreferrer"
                title={`Open ${symbol} on Screener.in`}
                className="px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 flex items-center gap-1.5"
              >
                <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
                  <rect x="2" y="9" width="2.8" height="5" rx="0.6" fill="#22c55e" />
                  <rect x="6.6" y="5.5" width="2.8" height="8.5" rx="0.6" fill="#16a34a" />
                  <rect x="11.2" y="2" width="2.8" height="12" rx="0.6" fill="#15803d" />
                </svg>
                <span>Screener</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}

            <a
              href={`https://www.tradingview.com/chart/?symbol=NSE:${encodeURIComponent(symbol)}`}
              target="_blank"
              rel="noreferrer"
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1"
            >
              <span>TV</span>
              <ExternalLink className="h-3 w-3" />
            </a>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {loading || !stock || !snap ? (
          <div className="py-24 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-[#084b83]" />
            Computing Day, Week, and Month PineScript indicators...
          </div>
        ) : (
          <div className="p-5 space-y-4">
            {/* Timeframe Switcher + Overlay Toggles */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-md border border-[#084b83] overflow-hidden">
                {(['D', 'W', 'M'] as Timeframe[]).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setTf(item)}
                    className={`px-4 py-1.5 text-xs font-bold cursor-pointer ${
                      tf === item
                        ? 'bg-[#084b83] text-white'
                        : 'bg-white text-[#084b83] hover:bg-blue-50'
                    }`}
                  >
                    {item === 'D' ? 'Day' : item === 'W' ? 'Week' : 'Month'}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                {(
                  [
                    ['Donchian (20)', showDon, setShowDon],
                    ['EMA 21 / 50', showEMA, setShowEMA],
                    ['Parabolic SAR', showPSAR, setShowPSAR],
                    ['52W High / Low', show52W, setShow52W],
                  ] as const
                ).map(([label, state, setter]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setter((v) => !v)}
                    className={`px-2.5 py-1 rounded-full border font-semibold cursor-pointer ${
                      state
                        ? 'bg-blue-50 border-[#084b83] text-[#084b83]'
                        : 'bg-white border-slate-200 text-slate-500'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Chart + PineScript MTF Dashboard Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-8 space-y-2">
                <div className="rounded-xl border border-slate-200 overflow-hidden bg-white p-2">
                  <div ref={mainChartRef} className="w-full" />
                </div>
                <div className="rounded-xl border border-slate-200 overflow-hidden bg-white p-2">
                  <div className="flex items-center justify-between px-2 pb-1 text-[11px] font-semibold text-slate-600">
                    <span>Squeeze Momentum Indicator (LazyBear)</span>
                    <span
                      className={`px-2 py-0.5 rounded font-bold ${
                        snap.latest.sqzOn
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {snap.latest.sqzOn ? 'SQZ: ON' : 'SQZ: OFF'}
                    </span>
                  </div>
                  <div ref={sqzChartRef} className="w-full" />
                </div>
              </div>

              {/* Exact Replica of Pine Script Section 7 MTF Dashboard Table */}
              <div className="lg:col-span-4 space-y-3">
                <div className="rounded-xl border border-slate-300 overflow-hidden shadow-xs">
                  <div className="bg-slate-900 text-white px-3 py-2 text-xs font-bold flex items-center justify-between">
                    <span>Pine Script MTF Dashboard</span>
                    <span className="text-[10px] text-slate-300">{stock.lastUpdated}</span>
                  </div>
                  <table className="w-full text-[11px] text-left border-collapse">
                    <thead className="bg-black text-white">
                      <tr>
                        <th className="px-2.5 py-2">TIMEFRAME</th>
                        <th className="px-2.5 py-2 text-center">SIGNAL</th>
                        <th className="px-2.5 py-2 text-center">STATUS</th>
                        <th className="px-2.5 py-2 text-right">METRICS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-700 bg-[#1f2937] text-white">
                      {(['D', 'W', 'M'] as Timeframe[]).map((rowTf) => {
                        const s = stock.mtf[rowTf];
                        const st = getTierBadgeStyle(s.latest.buyTier, s.latest.sellTier);
                        const metricText =
                          rowTf === 'D'
                            ? `ADX ${s.latest.adxVal.toFixed(1)} | RSI ${s.latest.rsiVal.toFixed(1)}`
                            : rowTf === 'W'
                            ? s.latest.sqzOn
                              ? 'SQZ: ON'
                              : 'SQZ: OFF'
                            : `RS ${s.latest.rsScore >= 0 ? '+' : ''}${s.latest.rsScore.toFixed(1)}%`;

                        return (
                          <tr key={rowTf}>
                            <td className="px-2.5 py-2 font-bold">
                              {rowTf === 'D' ? 'DAILY' : rowTf === 'W' ? 'WEEKLY' : 'MONTHLY'}
                            </td>
                            <td className="px-2.5 py-2 text-center font-bold">{st.short}</td>
                            <td className="px-2.5 py-2 text-center">
                              <span
                                className={`inline-block w-full py-0.5 px-1.5 rounded text-[10px] font-bold ${st.bg}`}
                              >
                                {st.label}
                              </span>
                            </td>
                            <td
                              className={`px-2.5 py-2 text-right font-mono-num ${
                                rowTf === 'D'
                                  ? 'text-cyan-300'
                                  : rowTf === 'W' && s.latest.sqzOn
                                  ? 'text-amber-300 font-bold'
                                  : rowTf === 'M' && s.latest.isOutperforming
                                  ? 'text-emerald-300 font-bold'
                                  : 'text-slate-200'
                              }`}
                            >
                              {metricText}
                            </td>
                          </tr>
                        );
                      })}
                      <tr className="bg-[#111827]">
                        <td className="px-2.5 py-2 font-bold text-slate-300">52W / PSAR</td>
                        <td className="px-2.5 py-2 text-center">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              snap.latest.psarDir === 1 ? 'bg-teal-700' : 'bg-red-800'
                            }`}
                          >
                            {snap.latest.psarDir === 1 ? 'BULL' : 'BEAR'}
                          </span>
                        </td>
                        <td className="px-2.5 py-2 text-center font-mono-num text-lime-400">
                          52H: {stock.high52W.toFixed(0)}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono-num text-red-400">
                          52L: {stock.low52W.toFixed(0)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Selected Timeframe Detailed Readouts */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2 text-xs">
                  <div className="font-bold text-slate-800">
                    {tf === 'D' ? 'Daily' : tf === 'W' ? 'Weekly' : 'Monthly'} Indicator Readouts
                  </div>
                  <div className="grid grid-cols-2 gap-2 font-mono-num">
                    <div className="bg-white rounded p-2 border border-slate-200">
                      <div className="text-[10px] text-slate-400">EMA 21 / 50</div>
                      <div className="font-bold text-slate-800">
                        {snap.latest.ema21.toFixed(1)} / {snap.latest.emaSlow.toFixed(1)}
                      </div>
                    </div>
                    <div className="bg-white rounded p-2 border border-slate-200">
                      <div className="text-[10px] text-slate-400">RSI / ADX</div>
                      <div className="font-bold text-slate-800">
                        {snap.latest.rsiVal.toFixed(1)} / {snap.latest.adxVal.toFixed(1)}
                      </div>
                    </div>
                    <div className="bg-white rounded p-2 border border-slate-200">
                      <div className="text-[10px] text-slate-400">Donchian (U / L)</div>
                      <div className="font-bold text-slate-800">
                        {snap.latest.dcUpper.toFixed(1)} / {snap.latest.dcLower.toFixed(1)}
                      </div>
                    </div>
                    <div className="bg-white rounded p-2 border border-slate-200">
                      <div className="text-[10px] text-slate-400">Vol Ratio / RS%</div>
                      <div className="font-bold text-slate-800">
                        {snap.latest.volRatio.toFixed(1)}x / {snap.latest.rsScore.toFixed(1)}%
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
