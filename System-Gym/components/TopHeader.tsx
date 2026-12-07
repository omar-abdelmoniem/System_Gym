'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import { useFastQuery } from '../lib/swr';
import { BellIcon } from '@heroicons/react/24/outline';
import ThemeToggle from './ThemeToggle';

interface TopHeaderProps {
  title: string;
}

/** Shared dynamic top bar across GymPro pages with live shift, expiring count, WhatsApp status, and Cairo clock. */
const TopHeader: React.FC<TopHeaderProps> = ({ title }) => {
  const router = useRouter();
  const { cashier } = useAuth();
  const { data: statsData } = useFastQuery('/reports/dashboard');
  const { data: waStatus } = useFastQuery('/whatsapp/status', { refreshInterval: 30000 });

  const [currentDateTime, setCurrentDateTime] = useState({
    dateStr: '',
    timeStr: '',
  });

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const datePart = now.toLocaleDateString('ar-EG', {
        timeZone: 'Africa/Cairo',
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
      const timePart = now.toLocaleTimeString('ar-EG', {
        timeZone: 'Africa/Cairo',
        hour: '2-digit',
        minute: '2-digit',
      });
      setCurrentDateTime({
        dateStr: datePart,
        timeStr: `${timePart} · توقيت القاهرة`,
      });
    };
    updateTime();
    const interval = setInterval(updateTime, 30000);
    return () => clearInterval(interval);
  }, []);

  const expiringVal: number = statsData?.expiringSoon ?? 0;
  const isWaConnected = Boolean(waStatus?.connected);
  const apiRoot = process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || 'http://localhost:5000';

  return (
    <header
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '18px 36px',
        borderBottom: '1px solid var(--border-color)',
        flexWrap: 'wrap',
        gap: 12,
      }}
    >
      <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-heading)', margin: 0 }}>{title}</h1>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <ThemeToggle />
        <span
          style={{
            background: cashier?.shiftType === 'GIRLS' ? '#3d1a2d' : '#1d2c47',
            color: cashier?.shiftType === 'GIRLS' ? '#f472b6' : '#60a5fa',
            border: `1px solid ${cashier?.shiftType === 'GIRLS' ? 'rgba(244,114,182,0.3)' : 'rgba(96,165,250,0.3)'}`,
            borderRadius: 8,
            padding: '4px 14px',
            fontSize: 12,
            fontWeight: 800,
            letterSpacing: '0.5px',
          }}
        >
          {cashier?.shiftType || (cashier?.role === 'admin' ? 'ADMIN' : 'BOYS')}
        </span>

        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <button
            onClick={() => router.push('/expiring-soon')}
            title="الاشتراكات المنتهية قريباً"
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-muted)',
              display: 'flex',
              alignItems: 'center',
              padding: 6,
              cursor: 'pointer',
            }}
          >
            <BellIcon style={{ width: 20, height: 20 }} />
          </button>
          {expiringVal > 0 && (
            <span
              style={{
                position: 'absolute',
                top: -2,
                right: -2,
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
          title="اضغط لعرض حالة ربط الواتساب"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            background: isWaConnected ? 'rgba(34, 197, 94, 0.12)' : 'rgba(245, 158, 11, 0.12)',
            border: `1px solid ${isWaConnected ? 'rgba(34, 197, 94, 0.25)' : 'rgba(245, 158, 11, 0.3)'}`,
            borderRadius: 20,
            padding: '5px 14px',
            color: isWaConnected ? '#22c55e' : '#fbbf24',
            fontSize: 12,
            fontWeight: 700,
          }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: isWaConnected ? '#22c55e' : '#fbbf24',
              boxShadow: `0 0 8px ${isWaConnected ? '#22c55e' : '#fbbf24'}`,
            }}
          />
          {isWaConnected ? 'واتساب متصل' : 'ربط الواتساب'}
        </button>

        <div style={{ textAlign: 'left', lineHeight: 1.3 }}>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{currentDateTime.dateStr}</div>
          <div style={{ fontSize: 11, color: '#55586d' }}>{currentDateTime.timeStr}</div>
        </div>
      </div>
    </header>
  );
};

export default TopHeader;
