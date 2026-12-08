'use client';
import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Users,
  TicketCheck,
  CircleDollarSign,
  Activity,
  TrendingUp,
  TrendingDown,
  UserPlus,
  Zap,
  ShieldCheck,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  LineChart,
  BarChart2,
  ScanLine,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useFastQuery } from '../lib/swr';
import { translateApiText, formatCurrencyLabel } from '../lib/i18n';
import TopHeader from '../components/TopHeader';
import SingleVisitModal from '../components/SingleVisitModal';
import {
  AnimatedNumber,
  AnimatedStatEqualizer,
  MiniSparkline,
  AnimatedRingGauge,
  CumulativeRevenueChart,
} from '../components/AnimatedCharts';

const formatRelativeTime = (isoDate: string | Date, lang: 'ar' | 'en') => {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000));
  if (lang === 'en') {
    if (diffSec < 60) return 'Just now';
    const mins = Math.floor(diffSec / 60);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return `${days}d ago`;
  }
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
  const { lang, dir, isAr, pick } = useLanguage();
  const [showSingleVisitModal, setShowSingleVisitModal] = useState(false);
  const [chartMode, setChartMode] = useState<'curve' | 'bars'>('curve');

  // Live API queries
  const { data: statsData, mutate: mutateStats } = useFastQuery('/reports/dashboard');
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
  const cumulativeChart = useMemo(
    () => (Array.isArray(stats.cumulativeChart) ? stats.cumulativeChart : []),
    [stats.cumulativeChart]
  );

  const revenueSparkValues = useMemo(() => {
    const vals = cumulativeChart.slice(-8).map((p: any) => Number(p.currentCumulative || 0));
    return vals.length >= 2 ? vals : [0, 0];
  }, [cumulativeChart]);

  const retentionPct = totalMembersVal > 0 ? Math.min(100, Math.round((activeSubsVal / totalMembersVal) * 100)) : 0;

  const displayName = cashier?.name || pick('الإدارة العامة', 'Operations Admin');
  const roleLabel =
    cashier?.role === 'admin'
      ? pick('الإدارة العامة', 'Administration')
      : cashier?.role === 'trainer'
      ? pick('طاقم التدريب', 'Training Staff')
      : pick('مسؤول الكاشير', 'Front Desk Cashier');

  const [greetingPrefix, setGreetingPrefix] = useState('مرحباً بك');

  useEffect(() => {
    const updateGreeting = () => {
      const cairoHour = Number(
        new Date().toLocaleString('en-US', { timeZone: 'Africa/Cairo', hour: 'numeric', hour12: false })
      );
      if (lang === 'en') {
        setGreetingPrefix(cairoHour < 12 ? 'Good morning' : 'Good evening');
      } else {
        setGreetingPrefix(cairoHour < 12 ? 'صباح الخير' : 'مساء الخير');
      }
    };
    updateGreeting();
    const interval = setInterval(updateGreeting, 60000);
    return () => clearInterval(interval);
  }, [lang]);

  const currency = formatCurrencyLabel(lang);
  const NavArrow = isAr ? ArrowLeft : ArrowRight;

  const renderGrowthBadge = (pct: number) => {
    const isPositive = pct >= 0;
    const TrendIcon = isPositive ? TrendingUp : TrendingDown;
    return (
      <div
        className="tabular-nums"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 5,
          fontSize: 11,
          color: isPositive ? '#a3e635' : '#f87171',
          background: isPositive ? 'rgba(163, 230, 53, 0.1)' : 'rgba(248, 113, 113, 0.1)',
          border: `1px solid ${isPositive ? 'rgba(163, 230, 53, 0.22)' : 'rgba(248, 113, 113, 0.22)'}`,
          padding: '3px 8px',
          borderRadius: 999,
          fontWeight: 700,
          marginTop: 12,
        }}
      >
        <TrendIcon size={12} strokeWidth={2.3} />
        <span>
          {Math.abs(pct)}% {pick('عن الشهر الماضي', 'vs last month')}
        </span>
      </div>
    );
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-dark)', color: 'var(--text-main)', direction: dir }}>
      <TopHeader title={pick('الرئيسية', 'Dashboard')} />

      {/* Main Content */}
      <main style={{ padding: '26px 36px 40px' }}>
        {/* Executive Welcome Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 24,
            flexWrap: 'wrap',
            gap: 16,
            padding: '18px 22px',
            borderRadius: 16,
            background: 'linear-gradient(135deg, rgba(163, 230, 53, 0.06) 0%, var(--bg-card) 55%)',
            border: '1px solid var(--border-color)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: 12,
                background: 'rgba(163, 230, 53, 0.12)',
                border: '1px solid rgba(163, 230, 53, 0.28)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#a3e635',
                flexShrink: 0,
              }}
            >
              <ShieldCheck size={22} strokeWidth={2} />
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 19, fontWeight: 800, color: 'var(--text-heading)', letterSpacing: '-0.2px' }}>
                  {greetingPrefix}،{' '}
                  <span style={{ color: '#a3e635' }}>{displayName}</span>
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
                    background: 'rgba(255, 255, 255, 0.06)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <Zap size={11} style={{ color: '#a3e635' }} />
                  {roleLabel}
                </span>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 12,
                  color: 'var(--text-muted)',
                  marginTop: 5,
                }}
              >
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: '50%',
                    background: '#a3e635',
                    boxShadow: '0 0 8px #a3e635',
                    display: 'inline-block',
                  }}
                />
                <span>
                  {pick(
                    'نظرة مباشرة على الأعضاء والاشتراكات وحركة النادي اليومية',
                    'Live overview of club memberships, check-ins, and monthly revenue'
                  )}
                </span>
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
                padding: '10px 18px',
                fontWeight: 800,
                fontSize: 13,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
              }}
            >
              <UserPlus size={16} strokeWidth={2.2} />
              <span>{pick('إضافة عضو', 'Add Member')}</span>
            </button>
            <button
              onClick={() => router.push('/attendance')}
              style={{
                background: 'var(--bg-input)',
                color: 'var(--text-heading)',
                border: '1px solid var(--border-color)',
                borderRadius: 10,
                padding: '10px 16px',
                fontWeight: 600,
                fontSize: 13,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
              }}
            >
              <ScanLine size={15} strokeWidth={2} style={{ color: '#a3e635' }} />
              <span>{pick('تسجيل حضور', 'Check-in')}</span>
            </button>
          </div>
        </div>

        {/* KPI Cards Row (4 cards with live kinetic equalizers & sparkline) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(225px, 1fr))',
            gap: 16,
            marginBottom: 24,
          }}
        >
          {/* Card 1: Total Members */}
          <div
            className="card-animate-in"
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: 16,
              padding: '20px 22px',
              textAlign: isAr ? 'right' : 'left',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <span style={{ fontSize: 12.5, color: 'var(--text-muted)', fontWeight: 600 }}>
                {pick('إجمالي الأعضاء', 'Total Members')}
              </span>
              <span
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 9,
                  background: 'rgba(163, 230, 53, 0.1)',
                  border: '1px solid rgba(163, 230, 53, 0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#a3e635',
                }}
              >
                <Users size={16} strokeWidth={2} />
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
              <div style={{ fontSize: 31, fontWeight: 800, color: 'var(--text-heading)', lineHeight: 1 }}>
                <AnimatedNumber value={totalMembersVal} />
              </div>
              <AnimatedStatEqualizer color="#a3e635" bars={5} height={26} />
            </div>

            {renderGrowthBadge(membersGrowth)}
          </div>

          {/* Card 2: Active Subscriptions */}
          <div
            className="card-animate-in"
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: 16,
              padding: '20px 22px',
              textAlign: isAr ? 'right' : 'left',
              animationDelay: '70ms',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <span style={{ fontSize: 12.5, color: 'var(--text-muted)', fontWeight: 600 }}>
                {pick('الاشتراكات النشطة', 'Active Subscriptions')}
              </span>
              <span
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 9,
                  background: 'rgba(163, 230, 53, 0.1)',
                  border: '1px solid rgba(163, 230, 53, 0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#a3e635',
                }}
              >
                <TicketCheck size={16} strokeWidth={2} />
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
              <div style={{ fontSize: 31, fontWeight: 800, color: 'var(--text-heading)', lineHeight: 1 }}>
                <AnimatedNumber value={activeSubsVal} />
              </div>
              <AnimatedStatEqualizer color="#84cc16" bars={5} height={26} />
            </div>

            {renderGrowthBadge(subsGrowth)}
          </div>

          {/* Card 3: Monthly Revenue (with live MiniSparkline) */}
          <div
            className="card-animate-in"
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: 16,
              padding: '20px 22px',
              textAlign: isAr ? 'right' : 'left',
              animationDelay: '140ms',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <span style={{ fontSize: 12.5, color: 'var(--text-muted)', fontWeight: 600 }}>
                {pick('إيرادات الشهر', 'Monthly Revenue')}
              </span>
              <span
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 9,
                  background: 'rgba(163, 230, 53, 0.1)',
                  border: '1px solid rgba(163, 230, 53, 0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#a3e635',
                }}
              >
                <CircleDollarSign size={16} strokeWidth={2} />
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--text-heading)', lineHeight: 1, whiteSpace: 'nowrap' }}>
                <AnimatedNumber value={monthRevVal} />{' '}
                <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>{currency}</span>
              </div>
              <div style={{ width: 78, flexShrink: 0 }}>
                <MiniSparkline values={revenueSparkValues} color="#a3e635" height={30} />
              </div>
            </div>

            {renderGrowthBadge(revGrowth)}
          </div>

          {/* Card 4: Today's Attendance */}
          <div
            className="card-animate-in"
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: 16,
              padding: '20px 22px',
              textAlign: isAr ? 'right' : 'left',
              animationDelay: '210ms',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <span style={{ fontSize: 12.5, color: 'var(--text-muted)', fontWeight: 600 }}>
                {pick('حضور اليوم', "Today's Attendance")}
              </span>
              <span
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 9,
                  background: 'rgba(74, 222, 128, 0.1)',
                  border: '1px solid rgba(74, 222, 128, 0.22)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#4ade80',
                }}
              >
                <Activity size={16} strokeWidth={2} />
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
              <div style={{ fontSize: 31, fontWeight: 800, color: 'var(--text-heading)', lineHeight: 1 }}>
                <AnimatedNumber value={todayAttVal} />
              </div>
              <AnimatedStatEqualizer color="#4ade80" bars={6} height={26} active={activeNowVal > 0 || todayAttVal > 0} />
            </div>

            <div
              className="tabular-nums"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 11,
                color: '#4ade80',
                background: 'rgba(74, 222, 128, 0.1)',
                border: '1px solid rgba(74, 222, 128, 0.22)',
                padding: '3px 9px',
                borderRadius: 999,
                fontWeight: 700,
                marginTop: 12,
              }}
            >
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#4ade80' }} />
              <span>
                {activeNowVal} {pick('متواجدون الآن', 'active inside now')}
              </span>
            </div>
          </div>
        </div>

        {/* Middle Row: Animated Live Chart + Right Activity / Quick Actions Stack */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 2.1fr) minmax(275px, 1fr)',
            gap: 16,
            marginBottom: 24,
          }}
        >
          {/* Chart Card */}
          <div
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: 16,
              padding: '22px 26px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18, flexWrap: 'wrap', gap: 12 }}>
              <div>
                <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-heading)' }}>
                  {pick('نمو الإيرادات التراكمي', 'Cumulative Revenue Growth')}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 3 }}>
                  {translateApiText(stats.currentMonthLabel || pick('الشهر الحالي', 'Current Month'), lang)}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                {chartMode === 'curve' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: 'var(--text-muted)' }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#a3e635', display: 'inline-block' }} />
                      {translateApiText(stats.currentMonthLabel || pick('هذا الشهر', 'This Month'), lang)}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: 'var(--text-muted)' }}>
                      <span style={{ width: 14, height: 2, borderBottom: '2px dashed #64748b', display: 'inline-block' }} />
                      {translateApiText(stats.prevMonthLabel || pick('الشهر الماضي', 'Last Month'), lang)}
                    </div>
                  </div>
                )}

                {/* Chart Mode Switcher: Curve / Bars */}
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 2,
                    padding: 3,
                    borderRadius: 9,
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setChartMode('curve')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '4px 10px',
                      borderRadius: 6,
                      fontSize: 11,
                      fontWeight: 700,
                      background: chartMode === 'curve' ? 'var(--btn-primary-bg)' : 'transparent',
                      color: chartMode === 'curve' ? 'var(--btn-primary-text)' : 'var(--text-muted)',
                    }}
                  >
                    <LineChart size={13} />
                    <span>{pick('منحنى', 'Curve')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMode('bars')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '4px 10px',
                      borderRadius: 6,
                      fontSize: 11,
                      fontWeight: 700,
                      background: chartMode === 'bars' ? 'var(--btn-primary-bg)' : 'transparent',
                      color: chartMode === 'bars' ? 'var(--btn-primary-text)' : 'var(--text-muted)',
                    }}
                  >
                    <BarChart2 size={13} />
                    <span>{pick('أعمدة', 'Bars')}</span>
                  </button>
                </div>
              </div>
            </div>

            <CumulativeRevenueChart
              data={cumulativeChart}
              currentLabel={stats.currentMonthLabel || pick('هذا الشهر', 'This Month')}
              prevLabel={stats.prevMonthLabel || pick('الشهر الماضي', 'Last Month')}
              height={185}
              animKey={stats.currentMonthLabel || 'dash'}
              mode={chartMode}
            />
          </div>

          {/* Right Stack */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Quick Actions */}
            <div
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: 16,
                padding: '18px 20px',
                textAlign: isAr ? 'right' : 'left',
              }}
            >
              <div style={{ fontSize: 14.5, fontWeight: 800, color: 'var(--text-heading)', marginBottom: 12 }}>
                {pick('إجراءات سريعة', 'Quick Actions')}
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  onClick={() => router.push('/members')}
                  style={{
                    flex: 1,
                    background: 'var(--btn-primary-bg)',
                    border: '1px solid var(--btn-primary-border)',
                    color: 'var(--btn-primary-text)',
                    borderRadius: 9,
                    padding: '10px 8px',
                    fontWeight: 800,
                    fontSize: 12.5,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  <UserPlus size={14} strokeWidth={2.3} />
                  <span>{pick('عضو جديد', 'New Member')}</span>
                </button>
                <button
                  onClick={() => setShowSingleVisitModal(true)}
                  style={{
                    flex: 1,
                    background: 'var(--bg-input)',
                    color: 'var(--text-main)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 9,
                    padding: '10px 8px',
                    fontWeight: 600,
                    fontSize: 12.5,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  <Zap size={14} style={{ color: '#a3e635' }} />
                  <span>{pick('حصة فردية', 'Single Visit')}</span>
                </button>
              </div>
            </div>

            {/* Live Membership Engagement Ring */}
            <div
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: 16,
                padding: '16px 20px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 14,
              }}
            >
              <div style={{ textAlign: isAr ? 'right' : 'left' }}>
                <div style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--text-heading)', marginBottom: 4 }}>
                  {pick('نسبة الأعضاء النشطين', 'Active Membership Rate')}
                </div>
                <div className="tabular-nums" style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                  {activeSubsVal} {pick('اشتراك نشط من أصل', 'active out of')} {totalMembersVal}{' '}
                  {pick('عضو', 'members')}
                </div>
                <div className="tabular-nums" style={{ fontSize: 11.5, color: '#a3e635', fontWeight: 700, marginTop: 4 }}>
                  {pick(`مبيعات اليوم: ${(stats.todayRevenue ?? 0).toLocaleString()} ${currency}`, `Today POS: ${(stats.todayRevenue ?? 0).toLocaleString()} ${currency}`)}
                </div>
              </div>
              <AnimatedRingGauge pct={retentionPct} size={82} strokeWidth={7} color="#a3e635" label={pick('نشاط', 'Active')} />
            </div>

            {/* Expiring Soon Alert Card */}
            <div
              onClick={() => router.push('/expiring-soon')}
              style={{
                background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.1) 0%, var(--bg-card) 75%)',
                border: '1px solid rgba(245, 158, 11, 0.25)',
                borderRadius: 16,
                padding: '16px 20px',
                textAlign: isAr ? 'right' : 'left',
                cursor: 'pointer',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <AlertTriangle size={16} style={{ color: '#fbbf24', flexShrink: 0 }} />
                <div className="tabular-nums" style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-heading)' }}>
                  {expiringVal} {pick('اشتراكاً تنتهي قريباً', 'expiring soon')}
                </div>
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 10 }}>
                {expiring48hVal} {pick('أعضاء تنتهي اشتراكاتهم خلال 48 ساعة.', 'memberships expire within 48 hours.')}
              </div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, color: '#fbbf24' }}>
                <span>{pick('عرض قائمة التجديدات', 'View renewals')}</span>
                <NavArrow size={14} />
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Row: Recent Members + Recent Activities */}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.9fr) minmax(260px, 1fr)', gap: 16 }}>
          {/* Recent Members Table */}
          <div
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: 16,
              padding: '22px 24px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-heading)' }}>
                {pick('أحدث الأعضاء', 'Recent Members')}
              </div>
              <Link
                href="/members"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  fontSize: 12,
                  color: '#a3e635',
                  textDecoration: 'none',
                  fontWeight: 700,
                }}
              >
                <span>{pick('عرض الكل', 'View all')}</span>
                <NavArrow size={13} />
              </Link>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: isAr ? 'right' : 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                    <th style={{ padding: '8px 12px', fontSize: 11, color: '#64748b', fontWeight: 600 }}>
                      {pick('العضو', 'Member')}
                    </th>
                    <th style={{ padding: '8px 12px', fontSize: 11, color: '#64748b', fontWeight: 600 }}>
                      {pick('الباقة', 'Plan')}
                    </th>
                    <th style={{ padding: '8px 12px', fontSize: 11, color: '#64748b', fontWeight: 600 }}>
                      {pick('تاريخ الانضمام', 'Joined')}
                    </th>
                    <th style={{ padding: '8px 12px', fontSize: 11, color: '#64748b', fontWeight: 600, textAlign: isAr ? 'left' : 'right' }}>
                      {pick('الحالة', 'Status')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {recentMembers.map((member: any, idx: number) => (
                    <tr
                      key={member._id}
                      onClick={() => router.push(`/members/${member._id}/profile`)}
                      style={{
                        borderBottom: idx < recentMembers.length - 1 ? '1px solid rgba(255, 255, 255, 0.04)' : 'none',
                        cursor: 'pointer',
                      }}
                    >
                      <td style={{ padding: '13px 12px', fontSize: 13, fontWeight: 700, color: 'var(--text-heading)' }}>
                        {member.name}
                      </td>
                      <td style={{ padding: '13px 12px', fontSize: 12, color: 'var(--text-muted)' }}>
                        {translateApiText(member.planName, lang)}
                      </td>
                      <td className="tabular-nums" style={{ padding: '13px 12px', fontSize: 12, color: 'var(--text-muted)' }}>
                        {new Date(member.joinedAt).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US')}
                      </td>
                      <td style={{ padding: '13px 12px', textAlign: isAr ? 'left' : 'right' }}>
                        <span
                          style={{
                            background: member.isActive ? 'rgba(163, 230, 53, 0.12)' : 'rgba(239, 68, 68, 0.14)',
                            color: member.isActive ? '#a3e635' : '#f87171',
                            border: `1px solid ${member.isActive ? 'rgba(163, 230, 53, 0.28)' : 'rgba(239, 68, 68, 0.28)'}`,
                            borderRadius: 6,
                            padding: '3px 11px',
                            fontSize: 11,
                            fontWeight: 700,
                            display: 'inline-block',
                          }}
                        >
                          {translateApiText(member.status, lang)}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {recentMembers.length === 0 && (
                    <tr>
                      <td colSpan={4} style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)', fontSize: 13 }}>
                        {pick('لا يوجد أعضاء مسجلين بعد', 'No members registered yet')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent Activities */}
          <div
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: 16,
              padding: '22px 22px',
            }}
          >
            <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-heading)', marginBottom: 18 }}>
              {pick('آخر النشاطات', 'Recent Activity')}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
              {recentActivities.map((act: any, idx: number) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                    <span
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        background: act.accent === '#818cf8' ? '#a3e635' : act.accent === '#00d4ff' ? '#4ade80' : act.accent || '#a3e635',
                        marginTop: 6,
                        display: 'inline-block',
                        flexShrink: 0,
                      }}
                    />
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-heading)' }}>
                        {translateApiText(act.title, lang)}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                        {translateApiText(act.subtitle, lang)}
                      </div>
                    </div>
                  </div>
                  <span style={{ fontSize: 11, color: '#64748b', whiteSpace: 'nowrap' }}>
                    {formatRelativeTime(act.timestamp, lang)}
                  </span>
                </div>
              ))}
              {recentActivities.length === 0 && (
                <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-muted)', fontSize: 12 }}>
                  {pick('لا توجد نشاطات حديثة بعد', 'No recent activity yet')}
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
