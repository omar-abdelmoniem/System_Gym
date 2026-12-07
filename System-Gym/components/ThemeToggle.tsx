'use client';

import React from 'react';
import { SunIcon, MoonIcon, SwatchIcon } from '@heroicons/react/24/outline';
import { useTheme, ThemeMode } from '../context/ThemeContext';

interface ThemeToggleProps {
  compact?: boolean;
}

const OPTIONS: { mode: ThemeMode; label: string; icon: React.ReactNode }[] = [
  { mode: 'bw', label: 'أبيض × أسود', icon: <SwatchIcon style={{ width: 14, height: 14 }} /> },
  { mode: 'dark', label: 'داكن', icon: <MoonIcon style={{ width: 14, height: 14 }} /> },
  { mode: 'light', label: 'فاتح', icon: <SunIcon style={{ width: 14, height: 14 }} /> },
];

const ThemeToggle: React.FC<ThemeToggleProps> = ({ compact = false }) => {
  const { theme, setTheme } = useTheme();

  if (compact) {
    const current = OPTIONS.find((o) => o.mode === theme) || OPTIONS[0];
    const next = OPTIONS[(OPTIONS.findIndex((o) => o.mode === theme) + 1) % OPTIONS.length];
    return (
      <button
        type="button"
        onClick={() => setTheme(next.mode)}
        title={`المظهر الحالي: ${current.label}`}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 10px',
          borderRadius: 10,
          background: 'var(--bg-input)',
          border: '1px solid var(--border-color)',
          color: 'var(--text-main)',
          fontSize: 12,
          fontWeight: 700,
        }}
      >
        {current.icon}
        <span>{current.label}</span>
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label="تبديل مظهر النظام"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 3,
        padding: 3,
        borderRadius: 10,
        background: 'var(--bg-input)',
        border: '1px solid var(--border-color)',
      }}
    >
      {OPTIONS.map((opt) => {
        const active = theme === opt.mode;
        return (
          <button
            key={opt.mode}
            type="button"
            onClick={() => setTheme(opt.mode)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '5px 9px',
              borderRadius: 7,
              fontSize: 11.5,
              fontWeight: active ? 800 : 600,
              background: active
                ? theme === 'bw'
                  ? '#ffffff'
                  : 'var(--primary)'
                : 'transparent',
              color: active
                ? theme === 'bw'
                  ? '#000000'
                  : '#ffffff'
                : 'var(--text-muted)',
            }}
          >
            {opt.icon}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
};

export default ThemeToggle;
