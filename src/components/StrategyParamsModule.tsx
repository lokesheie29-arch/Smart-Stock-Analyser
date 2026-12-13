import React, { useState } from 'react';
import { RefreshCw, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { DEFAULT_STRATEGY_PARAMS, StrategyParams } from '@shared/types';

interface StrategyParamsModuleProps {
  params: StrategyParams;
  applying: boolean;
  onApply: (next: StrategyParams) => void;
}

export const StrategyParamsModule: React.FC<StrategyParamsModuleProps> = ({
  params,
  applying,
  onApply,
}) => {
  const [draft, setDraft] = useState<StrategyParams>(params);

  const numField = (
    label: string,
    key: keyof StrategyParams,
    step = '1',
    min = '1'
  ) => (
    <div>
      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
        {label}
      </label>
      <input
        type="number"
        step={step}
        min={min}
        value={draft[key] as number}
        onChange={(e) =>
          setDraft((d) => ({ ...d, [key]: parseFloat(e.target.value) || 0 }))
        }
        className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-mono-num focus:outline-none focus:border-[#084b83]"
      />
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Pine Script v6 Parameters
          </h1>
          <p className="text-xs text-slate-500">
            Adjust inputs for Smart Stock Analyser and re-evaluate Day, Week, and Month signals live.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setDraft(DEFAULT_STRATEGY_PARAMS);
              onApply(DEFAULT_STRATEGY_PARAMS);
            }}
            className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>
          <button
            type="button"
            disabled={applying}
            onClick={() => onApply(draft)}
            className="rounded-lg bg-[#084b83] hover:bg-[#063a66] disabled:opacity-60 text-white px-4 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${applying ? 'animate-spin' : ''}`} />
            {applying ? 'Recalculating...' : 'Apply & Re-Scan D·W·M'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#084b83] flex items-center gap-1.5">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Trend, ADX &amp; RSI
          </h2>
          <div className="grid grid-cols-2 gap-3">
            {numField('Length_ADX', 'adxLen')}
            {numField('Threshold_ADX', 'adxThresh')}
            {numField('Length_RSI', 'rsiLen')}
            {numField('Fast EMA', 'fastEMALen')}
            {numField('Slow EMA', 'slowEMALen')}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#084b83]">
            Donchian &amp; Squeeze Momentum
          </h2>
          <div className="grid grid-cols-2 gap-3">
            {numField('Donchian Length', 'donLen')}
            {numField('BB Length', 'bbLen')}
            {numField('BB MultFactor', 'bbMult', '0.1', '0.5')}
            {numField('KC Length', 'kcLen')}
            {numField('KC MultFactor', 'kcMult', '0.1', '0.5')}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#084b83]">
            PSAR, Volume &amp; Relative Strength
          </h2>
          <div className="grid grid-cols-2 gap-3">
            {numField('PSAR Start', 'sarStart', '0.01', '0.01')}
            {numField('PSAR Increment', 'sarInc', '0.01', '0.01')}
            {numField('PSAR Max', 'sarMax', '0.01', '0.05')}
            {numField('Volume Avg Len', 'volLen')}
            {numField('Strong Vol Mult', 'volMult', '0.1', '1.0')}
            {numField('RS Period (Nifty)', 'rsPeriod')}
          </div>
        </div>
      </div>
    </div>
  );
};
