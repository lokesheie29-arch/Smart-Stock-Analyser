import React from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 38, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`shrink-0 drop-shadow-xs ${className}`}
    aria-label="Smart Stock Analyser Logo"
  >
    <defs>
      <linearGradient id="ssaBgUi" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#062848" />
        <stop offset="55%" stopColor="#084b83" />
        <stop offset="100%" stopColor="#0284c7" />
      </linearGradient>
      <linearGradient id="ssaTrendUi" x1="12" y1="42" x2="52" y2="14" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#f97316" />
        <stop offset="100%" stopColor="#facc15" />
      </linearGradient>
      <linearGradient id="ssaBarUi" x1="0" y1="16" x2="0" y2="52" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#34d399" />
        <stop offset="100%" stopColor="#059669" />
      </linearGradient>
    </defs>

    <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#ssaBgUi)" />
    <rect
      x="3.5"
      y="3.5"
      width="57"
      height="57"
      rx="14.5"
      stroke="rgba(255,255,255,0.18)"
      strokeWidth="1.5"
    />

    <circle
      cx="32"
      cy="32"
      r="21"
      stroke="rgba(255,255,255,0.12)"
      strokeWidth="1.2"
      strokeDasharray="3 3"
    />

    <rect x="14" y="35" width="7" height="15" rx="2.2" fill="#38bdf8" opacity="0.92" />
    <rect x="25" y="28" width="7" height="22" rx="2.2" fill="#2dd4bf" opacity="0.96" />
    <rect x="36" y="21" width="7" height="29" rx="2.2" fill="url(#ssaBarUi)" />
    <rect x="47" y="29" width="5" height="21" rx="2" fill="rgba(255,255,255,0.22)" />

    <path
      d="M12 37 L27 25 L37 28 L50 13"
      stroke="url(#ssaTrendUi)"
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M43.5 13.2 H50.2 V19.8"
      stroke="#fde047"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="50" cy="13" r="3" fill="#fef08a" />
  </svg>
);
