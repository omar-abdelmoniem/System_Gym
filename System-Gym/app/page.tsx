'use client';
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '../context/AuthContext';
import { useFastQuery } from '../lib/swr';
import SingleVisitModal from '../components/SingleVisitModal';
import { AnimatedNumber, CumulativeRevenueChart } from '../components/AnimatedCharts';
import { BellIcon, ShieldCheckIcon, BoltIcon } from '@heroicons/react/24/outline';
import ThemeToggle from '../components/ThemeToggle';

const formatRelativeArabic = (isoDate: string | Date) => {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000));
  if (diffSec < 60) return 'الآن';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `منذ ${mins} ${mins === 1 ? 'دقيقة' : mins === 2 ? 'دقيقتين' : mins <= 10 ? 'دقائق' : 'دقيقة'}`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `منذ ${hrs} ${hrs === 1 ? 'ساعة' : hrs === 2 ? 'ساعتين' : hrs <= 10 ? 'ساعات' : 'ساعة'}`;
  const days = Math.floor(hrs / 24);
  return `منذ ${days} ${days === 1 ? 'يوم' : days === 2 ? 'يومين' : 'أيام'}`;
};

export default function DashboardPage() {
  const router = useRouter();
  const { cashier } = useAuth();
  const [showSingleVisitModal, setShowSingleVisitModal] = useState(false);
  const [currentDateTime, setCurrentDateTime] = useState({
    dateStr: '',
    timeStr: '',
  });

  // Live API queries
  const { data: statsData, mutate: mutateStats } = useFastQuery('/reports/dashboard');
  const { data: waStatus } = useFastQuery('/whatsapp/status', { refreshInterval: 30000 });

  const stats = statsData || {};

  const totalMembersVal = stats.totalMembers ?? 0;
  const activeSubsVal = stats.activeSubscriptions ?? 0;
  const monthRevVal = stats.thisMonthRevenue ?? 0;
  const todayAttVal = stats.todayAttendance ?? 0;
  const activeNowVal = stats.activeNow ?? 0;
  const expiringVal = stats.expiringSoon ?? 0;
  const expiring48hVal = stats.expiringIn48h ?? 0;

  const membersGrowth = stats.membersGrowthPct ?? 0;
  const subsGrowth = stats.subsGrowthPct ?? 0;
  const revGrowth = stats.revenueGrowthPct ?? 0;

  const recentMembers: any[] = Array.isArray(stats.recentMembers) ? stats.recentMembers : [];
  const recentActivities: any[] = Array.isArray(stats.recentActivities) ? stats.recentActivities : [];
  const cumulativeChart = Array.isArray(stats.cumulativeChart) ? stats.cumulativeChart : [];

  const displayName = cashier?.name || 'الإدارة العامة';
  const roleLabel =
    cashier?.role === 'admin'
      ? 'الإدارة العامة'
      : cashier?.role === 'trainer'
      ? 'طاقم التدريب'
      : 'مسؤول الكاشير';
  const [greetingPrefix, setGreetingPrefix] = useState('مرحباً بك');
  const isWaConnected = Boolean(waStatus?.connected);
  const apiRoot = process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || 'http://localhost:5000';

  // Real-time Cairo clock
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const cairoHour = Number(
        now.toLocaleString('en-US', { timeZone: 'Africa/Cairo', hour: 'numeric', hour12: false })
      );
      setGreetingPrefix(cairoHour < 12 ? 'صباح الخير' : 'مساء الخير');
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

  const renderGrowthBadge = (pct: number) => {
    const isPositive = pct >= 0;
    return (
      <div style={{ fontSize: 11, color: isPositive ? '#22c55e' : '#f87171', fontWeight: 700, marginTop: 12 }}>
        {isPositive ? '↑' : '↓'} {Math.abs(pct)}% مقارنة بالشهر الماضي
      </div>
    );
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-dark)', color: 'var(--text-main)', direction: 'rtl' }}>
      {/* Top Bar */}
      <header style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '18px 36px',
        borderBottom: '1px solid var(--border-color)',
        flexWrap: 'wrap',
        gap: 12,
      }}>
        <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-heading)', margin: 0 }}>الرئيسية</h1>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <ThemeToggle />
          {/* Shift Badge */}
          <span style={{
            background: cashier?.shiftType === 'GIRLS' ? '#3d1a2d' : '#1d2c47',
            color: cashier?.shiftType === 'GIRLS' ? '#f472b6' : '#60a5fa',
            border: `1px solid ${cashier?.shiftType === 'GIRLS' ? 'rgba(244,114,182,0.3)' : 'rgba(96,165,250,0.3)'}`,
            borderRadius: 8,
            padding: '4px 14px',
            fontSize: 12,
            fontWeight: 800,
            letterSpacing: '0.5px',
          }}>
            {cashier?.shiftType || (cashier?.role === 'admin' ? 'ADMIN' : 'BOYS')}
          </span>

          {/* Notification Bell with live expiring count */}
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <button
              onClick={() => router.push('/expiring-soon')}
              title="الاشتراكات المنتهية قريباً"
              style={{
                background: 'transparent',
                color: 'var(--text-muted)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 6,
              }}
            >
              <BellIcon style={{ width: 20, height: 20 }} />
            </button>
            {expiringVal > 0 && (
              <span style={{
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
              }}>
                {expiringVal}
              </span>
            )}
          </div>

          {/* Live WhatsApp Status Pill */}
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
            <span style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: isWaConnected ? '#22c55e' : '#fbbf24',
              boxShadow: `0 0 8px ${isWaConnected ? '#22c55e' : '#fbbf24'}`,
            }} />
            {isWaConnected ? 'واتساب متصل' : 'ربط الواتساب'}
          </button>

          {/* Cairo Time */}
          <div style={{ textAlign: 'left', lineHeight: 1.3 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{currentDateTime.dateStr}</div>
            <div style={{ fontSize: 11, color: '#55586d' }}>{currentDateTime.timeStr}</div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main style={{ padding: '28px 36px 40px' }}>
        {/* Executive Welcome Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 28,
            flexWrap: 'wrap',
            gap: 16,
            padding: '18px 22px',
            borderRadius: 16,
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: 13,
                background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.2), rgba(0, 212, 255, 0.14))',
                border: '1px solid rgba(255, 255, 255, 0.24)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--accent-purple)',
                flexShrink: 0,
              }}
            >
              <ShieldCheckIcon style={{ width: 24, height: 24 }} />
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-heading)', letterSpacing: '-0.2px' }}>
                  {greetingPrefix}،{' '}
                  <span
                    style={{
                      background: 'linear-gradient(135deg, #ffffff 0%, #a1a1aa 100%)',
                      WebkitBackgroundClip: 'text',
                      WebkitTextFillColor: 'transparent',
                    }}
                  >
                    {displayName}
                  </span>
                </span>

                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '3px 10px',
                    borderRadius: 999,
                    background: 'rgba(255, 255, 255, 0.09)',
                    border: '1px solid rgba(255, 255, 255, 0.09)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <BoltIcon style={{ width: 12, height: 12 }} />
                  {roleLabel}
                </span>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 12.5,
                  color: 'var(--text-muted)',
                  marginTop: 5,
                }}
              >
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: '50%',
                    background: '#22c55e',
                    display: 'inline-block',
                  }}
                />
                <span>لوحة القيادة التنفيذية · ملخص الأداء المباشر للجيم</span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              onClick={() => router.push('/members')}
              style={{
                background: 'var(--btn-primary-bg)',
                border: '1px solid var(--btn-primary-border)',
                color: 'var(--btn-primary-text)',
                borderRadius: 10,
                padding: '10px 20px',
                fontWeight: 700,
                fontSize: 13,
              }}
            >
              + إضافة عضو
            </button>
            <button
              onClick={() => router.push('/attendance')}
              style={{
                background: 'var(--bg-input)',
                color: 'var(--text-heading)',
                border: '1px solid var(--border-color)',
                borderRadius: 10,
                padding: '10px 18px',
                fontWeight: 600,
                fontSize: 13,
              }}
            >
              تسجيل حضور
            </button>
          </div>
        </div>

        {/* KPI Cards Row (4 cards) */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: 16,
          marginBottom: 24,
        }}>
          {/* Card 1 */}
          <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: '22px 24px', textAlign: 'right' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 12 }}>إجمالي الأعضاء</div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--btn-primary-text)', lineHeight: 1 }}>
                <AnimatedNumber value={totalMembersVal} />
              </div>
              <span style={{ width: 3, height: 26, background: 'var(--btn-primary-bg)', borderRadius: 2 }} />
            </div>
            {renderGrowthBadge(membersGrowth)}
          </div>

          {/* Card 2 */}
          <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: '22px 24px', textAlign: 'right', animationDelay: '70ms' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 12 }}>الاشتراكات النشطة</div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--btn-primary-text)', lineHeight: 1 }}>
                <AnimatedNumber value={activeSubsVal} />
              </div>
              <span style={{ width: 3, height: 26, background: 'var(--btn-primary-bg)', borderRadius: 2 }} />
            </div>
            {renderGrowthBadge(subsGrowth)}
          </div>

          {/* Card 3 */}
          <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: '22px 24px', textAlign: 'right', animationDelay: '140ms' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 12 }}>إيرادات الشهر</div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--btn-primary-text)', lineHeight: 1 }}>
                <AnimatedNumber value={monthRevVal} />
              </div>
              <span style={{ width: 3, height: 26, background: 'var(--btn-primary-bg)', borderRadius: 2 }} />
            </div>
            {renderGrowthBadge(revGrowth)}
          </div>

          {/* Card 4 */}
          <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: '22px 24px', textAlign: 'right', animationDelay: '210ms' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 12 }}>حضور اليوم</div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-heading)', lineHeight: 1 }}>
                <AnimatedNumber value={todayAttVal} />
              </div>
              <span style={{ width: 3, height: 26, background: '#00d4ff', borderRadius: 2 }} />
            </div>
            <div style={{ fontSize: 11, color: '#00d4ff', fontWeight: 700, marginTop: 12 }}>
              {activeNowVal} عضواً متواجد حالياً
            </div>
          </div>
        </div>

        {/* Middle Row: Animated Live Chart + Quick Actions */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 2.1fr) minmax(260px, 1fr)',
          gap: 16,
          marginBottom: 24,
        }}>
          {/* Chart Card */}
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 16,
            padding: '24px 28px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18, flexWrap: 'wrap', gap: 10 }}>
              <div>
                <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-heading)' }}>نمو الإيرادات التراكمي</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{stats.currentMonthLabel || 'الشهر الحالي'} •</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-muted)' }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--btn-primary-bg)', display: 'inline-block' }} />
                  border: '1px solid var(--btn-primary-border)',
                  {stats.currentMonthLabel || 'هذا الشهر'}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-muted)' }}>
                  <span style={{ width: 14, height: 2, borderBottom: '2px dashed #00d4ff', display: 'inline-block' }} />
                  {stats.prevMonthLabel || 'الشهر الماضي'}
                </div>
              </div>
            </div>

            <CumulativeRevenueChart
              data={cumulativeChart}
              currentLabel={stats.currentMonthLabel || 'هذا الشهر'}
              prevLabel={stats.prevMonthLabel || 'الشهر الماضي'}
              height={170}
              animKey={stats.currentMonthLabel || 'dash'}
            />
          </div>

          {/* Right Stack */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Quick Actions */}
            <div style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: 16,
              padding: '22px 20px',
              textAlign: 'right',
            }}>
              <div style={{ fontSize: 15, fontWeight: 800, color: '#ffffff', marginBottom: 14 }}>ابدأ من هنا</div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  onClick={() => router.push('/members')}
                  style={{
                    flex: 1,
                    background: 'var(--btn-primary-bg)',
                    border: '1px solid var(--btn-primary-border)',
                    color: 'var(--btn-primary-text)',
                    borderRadius: 8,
                    padding: '10px 0',
                    fontWeight: 700,
                    fontSize: 13,
                  }}
                >
                  + عضو جديد
                </button>
                <button
                  onClick={() => setShowSingleVisitModal(true)}
                  style={{
                    flex: 1,
                    background: '#202330',
                    color: '#ffffff',
                    border: '1px solid var(--border-color)',
                    borderRadius: 8,
                    padding: '10px 0',
                    fontWeight: 600,
                    fontSize: 13,
                  }}
                >
                  حصة فردية
                </button>
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'center', marginTop: 14 }}>
                إدارة أسرع. وقت أكثر لأعضائك.
              </div>
            </div>

            {/* Expiring Soon Alert Card */}
            <div
              onClick={() => router.push('/expiring-soon')}
              style={{
                background: '#281622',
                border: '1px solid rgba(244, 63, 94, 0.25)',
                borderRadius: 16,
                padding: '22px 20px',
                textAlign: 'right',
                cursor: 'pointer',
              }}
            >
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-heading)', marginBottom: 4 }}>
                {expiringVal} اشتراكاً تنتهي قريباً
              </div>
              <div style={{ fontSize: 12, color: '#d890a8', marginBottom: 16 }}>
                {expiring48hVal} أعضاء تنتهي اشتراكاتهم خلال 48 ساعة.
              </div>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#e284a0' }}>
                عرض قائمة التجديدات ←
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Row: Recent Members + Recent Activities */}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.9fr) minmax(260px, 1fr)', gap: 16 }}>
          {/* Recent Members Table */}
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 16,
            padding: '24px 26px',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-heading)' }}>أحدث الأعضاء</div>
              <Link href="/members" style={{ fontSize: 12, color: 'var(--text-muted)', textDecoration: 'none', fontWeight: 600 }}>
                عرض الكل ←
              </Link>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'right' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                    <th style={{ padding: '8px 12px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>العضو</th>
                    <th style={{ padding: '8px 12px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>الباقة</th>
                    <th style={{ padding: '8px 12px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>تاريخ الانضمام</th>
                    <th style={{ padding: '8px 12px', fontSize: 11, color: '#60637a', fontWeight: 600, textAlign: 'left' }}>الحالة</th>
                  </tr>
                </thead>
                <tbody>
                  {recentMembers.map((member: any, idx: number) => (
                    <tr
                      key={member._id}
                      onClick={() => router.push(`/members/${member._id}/profile`)}
                      style={{
                        borderBottom: idx < recentMembers.length - 1 ? '1px solid rgba(255, 255, 255, 0.03)' : 'none',
                        cursor: 'pointer',
                      }}
                    >
                      <td style={{ padding: '14px 12px', fontSize: 13, fontWeight: 700, color: 'var(--text-heading)' }}>{member.name}</td>
                      <td style={{ padding: '14px 12px', fontSize: 12, color: 'var(--text-muted)' }}>{member.planName}</td>
                      <td style={{ padding: '14px 12px', fontSize: 12, color: 'var(--text-muted)' }}>
                        {new Date(member.joinedAt).toLocaleDateString('ar-EG')}
                      </td>
                      <td style={{ padding: '14px 12px', textAlign: 'left' }}>
                        <span style={{
                          background: member.isActive ? '#143323' : 'rgba(239, 68, 68, 0.14)',
                          color: member.isActive ? '#22c55e' : '#f87171',
                          border: `1px solid ${member.isActive ? 'rgba(34, 197, 94, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                          borderRadius: 6,
                          padding: '3px 12px',
                          fontSize: 11,
                          fontWeight: 700,
                          display: 'inline-block',
                        }}>
                          {member.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {recentMembers.length === 0 && (
                    <tr>
                      <td colSpan={4} style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)', fontSize: 13 }}>
                        لا يوجد أعضاء مسجلين بعد
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent Activities */}
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 16,
            padding: '24px 22px',
          }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-heading)', marginBottom: 18 }}>آخر النشاطات</div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {recentActivities.map((act: any, idx: number) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                    <span style={{
                      width: 7,
                      height: 7,
                      borderRadius: '50%',
                      background: act.accent || 'var(--accent-purple)',
                      marginTop: 6,
                      display: 'inline-block',
                      flexShrink: 0,
                    }} />
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-heading)' }}>{act.title}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{act.subtitle}</div>
                    </div>
                  </div>
                  <span style={{ fontSize: 11, color: '#60637a', whiteSpace: 'nowrap' }}>
                    {formatRelativeArabic(act.timestamp)}
                  </span>
                </div>
              ))}
              {recentActivities.length === 0 && (
                <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-muted)', fontSize: 12 }}>
                  لا توجد نشاطات حديثة بعد
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <SingleVisitModal
        open={showSingleVisitModal}
        onClose={() => setShowSingleVisitModal(false)}
        onSuccess={() => mutateStats()}
      />
    </div>
  );
}
