'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, MessageCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useFastQuery } from '../lib/swr';
import { translatePageTitle } from '../lib/i18n';
import LanguageToggle from './LanguageToggle';

interface TopHeaderProps {
  title: string;
}

/** Shared dynamic top bar across GymPro pages with language switch, live shift, expiring count, WhatsApp status, and Cairo clock. */
const TopHeader: React.FC<TopHeaderProps> = ({ title }) => {
  const router = useRouter();
  const { cashier } = useAuth();
  const { lang, isAr, pick } = useLanguage();
  const { data: statsData } = useFastQuery('/reports/dashboard');
  const { data: waStatus } = useFastQuery('/whatsapp/status', { refreshInterval: 30000 });

  const [currentDateTime, setCurrentDateTime] = useState({
    dateStr: '',
    timeStr: '',
  });

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const locale = lang === 'ar' ? 'ar-EG' : 'en-US';
      const datePart = now.toLocaleDateString(locale, {
        timeZone: 'Africa/Cairo',
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
      const timePart = now.toLocaleTimeString(locale, {
        timeZone: 'Africa/Cairo',
        hour: '2-digit',
        minute: '2-digit',
      });
      setCurrentDateTime({
        dateStr: datePart,
        timeStr: `${timePart} · ${lang === 'ar' ? 'توقيت القاهرة' : 'Cairo Time'}`,
      });
    };
    updateTime();
    const interval = setInterval(updateTime, 30000);
    return () => clearInterval(interval);
  }, [lang]);

  const expiringVal: number = statsData?.expiringSoon ?? 0;
  const isWaConnected = Boolean(waStatus?.connected);
  const apiRoot = process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || 'http://localhost:5000';
  const displayTitle = translatePageTitle(title, lang);

  return (
    <header
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '16px 36px',
        borderBottom: '1px solid var(--border-color)',
        flexWrap: 'wrap',
        gap: 12,
      }}
    >
      <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-heading)', margin: 0 }}>{displayTitle}</h1>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <LanguageToggle />

        <span
          style={{
            background: cashier?.shiftType === 'GIRLS'
              ? 'rgba(244, 114, 182, 0.12)'
              : cashier?.role === 'admin'
              ? 'rgba(163, 230, 53, 0.12)'
              : 'rgba(96, 165, 250, 0.12)',
            color: cashier?.shiftType === 'GIRLS'
              ? '#f472b6'
              : cashier?.role === 'admin'
              ? '#a3e635'
              : '#60a5fa',
            border: `1px solid ${
              cashier?.shiftType === 'GIRLS'
                ? 'rgba(244, 114, 182, 0.28)'
                : cashier?.role === 'admin'
                ? 'rgba(163, 230, 53, 0.3)'
                : 'rgba(96, 165, 250, 0.28)'
            }`,
            borderRadius: 8,
            padding: '4px 12px',
            fontSize: 11.5,
            fontWeight: 800,
            letterSpacing: '0.5px',
          }}
        >
          {cashier?.shiftType || (cashier?.role === 'admin' ? 'ADMIN' : 'BOYS')}
        </span>

        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <button
            onClick={() => router.push('/expiring-soon')}
            title={pick('الاشتراكات المنتهية قريباً', 'Expiring subscriptions')}
            style={{
              background: 'var(--bg-input)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-muted)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 34,
              height: 34,
              borderRadius: 9,
              cursor: 'pointer',
            }}
          >
            <Bell size={17} strokeWidth={1.9} />
          </button>
          {expiringVal > 0 && (
            <span
              className="tabular-nums"
              style={{
                position: 'absolute',
                top: -4,
                right: -4,
                background: '#ef4444',
                color: '#ffffff',
                fontSize: 10,
                fontWeight: 800,
                borderRadius: 10,
                padding: '1px 5px',
                lineHeight: '1.2',
              }}
            >
              {expiringVal}
            </span>
          )}
        </div>

        <button
          onClick={() => window.open(`${apiRoot}/api/whatsapp/qr`, '_blank')}
          title={pick('اضغط لعرض حالة ربط الواتساب', 'Check WhatsApp connection')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 7,
            background: isWaConnected ? 'rgba(163, 230, 53, 0.1)' : 'rgba(245, 158, 11, 0.12)',
            border: `1px solid ${isWaConnected ? 'rgba(163, 230, 53, 0.28)' : 'rgba(245, 158, 11, 0.3)'}`,
            borderRadius: 20,
            padding: '5px 13px',
            color: isWaConnected ? '#a3e635' : '#fbbf24',
            fontSize: 12,
            fontWeight: 700,
          }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: isWaConnected ? '#a3e635' : '#fbbf24',
              boxShadow: `0 0 8px ${isWaConnected ? '#a3e635' : '#fbbf24'}`,
            }}
          />
          <MessageCircle size={13} strokeWidth={2.1} />
          <span>{isWaConnected ? pick('واتساب متصل', 'WhatsApp Live') : pick('ربط الواتساب', 'Link WhatsApp')}</span>
        </button>

        <div style={{ textAlign: isAr ? 'left' : 'right', lineHeight: 1.3 }}>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{currentDateTime.dateStr}</div>
          <div style={{ fontSize: 11, color: '#64748b' }}>{currentDateTime.timeStr}</div>
        </div>
      </div>
    </header>
  );
};

export default TopHeader;
