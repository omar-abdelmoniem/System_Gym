'use client';
import React from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
}

/**
 * Custom Gym Management System SVG vector emblem.
 * Sharp at any resolution with indigo-violet-cyan gradient palette.
 */
const BrandLogo: React.FC<BrandLogoProps> = ({ size = 40, className }) => {
  const uid = React.useId().replace(/:/g, '');
  const bgId = `gm-bg-${uid}`;
  const borderId = `gm-border-${uid}`;
  const barId = `gm-bar-${uid}`;
  const accentId = `gm-accent-${uid}`;
  const glowId = `gm-glow-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Gym Management System Logo"
      style={{ display: 'block', flexShrink: 0 }}
    >
      <defs>
        <linearGradient id={bgId} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#18181b" />
          <stop offset="50%" stopColor="#0f0f12" />
          <stop offset="100%" stopColor="#050507" />
        </linearGradient>

        <linearGradient id={borderId} x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="50%" stopColor="#a1a1aa" />
          <stop offset="100%" stopColor="#52525b" />
        </linearGradient>

        <linearGradient id={barId} x1="12" y1="20" x2="52" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#d4d4d8" />
        </linearGradient>

        <linearGradient id={accentId} x1="16" y1="12" x2="48" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#a1a1aa" />
        </linearGradient>

        <radialGradient id={glowId} cx="50%" cy="35%" r="55%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Outer Badge Frame */}
      <rect x="2.5" y="2.5" width="59" height="59" rx="16.5" fill={`url(#${bgId})`} stroke={`url(#${borderId})`} strokeWidth="2.2" />

      {/* Inner Radial Glow */}
      <rect x="4" y="4" width="56" height="56" rx="15" fill={`url(#${glowId})`} />

      {/* Subtle Top Glass Highlight */}
      <path
        d="M18 4.5H46C53.2 4.5 59.5 10.8 59.5 18V20C51 14 39 11.5 32 11.5C25 11.5 13 14 4.5 20V18C4.5 10.8 10.8 4.5 18 4.5Z"
        fill="#ffffff"
        fillOpacity="0.06"
      />

      {/* Dynamic Hex / Shield Inner Contour */}
      <path
        d="M32 9L51 17.5V34.5C51 44.5 42.8 52.2 32 55.5C21.2 52.2 13 44.5 13 34.5V17.5L32 9Z"
        fill="#0c0d18"
        fillOpacity="0.52"
        stroke="#a1a1aa"
        strokeOpacity="0.32"
        strokeWidth="1.2"
      />

      {/* Top Energy Crown / Chevron */}
      <path
        d="M25.5 19.5L32 14.5L38.5 19.5"
        stroke={`url(#${accentId})`}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Barbell Center Shaft */}
      <rect x="21" y="30" width="22" height="4" rx="2" fill={`url(#${barId})`} />

      {/* Inner Heavy Weight Plates */}
      <rect x="16.5" y="22.5" width="4.8" height="19" rx="2.2" fill={`url(#${barId})`} />
      <rect x="42.7" y="22.5" width="4.8" height="19" rx="2.2" fill={`url(#${barId})`} />

      {/* Outer Accent Weight Plates */}
      <rect x="11.2" y="25.2" width="4" height="13.6" rx="2" fill={`url(#${accentId})`} />
      <rect x="48.8" y="25.2" width="4" height="13.6" rx="2" fill={`url(#${accentId})`} />

      {/* Collar Caps */}
      <rect x="8" y="29.5" width="2.5" height="5" rx="1.2" fill="#d4d4d8" />
      <rect x="53.5" y="29.5" width="2.5" height="5" rx="1.2" fill="#d4d4d8" />

      {/* Bottom Pulse / Kinetic Arc */}
      <path
        d="M21 45.5L26.5 45.5L29.5 41.5L33.5 49L36.8 45.5H43"
        stroke={`url(#${accentId})`}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export default BrandLogo;
