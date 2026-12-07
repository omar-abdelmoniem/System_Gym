'use client';

import React, { useEffect, useState, useMemo } from 'react';
import api from '../../lib/axios';
import { useAuth } from '../../context/AuthContext';
import { getLocalDateString } from '../../lib/qrUtils';
import {
  AnimatedNumber,
  CumulativeRevenueChart,
  AnimatedBarChart,
  AnimatedProgressBar,
} from '../../components/AnimatedCharts';
import { ArrowDownTrayIcon, DocumentTextIcon, ChartBarSquareIcon } from '@heroicons/react/24/outline';

const ARABIC_MONTHS = [
  '', 'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];

const CATEGORY_LABELS: Record<string, string> = {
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

const ReportsPage = () => {
  const { cashier } = useAuth();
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
  const currMonthName = ARABIC_MONTHS[month];
  const prevMonthName = ARABIC_MONTHS[prevMonthNum];

  const monthOptions = useMemo(() => {
    const opts = [];
    for (let m = 1; m <= 12; m++) {
      opts.push({ year, month: m, label: `${ARABIC_MONTHS[m]} ${year}` });
    }
    return opts;
  }, [year]);

  return (
    <div className="page" style={{ direction: 'rtl' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, gap: 16, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-heading)', margin: 0 }}>حوّل الأرقام إلى فرص للنمو</h1>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
            حلل أداء الجيم وتابع اتجاهات العضوية والإيرادات والحضور لحظياً.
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
                <DocumentTextIcon style={{ width: 15, height: 15 }} />
                التقرير اليومي المفصل
              </>
            ) : (
              <>
                <ChartBarSquareIcon style={{ width: 15, height: 15 }} />
                لوحة التحليلات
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
            <ArrowDownTrayIcon style={{ width: 15, height: 15 }} />
            تصدير PDF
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
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 12 }}>الإيرادات</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <div style={{ fontSize: 28, fontWeight: 900, color: 'var(--btn-primary-text)' }}>
                  {loading ? '...' : <AnimatedNumber value={totalRevenue} />}
                </div>
                <div style={{ width: 4, height: 32, borderRadius: 4, background: 'var(--btn-primary-bg)' }} />
              </div>
              <div style={{ fontSize: 11, color: revenueGrowthPct >= 0 ? '#22c55e' : '#f87171', fontWeight: 600 }}>
                {revenueGrowthPct >= 0 ? '↑' : '↓'} {Math.abs(revenueGrowthPct)}% عن {prevMonthName}
              </div>
            </div>

            <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 14, padding: '18px 20px', animationDelay: '70ms' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 12 }}>معدل التجديد</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <div style={{ fontSize: 28, fontWeight: 900, color: 'var(--btn-primary-text)' }}>
                  <AnimatedNumber value={renewalRate} />%
                </div>
                <div style={{ width: 4, height: 32, borderRadius: 4, background: 'var(--btn-primary-bg)' }} />
              </div>
              <div style={{ fontSize: 11, color: '#22c55e', fontWeight: 600 }}>
                {report?.subscriptions?.count || 0} اشتراكاً مسجلاً هذا الشهر
              </div>
            </div>

            <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 14, padding: '18px 20px', animationDelay: '140ms' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 12 }}>متوسط الزيارة اليومي</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <div style={{ fontSize: 28, fontWeight: 900, color: 'var(--btn-primary-text)' }}>
                  <AnimatedNumber value={avgDailyVisits} />
                </div>
                <div style={{ width: 4, height: 32, borderRadius: 4, background: 'var(--btn-primary-bg)' }} />
              </div>
              <div style={{ fontSize: 11, color: '#22c55e', fontWeight: 600 }}>
                إجمالي زيارات الشهر: {totalVisits.toLocaleString()}
              </div>
            </div>

            <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 14, padding: '18px 20px', animationDelay: '210ms' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 12 }}>متوسط إيراد العضو</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <div style={{ fontSize: 28, fontWeight: 900, color: 'var(--text-heading)' }}>
                  <AnimatedNumber value={avgMemberRevenue} decimals={2} />
                </div>
                <div style={{ width: 4, height: 32, borderRadius: 4, background: '#00d4ff' }} />
              </div>
              <div style={{ fontSize: 11, color: '#00d4ff', fontWeight: 600 }}>
                ج.م · لكل اشتراك نشط ({activeSubsCount})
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
                  <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-heading)' }}>نمو الإيرادات التراكمي</div>
                  <div style={{ display: 'flex', gap: 14, marginTop: 6, fontSize: 11 }}>
                    <span style={{ color: 'var(--accent-purple)', display: 'flex', alignItems: 'center', gap: 5 }}>
                      <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--accent-purple)', display: 'inline-block' }} />
                      {currMonthName} {year}
                    </span>
                    <span style={{ color: '#00d4ff', display: 'flex', alignItems: 'center', gap: 5 }}>
                      <span style={{ width: 12, height: 2, borderBottom: '2px dashed #00d4ff', display: 'inline-block' }} />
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
              <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-heading)' }}>ما الذي تقوله الأرقام؟</div>

              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#00d4ff', marginBottom: 4 }}>
                  {revenueGrowthPct >= 0 ? 'نمو مستمر' : 'تراجع نسبي'}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                  إجمالي إيرادات {currMonthName} {totalRevenue.toLocaleString()} ج.م ({revenueGrowthPct >= 0 ? 'أعلى' : 'أقل'} بـ {Math.abs(revenueGrowthPct)}% من {prevMonthName})، صافي الربح {(report?.financial?.netProfit ?? 0).toLocaleString()} ج.م.
                </div>
              </div>

              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#00d4ff', marginBottom: 4 }}>أفضل أوقات الحضور</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                  {peakHourRange}.
                </div>
              </div>

              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#f59e0b', marginBottom: 4 }}>فرصة للتجديد</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                  {expiringNext7Days} اشتراكاً تنتهي خلال الـ 7 أيام القادمة.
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
              <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-heading)', marginBottom: 20 }}>أداء خطط الاشتراك</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                {planPerformance.map((plan: any, idx: number) => {
                  const pct = plan.revenue > 0 ? Math.max(8, Math.round((plan.revenue / maxPlanAmt) * 100)) : 4;
                  const barColor = idx % 2 === 0 ? 'var(--btn-primary-bg)' : '#00d4ff';
                  return (
                    <div key={plan.name + idx}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-heading)' }}>
                          {plan.name} <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 500 }}>({plan.count} اشتراك)</span>
                        </span>
                        <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 700 }}>{(plan.revenue || 0).toLocaleString()} ج.م</span>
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
                    لا توجد خطط اشتراك مفعلة بعد
                  </div>
                )}
              </div>
            </div>

            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: 22 }}>
              <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-heading)', marginBottom: 14 }}>الحضور حسب أيام الأسبوع</div>
              <AnimatedBarChart data={weeklyAttendance} animKey={`${year}-${month}`} />
            </div>
          </div>
        </>
      ) : (
        /* Detailed Daily Report View (100% Live from /reports/daily) */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {dailyLoading || !dailyReport ? (
            <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 48, textAlign: 'center', color: 'var(--text-muted)' }}>
              {dailyLoading ? 'جاري تحميل التقرير اليومي...' : 'لا توجد بيانات لهذا اليوم'}
            </div>
          ) : (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 14 }}>
                {[
                  { label: 'إجمالي إيراد اليوم', val: dailyReport.financial?.totalIncome || 0, suffix: 'ج.م', color: '#22c55e' },
                  { label: 'المصروفات', val: dailyReport.financial?.totalExpense || 0, suffix: 'ج.م', color: '#ef4444' },
                  { label: 'صافي اليوم', val: dailyReport.financial?.netProfit || 0, suffix: 'ج.م', color: 'var(--btn-primary-bg)' },
                  { label: 'مبيعات المتجر', val: dailyReport.sales?.revenue || 0, suffix: `(${dailyReport.sales?.count || 0})`, color: '#00d4ff' },
                  { label: 'حضور اليوم', val: dailyReport.attendance?.totalVisits || 0, suffix: 'زيارة', color: '#f59e0b' },
                ].map((c, idx) => (
                  <div key={idx} style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 14, padding: 18 }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8 }}>{c.label}</div>
                    <div style={{ fontSize: 24, fontWeight: 900, color: c.color }}>
                      {c.val.toLocaleString()} <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{c.suffix}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
                <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: 20 }}>
                  <h3 style={{ fontSize: 14, marginBottom: 14 }}>مصادر الإيرادات ({dailyReport.date})</h3>
                  {Object.keys(dailyReport.incomeByCategory || {}).length === 0 ? (
                    <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>لا توجد إيرادات مسجلة</div>
                  ) : (
                    Object.entries(dailyReport.incomeByCategory as Record<string, number>).map(([k, v]) => (
                      <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border-color)', fontSize: 13 }}>
                        <span>{CATEGORY_LABELS[k] || k}</span>
                        <span style={{ color: '#22c55e', fontWeight: 700 }}>{v.toLocaleString()} ج.م</span>
                      </div>
                    ))
                  )}
                </div>

                <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: 20 }}>
                  <h3 style={{ fontSize: 14, marginBottom: 14 }}>المصروفات ({dailyReport.date})</h3>
                  {Object.keys(dailyReport.expenseByCategory || {}).length === 0 ? (
                    <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>لا توجد مصروفات مسجلة</div>
                  ) : (
                    Object.entries(dailyReport.expenseByCategory as Record<string, number>).map(([k, v]) => (
                      <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border-color)', fontSize: 13 }}>
                        <span>{CATEGORY_LABELS[k] || k}</span>
                        <span style={{ color: '#ef4444', fontWeight: 700 }}>{v.toLocaleString()} ج.م</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default ReportsPage;
