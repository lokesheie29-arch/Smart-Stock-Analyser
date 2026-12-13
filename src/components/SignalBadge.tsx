import React from 'react';
import { SignalTier } from '@shared/types';
import { getTierBadgeStyle } from '../utils/formatters';

interface SignalBadgeProps {
  buyTier: SignalTier;
  sellTier: SignalTier;
  compact?: boolean;
}

export const SignalBadge: React.FC<SignalBadgeProps> = ({
  buyTier,
  sellTier,
  compact = false,
}) => {
  const style = getTierBadgeStyle(buyTier, sellTier);
  return (
    <span
      className={`inline-flex items-center justify-center rounded px-2 py-0.5 text-[11px] font-bold tracking-tight ${style.bg} ${style.text}`}
    >
      {compact ? style.short : style.label}
    </span>
  );
};
