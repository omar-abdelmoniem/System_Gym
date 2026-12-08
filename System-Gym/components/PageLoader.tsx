'use client';

import React from 'react';
import BrandLogo from './BrandLogo';
import { useLanguage } from '../context/LanguageContext';

interface PageLoaderProps {
  message?: string;
  subMessage?: string;
  fullScreen?: boolean;
}

/**
 * Branded animated loader displayed during slow page loads, route transitions,
 * or initial authentication checks.
 */
const PageLoader: React.FC<PageLoaderProps> = ({
  message,
  subMessage,
  fullScreen = true,
}) => {
  const { dir, pick } = useLanguage();
  const titleText = message ?? pick('جاري تحميل الصفحة...', 'Loading workspace...');
  const subtitleText = subMessage ?? pick('يرجى الانتظار لحظات', 'Just a moment');

  return (
    <div
      style={{
        minHeight: fullScreen ? '100vh' : '65vh',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg-dark)',
        color: 'var(--text-main)',
        position: 'relative',
        overflow: 'hidden',
        padding: '24px',
        direction: dir,
      }}
    >
      {/* Subtle Ambient Background Orbs */}
      <div className="login-orb login-orb-1" style={{ opacity: 0.55 }} />
      <div className="login-orb login-orb-2" style={{ opacity: 0.55 }} />

      <div
        style={{
          position: 'relative',
          zIndex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
        }}
      >
        {/* Animated Brand Rings + Logo */}
        <div
          style={{
            position: 'relative',
            width: 96,
            height: 96,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 24,
          }}
        >
          <div className="gym-loader-ring-outer" />
          <div className="gym-loader-ring-inner" />
          <div
            style={{
              width: 78,
              height: 78,
              borderRadius: 22,
              background: 'var(--bg-card)',
              border: '1px solid rgba(255, 255, 255, 0.24)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              animation: 'gymLoaderFloat 2.4s ease-in-out infinite',
            }}
          >
            <BrandLogo size={56} />
          </div>
        </div>

        {/* Title */}
        <div
          style={{
            fontSize: 18,
            fontWeight: 800,
            color: 'var(--text-heading)',
            marginBottom: 6,
            letterSpacing: '0.2px',
          }}
        >
          {titleText}
        </div>

        {/* Subtitle + Bouncing Dots */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 13,
            color: 'var(--text-muted)',
            marginBottom: 20,
          }}
        >
          <span>{subtitleText}</span>
          <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
            <span className="gym-loader-dot" style={{ animationDelay: '0s' }} />
            <span className="gym-loader-dot" style={{ animationDelay: '0.18s' }} />
            <span className="gym-loader-dot" style={{ animationDelay: '0.36s' }} />
          </span>
        </div>

        {/* Smooth Indeterminate Shimmer Progress Bar */}
        <div className="gym-loader-track">
          <div className="gym-loader-bar" />
        </div>
      </div>
    </div>
  );
};

export default PageLoader;
