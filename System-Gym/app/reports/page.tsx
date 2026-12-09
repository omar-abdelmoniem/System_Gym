'use client';

import React, { useEffect, useState, useMemo } from 'react';
import api from '../../lib/axios';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { formatCurrencyLabel, translateApiText } from '../../lib/i18n';
import { getLocalDateString } from '../../lib/qrUtils';
import TopHeader from '../../components/TopHeader';
import {
  AnimatedNumber,
  AnimatedStatEqualizer,
  CumulativeRevenueChart,
  AnimatedBarChart,
  AnimatedProgressBar,
} from '../../components/AnimatedCharts';
import { Download, FileText, BarChart3 } from 'lucide-react';

const ARABIC_MONTHS = [
  '', 'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];

const ENGLISH_MONTHS = [
  '', 'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const CATEGORY_LABELS_AR: Record<string, string> = {
  subscription: 'اشتراكات أعضاء',
  single_visit: 'حصص فردية',
  renewal: 'تجديد اشتراكات',
  coach_salary: 'رواتب كباتن',
  rent: 'إيجار',
  equipment: 'معدات الجيم',
  electricity: 'كهرباء',
  water: 'مياه',
  maintenance: 'صيانة',
  salaries: 'رواتب عمالة',
  marketing: 'تسويق',
  store: 'مبيعات المتجر',
  sales: 'مبيعات المتجر',
  other: 'أخرى',
};

const CATEGORY_LABELS_EN: Record<string, string> = {
  subscription: 'Subscriptions',
  single_visit: 'Single Visits',
  renewal: 'Renewals',
  coach_salary: 'Coach Salaries',
  rent: 'Rent',
  equipment: 'Equipment',
  electricity: 'Electricity',
  water: 'Water',
  maintenance: 'Maintenance',
  salaries: 'Staff Salaries',
  marketing: 'Marketing',
  store: 'POS Store',
  sales: 'POS Store',
  other: 'Other',
};

const ReportsPage = () => {
  const { cashier } = useAuth();
  const { lang, dir, isAr, pick } = useLanguage();
  const currency = formatCurrencyLabel(lang);
  const MONTHS = isAr ? ARABIC_MONTHS : ENGLISH_MONTHS;
  const CATEGORY_LABELS = isAr ? CATEGORY_LABELS_AR : CATEGORY_LABELS_EN;
  const now = new Date();
  const [viewMode, setViewMode] = useState<'analytics' | 'daily'>('analytics');

  // Monthly Analytics State
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  // Daily Detailed State
  const [dailyDate, setDailyDate] = useState(getLocalDateString());
  const [dailyReport, setDailyReport] = useState<any>(null);
  const [dailyLoading, setDailyLoading] = useState(false);

  const loadMonthly = async (y: number, m: number) => {
    try {
      setLoading(true);
      const { data } = await api.get('/reports/monthly', {
        params: {
          year: y,
          month: m,
          shiftType: cashier?.role === 'admin' ? undefined : cashier?.shiftType,
        },
      });
      setReport(data?.data || null);
    } catch {
      setReport(null);
    } finally {
      setLoading(false);
    }
  };

  const loadDaily = async (d: string) => {
    try {
      setDailyLoading(true);
      const { data } = await api.get('/reports/daily', {
        params: {
          date: d,
          shiftType: cashier?.role === 'admin' ? undefined : cashier?.shiftType,
        },
      });
      setDailyReport(data?.data || null);
    } catch {
      setDailyReport(null);
    } finally {
      setDailyLoading(false);
    }
  };

  useEffect(() => {
    loadMonthly(year, month);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, month]);

  useEffect(() => {
    if (viewMode === 'daily') {
      loadDaily(dailyDate);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode, dailyDate]);

  // Live computed values from backend API
  const totalRevenue = report?.financial?.totalIncome ?? 0;
  const revenueGrowthPct = report?.prevFinancial?.revenueGrowthPct ?? 0;
  const renewalRate = report?.analytics?.renewalRate ?? 0;
  const avgDailyVisits = report?.attendance?.avgDailyVisits ?? 0;
  const totalVisits = report?.attendance?.totalVisits ?? 0;
  const avgMemberRevenue = report?.analytics?.avgMemberRevenue ?? 0;
  const activeSubsCount = report?.analytics?.activeSubscriptionsCount ?? 0;
  const expiringNext7Days = report?.analytics?.expiringNext7Days ?? 0;
  const peakHourRange = report?.analytics?.peakHourRange || 'جاري تحليل أوقات الذروة...';

  const cumulativeComparison = Array.isArray(report?.cumulativeComparison) ? report.cumulativeComparison : [];
  const weeklyAttendance = Array.isArray(report?.analytics?.weeklyAttendance)
    ? report.analytics.weeklyAttendance
    : ['سبت', 'أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة'].map(day => ({ day, visits: 0 }));
  const planPerformance = Array.isArray(report?.analytics?.planPerformance) ? report.analytics.planPerformance : [];
  const maxPlanAmt = Math.max(...planPerformance.map((p: any) => p.revenue || 0), 1);

  const prevMonthNum = month === 1 ? 12 : month - 1;
  const prevYearNum = month === 1 ? year - 1 : year;
  const currMonthName = MONTHS[month];
  const prevMonthName = MONTHS[prevMonthNum];

  const monthOptions = useMemo(() => {
    const opts = [];
    for (let m = 1; m <= 12; m++) {
      opts.push({ year, month: m, label: `${MONTHS[m]} ${year}` });
    }
    return opts;
  }, [year, MONTHS]);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-dark)', color: 'var(--text-main)', direction: dir }}>
      <TopHeader title={pick('التقارير', 'Reports')} />
      <main style={{ padding: '24px 36px 40px' }}>
      {/* Action Toolbar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, gap: 16, flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-heading)', margin: 0 }}>
            {pick('تحليلات الأداء والتقارير المالية', 'Performance & Financial Analytics')}
          </h2>
          <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4 }}>
            {pick('مقارنة الإيرادات الشهرية ومعدلات التجديد والحضور اليومي.', 'Monthly revenue comparison, renewals, and attendance breakdown.')}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            onClick={() => setViewMode(viewMode === 'analytics' ? 'daily' : 'analytics')}
            style={{
              background: 'var(--bg-card-hover)',
              border: '1px solid var(--border-color)',
              color: '#e2e8f0',
              padding: '9px 16px',
              borderRadius: 10,
              fontWeight: 700,
              fontSize: 12,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            {viewMode === 'analytics' ? (
              <>
                <FileText size={15} />
                {pick('التقرير اليومي المفصل', 'Daily Report')}
              </>
            ) : (
              <>
                <BarChart3 size={15} />
                {pick('لوحة التحليلات', 'Analytics View')}
              </>
            )}
          </button>

          {viewMode === 'analytics' ? (
            <>
              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-heading)',
                  padding: '9px 12px',
                  borderRadius: 10,
                  fontSize: 12,
                  fontWeight: 700,
                  fontFamily: 'Cairo, sans-serif',
                }}
              >
                {[year - 1, year, year + 1].map(y => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>

              <select
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-heading)',
                  padding: '9px 16px',
                  borderRadius: 10,
                  fontSize: 12,
                  fontWeight: 700,
                  fontFamily: 'Cairo, sans-serif',
                }}
              >
                {monthOptions.map(o => (
                  <option key={o.month} value={o.month}>{o.label}</option>
                ))}
              </select>
            </>
          ) : (
            <input
              type="date"
              value={dailyDate}
              onChange={(e) => setDailyDate(e.target.value)}
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                color: 'var(--text-heading)',
                padding: '8px 14px',
                borderRadius: 10,
                fontSize: 12,
                fontWeight: 700,
              }}
            />
          )}

          <button
            onClick={() => window.print()}
            style={{
              background: 'var(--btn-primary-bg)',
              border: '1px solid var(--btn-primary-border)',
              color: 'var(--btn-primary-text)',
              padding: '9px 18px',
              borderRadius: 10,
              fontWeight: 700,
              fontSize: 12,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Download size={15} />
            {pick('تصدير PDF', 'Export PDF')}
          </button>
        </div>
      </div>

      {viewMode === 'analytics' ? (
        <>
          {/* 4 KPI Cards */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: 16,
            marginBottom: 20,
          }}>
            <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 14, padding: '18px 20px' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 12 }}>{pick('الإيرادات', 'Revenue')}</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <div style={{ fontSize: 28, fontWeight: 900, color: 'var(--text-heading)' }}>
                  {loading ? '...' : <AnimatedNumber value={totalRevenue} />}
                </div>
                <AnimatedStatEqualizer color="#a3e635" bars={4} height={24} />
              </div>
              <div style={{ fontSize: 11, color: revenueGrowthPct >= 0 ? '#a3e635' : '#f87171', fontWeight: 600 }}>
                {revenueGrowthPct >= 0 ? '↑' : '↓'} {Math.abs(revenueGrowthPct)}% {pick(`عن ${prevMonthName}`, `vs ${prevMonthName}`)}
              </div>
            </div>

            <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 14, padding: '18px 20px', animationDelay: '70ms' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 12 }}>{pick('معدل التجديد', 'Renewal Rate')}</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <div style={{ fontSize: 28, fontWeight: 900, color: 'var(--text-heading)' }}>
                  <AnimatedNumber value={renewalRate} />%
                </div>
                <AnimatedStatEqualizer color="#84cc16" bars={4} height={24} />
              </div>
              <div style={{ fontSize: 11, color: '#a3e635', fontWeight: 600 }}>
                {report?.subscriptions?.count || 0} {pick('اشتراكاً مسجلاً هذا الشهر', 'subscriptions this month')}
              </div>
            </div>

            <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 14, padding: '18px 20px', animationDelay: '140ms' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 12 }}>{pick('متوسط الزيارة اليومي', 'Avg Daily Visits')}</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <div style={{ fontSize: 28, fontWeight: 900, color: 'var(--text-heading)' }}>
                  <AnimatedNumber value={avgDailyVisits} />
                </div>
                <AnimatedStatEqualizer color="#a3e635" bars={4} height={24} />
              </div>
              <div style={{ fontSize: 11, color: '#a3e635', fontWeight: 600 }}>
                {pick('إجمالي زيارات الشهر:', 'Monthly total:')} {totalVisits.toLocaleString()}
              </div>
            </div>

            <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 14, padding: '18px 20px', animationDelay: '210ms' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 12 }}>{pick('متوسط إيراد العضو', 'Avg Member Value')}</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <div style={{ fontSize: 28, fontWeight: 900, color: 'var(--text-heading)' }}>
                  <AnimatedNumber value={avgMemberRevenue} decimals={2} />
                </div>
                <AnimatedStatEqualizer color="#4ade80" bars={4} height={24} />
              </div>
              <div style={{ fontSize: 11, color: '#4ade80', fontWeight: 600 }}>
                {pick(`ج.م · لكل اشتراك نشط (${activeSubsCount})`, `EGP · per active sub (${activeSubsCount})`)}
              </div>
            </div>
          </div>

          {/* Middle Row: Animated Cumulative Chart + Live Insights */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 2fr) minmax(260px, 1fr)',
            gap: 16,
            marginBottom: 20,
          }}>
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: 22 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-heading)' }}>{pick('نمو الإيرادات التراكمي', 'Cumulative Revenue Growth')}</div>
                  <div style={{ display: 'flex', gap: 14, marginTop: 6, fontSize: 11 }}>
                    <span style={{ color: 'var(--accent-purple)', display: 'flex', alignItems: 'center', gap: 5 }}>
                      <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--accent-purple)', display: 'inline-block' }} />
                      {currMonthName} {year}
                    </span>
                    <span style={{ color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 5 }}>
                      <span style={{ width: 12, height: 2, borderBottom: '2px dashed #64748b', display: 'inline-block' }} />
                      {prevMonthName} {prevYearNum}
                    </span>
                  </div>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{currMonthName} {year}</div>
              </div>

              <CumulativeRevenueChart
                data={cumulativeComparison}
                currentLabel={`${currMonthName} ${year}`}
                prevLabel={`${prevMonthName} ${prevYearNum}`}
                height={180}
                animKey={`${year}-${month}`}
              />
            </div>

            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: 22, display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-heading)' }}>{pick('ملخص المؤشرات', 'Key Insights')}</div>

              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#a3e635', marginBottom: 4 }}>
                  {revenueGrowthPct >= 0 ? pick('نمو مستمر', 'Steady Growth') : pick('تراجع نسبي', 'Slight Dip')}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                  {isAr
                    ? `إجمالي إيرادات ${currMonthName} ${totalRevenue.toLocaleString()} ج.م (${revenueGrowthPct >= 0 ? 'أعلى' : 'أقل'} بـ ${Math.abs(revenueGrowthPct)}% من ${prevMonthName})، صافي الربح ${(report?.financial?.netProfit ?? 0).toLocaleString()} ج.م.`
                    : `${currMonthName} total revenue ${totalRevenue.toLocaleString()} ${currency} (${Math.abs(revenueGrowthPct)}% ${revenueGrowthPct >= 0 ? 'higher' : 'lower'} than ${prevMonthName}), net profit ${(report?.financial?.netProfit ?? 0).toLocaleString()} ${currency}.`}
                </div>
              </div>

              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#4ade80', marginBottom: 4 }}>{pick('أفضل أوقات الحضور', 'Peak Attendance')}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                  {translateApiText(peakHourRange, lang)}.
                </div>
              </div>

              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#f59e0b', marginBottom: 4 }}>{pick('فرصة للتجديد', 'Renewal Window')}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                  {expiringNext7Days} {pick('اشتراكاً تنتهي خلال الـ 7 أيام القادمة.', 'subscriptions expiring in the next 7 days.')}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Row: Plan Performance + Weekly Attendance */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: 16,
          }}>
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: 22 }}>
              <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-heading)', marginBottom: 20 }}>{pick('أداء خطط الاشتراك', 'Plan Performance')}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                {planPerformance.map((plan: any, idx: number) => {
                  const pct = plan.revenue > 0 ? Math.max(8, Math.round((plan.revenue / maxPlanAmt) * 100)) : 4;
                  const barColor = idx % 2 === 0 ? 'var(--btn-primary-bg)' : '#4ade80';
                  return (
                    <div key={plan.name + idx}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-heading)' }}>
                          {translateApiText(plan.name, lang)} <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 500 }}>({plan.count} {pick('اشتراك', 'subs')})</span>
                        </span>
                        <span className="tabular-nums" style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 700 }}>{(plan.revenue || 0).toLocaleString()} {currency}</span>
                      </div>
                      <AnimatedProgressBar
                        pct={pct}
                        color={barColor}
                        delayMs={idx * 90}
                        animKey={`${year}-${month}-${plan.name}`}
                      />
                    </div>
                  );
                })}
                {planPerformance.length === 0 && (
                  <div style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)', fontSize: 12 }}>
                    {pick('لا توجد خطط اشتراك مفعلة بعد', 'No active plan performance yet')}
                  </div>
                )}
              </div>
            </div>

            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: 22 }}>
              <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-heading)', marginBottom: 14 }}>{pick('الحضور حسب أيام الأسبوع', 'Weekly Attendance')}</div>
              <AnimatedBarChart data={weeklyAttendance} animKey={`${year}-${month}`} />
            </div>
          </div>
        </>
      ) : (
        /* Detailed Daily Report View */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {dailyLoading || !dailyReport ? (
            <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 48, textAlign: 'center', color: 'var(--text-muted)' }}>
              {dailyLoading ? pick('جاري تحميل التقرير اليومي...', 'Loading daily report...') : pick('لا توجد بيانات لهذا اليوم', 'No data for this date')}
            </div>
          ) : (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 14 }}>
                {[
                  { label: pick('إجمالي إيراد اليوم', 'Daily Revenue'), val: dailyReport.financial?.totalIncome || 0, suffix: currency, color: '#a3e635' },
                  { label: pick('المصروفات', 'Expenses'), val: dailyReport.financial?.totalExpense || 0, suffix: currency, color: '#ef4444' },
                  { label: pick('صافي اليوم', 'Daily Net'), val: dailyReport.financial?.netProfit || 0, suffix: currency, color: 'var(--btn-primary-bg)' },
                  { label: pick('مبيعات المتجر', 'POS Sales'), val: dailyReport.sales?.revenue || 0, suffix: `(${dailyReport.sales?.count || 0})`, color: '#4ade80' },
                  { label: pick('حضور اليوم', 'Visits'), val: dailyReport.attendance?.totalVisits || 0, suffix: pick('زيارة', 'visits'), color: '#f59e0b' },
                ].map((c, idx) => (
                  <div key={idx} style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 14, padding: 18 }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8 }}>{c.label}</div>
                    <div className="tabular-nums" style={{ fontSize: 24, fontWeight: 900, color: c.color }}>
                      {c.val.toLocaleString()} <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{c.suffix}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
                <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: 20 }}>
                  <h3 style={{ fontSize: 14, marginBottom: 14 }}>{pick('مصادر الإيرادات', 'Income Sources')} ({dailyReport.date})</h3>
                  {Object.keys(dailyReport.incomeByCategory || {}).length === 0 ? (
                    <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>{pick('لا توجد إيرادات مسجلة', 'No income recorded')}</div>
                  ) : (
                    Object.entries(dailyReport.incomeByCategory as Record<string, number>).map(([k, v]) => (
                      <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border-color)', fontSize: 13 }}>
                        <span>{CATEGORY_LABELS[k] || k}</span>
                        <span className="tabular-nums" style={{ color: '#a3e635', fontWeight: 700 }}>{v.toLocaleString()} {currency}</span>
                      </div>
                    ))
                  )}
                </div>

                <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: 20 }}>
                  <h3 style={{ fontSize: 14, marginBottom: 14 }}>{pick('المصروفات', 'Expenses')} ({dailyReport.date})</h3>
                  {Object.keys(dailyReport.expenseByCategory || {}).length === 0 ? (
                    <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>{pick('لا توجد مصروفات مسجلة', 'No expenses recorded')}</div>
                  ) : (
                    Object.entries(dailyReport.expenseByCategory as Record<string, number>).map(([k, v]) => (
                      <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border-color)', fontSize: 13 }}>
                        <span>{CATEGORY_LABELS[k] || k}</span>
                        <span className="tabular-nums" style={{ color: '#ef4444', fontWeight: 700 }}>{v.toLocaleString()} {currency}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}
      </main>
    </div>
  );
};

export default ReportsPage;
