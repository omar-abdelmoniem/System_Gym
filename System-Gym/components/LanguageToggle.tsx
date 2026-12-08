'use client';

import React from 'react';
import { Languages } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface LanguageToggleProps {
  compact?: boolean;
}

const LanguageToggle: React.FC<LanguageToggleProps> = ({ compact = false }) => {
  const { lang, setLang, pick } = useLanguage();

  if (compact) {
    return (
      <button
        type="button"
        onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
        title={pick('Switch to English', 'التبديل للعربية')}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 12px',
          borderRadius: 10,
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          color: 'var(--text-main)',
          fontSize: 12,
          fontWeight: 700,
        }}
      >
        <Languages size={14} style={{ color: 'var(--primary)' }} />
        <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label={pick('تبديل اللغة', 'Switch language')}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 2,
        padding: 3,
        borderRadius: 10,
        background: 'var(--bg-input)',
        border: '1px solid var(--border-color)',
      }}
    >
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '0 6px',
          color: 'var(--primary)',
        }}
      >
        <Languages size={14} />
      </span>
      {(['ar', 'en'] as const).map((code) => {
        const active = lang === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => setLang(code)}
            style={{
              padding: '4px 10px',
              borderRadius: 7,
              fontSize: 11.5,
              fontWeight: active ? 800 : 600,
              background: active ? 'var(--btn-primary-bg)' : 'transparent',
              color: active ? 'var(--btn-primary-text)' : 'var(--text-muted)',
              letterSpacing: code === 'en' ? '0.4px' : '0',
            }}
          >
            {code === 'ar' ? 'عربي' : 'EN'}
          </button>
        );
      })}
    </div>
  );
};

export default LanguageToggle;
