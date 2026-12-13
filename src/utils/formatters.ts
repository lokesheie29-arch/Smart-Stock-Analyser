import { SignalTier } from '@shared/types';

export function formatINR(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '₹0.00';
  return (
    '₹' +
    value.toLocaleString('en-IN', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })
  );
}

export function formatIndianInt(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return Math.round(value).toLocaleString('en-IN');
}

export function formatPct(value: number, showArrow = true): string {
  if (!Number.isFinite(value)) return '0.00%';
  const absStr = Math.abs(value).toFixed(2) + '%';
  if (!showArrow) return (value >= 0 ? '+' : '-') + absStr;
  return value >= 0 ? `▲ ${absStr}` : `▼ ${absStr}`;
}

export function getTierBadgeStyle(buyTier: SignalTier, sellTier: SignalTier) {
  if (buyTier === 3) {
    return {
      label: 'B3 (MAX)',
      short: 'B3',
      bg: 'bg-[#009688]',
      text: 'text-white',
      border: 'border-[#00796b]',
    };
  }
  if (buyTier === 2) {
    return {
      label: 'B2 (STRONG)',
      short: 'B2',
      bg: 'bg-[#2e7d32]',
      text: 'text-white',
      border: 'border-[#1b5e20]',
    };
  }
  if (buyTier === 1) {
    return {
      label: 'B1 (EARLY)',
      short: 'B1',
      bg: 'bg-[#66bb6a]',
      text: 'text-white',
      border: 'border-[#43a047]',
    };
  }
  if (sellTier === 3) {
    return {
      label: 'S3 (MAX)',
      short: 'S3',
      bg: 'bg-[#b71c1c]',
      text: 'text-white',
      border: 'border-[#7f0000]',
    };
  }
  if (sellTier === 2) {
    return {
      label: 'S2 (STRONG)',
      short: 'S2',
      bg: 'bg-[#d32f2f]',
      text: 'text-white',
      border: 'border-[#b71c1c]',
    };
  }
  if (sellTier === 1) {
    return {
      label: 'S1 (EARLY)',
      short: 'S1',
      bg: 'bg-[#ef6c00]',
      text: 'text-white',
      border: 'border-[#e65100]',
    };
  }
  return {
    label: 'NEUTRAL',
    short: '-',
    bg: 'bg-slate-200',
    text: 'text-slate-600',
    border: 'border-slate-300',
  };
}
