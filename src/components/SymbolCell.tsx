import React from 'react';
import { AnalyzedStock } from '@shared/types';

interface SymbolCellProps {
  stock: AnalyzedStock;
  onSelect: (symbol: string) => void;
}

export const SymbolCell: React.FC<SymbolCellProps> = ({ stock, onSelect }) => {
  const bullCount =
    (stock.mtf.D.latest.buyTier > 0 ? 1 : 0) +
    (stock.mtf.W.latest.buyTier > 0 ? 1 : 0) +
    (stock.mtf.M.latest.buyTier > 0 ? 1 : 0);

  const bearCount =
    (stock.mtf.D.latest.sellTier > 0 ? 1 : 0) +
    (stock.mtf.W.latest.sellTier > 0 ? 1 : 0) +
    (stock.mtf.M.latest.sellTier > 0 ? 1 : 0);

  const barColor = (barIdx: number) => {
    if (bearCount >= barIdx && bullCount === 0) return 'bg-red-500';
    if (bullCount >= barIdx) return 'bg-emerald-500';
    return 'bg-slate-200';
  };

  return (
    <div className="flex items-center gap-2">
      {/* TradingView Quick Launch */}
      <a
        href={`https://www.tradingview.com/chart/?symbol=NSE:${encodeURIComponent(stock.symbol)}`}
        target="_blank"
        rel="noreferrer"
        title={`Open ${stock.symbol} on TradingView`}
        onClick={(e) => e.stopPropagation()}
        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#131722] text-[9px] font-extrabold tracking-tighter text-white hover:bg-[#2962ff] transition-colors"
      >
        TV
      </a>

      {/* Screener.in Quick Launch Logo */}
      {!stock.isIndex && (
        <a
          href={`https://www.screener.in/company/${encodeURIComponent(stock.symbol)}/`}
          target="_blank"
          rel="noreferrer"
          title={`Open ${stock.symbol} on Screener.in`}
          onClick={(e) => e.stopPropagation()}
          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 hover:border-emerald-400 transition-colors"
        >
          <svg
            viewBox="0 0 16 16"
            className="h-3.5 w-3.5"
            aria-hidden="true"
          >
            <rect x="2" y="9" width="2.8" height="5" rx="0.6" fill="#22c55e" />
            <rect x="6.6" y="5.5" width="2.8" height="8.5" rx="0.6" fill="#16a34a" />
            <rect x="11.2" y="2" width="2.8" height="12" rx="0.6" fill="#15803d" />
          </svg>
        </a>
      )}

      {/* MTF Signal Strength Bars (D / W / M count) */}
      <div
        className="flex items-end gap-[2px] h-3.5 shrink-0"
        title={`MTF Strength: D=${stock.mtf.D.shortSignal} | W=${stock.mtf.W.shortSignal} | M=${stock.mtf.M.shortSignal}`}
      >
        <span className={`w-[3px] h-1.5 rounded-xs ${barColor(1)}`} />
        <span className={`w-[3px] h-2.5 rounded-xs ${barColor(2)}`} />
        <span className={`w-[3px] h-3.5 rounded-xs ${barColor(3)}`} />
      </div>

      {/* Clickable Stock Symbol */}
      <button
        type="button"
        onClick={() => onSelect(stock.symbol)}
        className="font-semibold text-[#0b5fa5] hover:text-[#084478] hover:underline text-left tracking-tight cursor-pointer"
      >
        {stock.symbol}
      </button>
    </div>
  );
};
