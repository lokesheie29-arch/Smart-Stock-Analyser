import React from 'react';
import {
  Bell,
  BookOpen,
  Bot,
  Calculator,
  Code2,
  Compass,
  Filter,
  HelpCircle,
  LayoutGrid,
  Lightbulb,
  RefreshCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export type NavPage =
  | 'overview'
  | 'ai'
  | 'outlook'
  | 'longterm'
  | 'screens'
  | 'reversal'
  | 'alerts'
  | 'calculators'
  | 'strategy'
  | 'help';

interface SidebarProps {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  alertCount: number;
  reversalCount: number;
  liveCount: number;
  totalStocks: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  onNavigate,
  alertCount,
  reversalCount,
  liveCount,
  totalStocks,
}) => {
  const navBtn = (
    id: NavPage,
    label: string,
    icon: React.ReactNode,
    badge?: string | number
  ) => {
    const active = activePage === id;
    return (
      <button
        type="button"
        onClick={() => onNavigate(id)}
        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
          active
            ? 'bg-[#eef6ff] text-[#084b83] font-semibold'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
        }`}
      >
        <span className="flex items-center gap-2.5">
          <span className={active ? 'text-[#0b5fa5]' : 'text-slate-400'}>{icon}</span>
          <span>{label}</span>
        </span>
        {badge !== undefined && (
          <span
            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
              active ? 'bg-[#084b83] text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            {badge}
          </span>
        )}
      </button>
    );
  };

  return (
    <aside className="w-[228px] shrink-0 bg-white border-r border-slate-200 flex flex-col justify-between min-h-screen sticky top-0 h-screen">
      <div>
        {/* Brand Header */}
        <div className="px-3.5 py-3.5 border-b border-slate-100 flex items-center gap-2.5">
          <BrandLogo size={38} />
          <div className="leading-tight">
            <div className="text-[12.5px] font-extrabold tracking-tight">
              <span className="text-[#084b83]">SMART</span>{' '}
              <span className="text-[#2980c2]">STOCK</span>{' '}
              <span className="text-[#f48f32]">ANALYSER</span>
            </div>
            <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
              MTF NSE · D · W · M
            </div>
          </div>
        </div>

        {/* Navigation Groups */}
        <div className="p-3 space-y-5">
          <div>
            <div className="px-3 mb-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Dashboard
            </div>
            <div className="space-y-0.5">
              {navBtn('overview', 'MTF Overview', <LayoutGrid className="h-4 w-4" />)}
              {navBtn('ai', 'AI Stock Analyst', <Bot className="h-4 w-4" />, 'AI')}
              {navBtn('strategy', 'Pine Parameters', <SlidersHorizontal className="h-4 w-4" />)}
            </div>
          </div>

          <div>
            <div className="px-3 mb-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Stocks
            </div>
            <div className="space-y-0.5">
              {navBtn('outlook', 'Outlook', <Compass className="h-4 w-4" />)}
              {navBtn('longterm', 'Long Term', <Lightbulb className="h-4 w-4" />)}
              {navBtn('screens', 'Screens', <Filter className="h-4 w-4" />)}
              {navBtn(
                'reversal',
                'Trend Reversal',
                <RefreshCcw className="h-4 w-4" />,
                reversalCount > 0 ? reversalCount : undefined
              )}
              {navBtn(
                'alerts',
                'Stock Alerts',
                <Bell className="h-4 w-4" />,
                alertCount > 0 ? alertCount : undefined
              )}
            </div>
          </div>

          <div>
            <div className="px-3 mb-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Resources
            </div>
            <div className="space-y-0.5">
              {navBtn('calculators', 'Calculators', <Calculator className="h-4 w-4" />)}
              {navBtn('help', 'Script & Tier Guide', <BookOpen className="h-4 w-4" />)}
            </div>
          </div>
        </div>
      </div>

      {/* Footer Status */}
      <div className="p-3 border-t border-slate-100 bg-slate-50/70">
        <div className="rounded-lg border border-slate-200 bg-white p-2.5 text-[11px]">
          <div className="flex items-center justify-between font-semibold text-slate-700 mb-1">
            <span className="flex items-center gap-1.5">
              <Code2 className="h-3.5 w-3.5 text-[#0b5fa5]" />
              Pine v6 Engine
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] text-emerald-600 font-bold">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Active
            </span>
          </div>
          <div className="text-slate-500 flex justify-between">
            <span>Universe: {totalStocks} NSE</span>
            <span>Live: {liveCount}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('help')}
          className="mt-2 w-full flex items-center gap-2 px-2 py-1 text-[11px] text-slate-500 hover:text-slate-800 cursor-pointer"
        >
          <HelpCircle className="h-3.5 w-3.5" />
          <span>D · W · M Signal Rules</span>
        </button>
      </div>
    </aside>
  );
};
