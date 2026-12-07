"use client";
import React, { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import api from '../../../../lib/axios';
import { useFastQuery } from '../../../../lib/swr';
import ConfirmModal from '../../../../components/ConfirmModal';
import TopHeader from '../../../../components/TopHeader';

/* ───────────── small helpers ───────────── */
const initials = (name: string) =>
  name
    ? name
        .split(' ')
        .slice(0, 2)
        .map((w) => w[0])
        .join('')
        .toUpperCase()
    : '؟';

const daysLeft = (endDate: string) => {
  if (!endDate) return 0;
  const diff = new Date(endDate).getTime() - Date.now();
  return Math.ceil(diff / 86400000);
};

const fmtDate = (d: string) =>
  d ? new Date(d).toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' }) : '—';

/* ───────────── stat card ───────────── */
const StatCard = ({
  icon,
  label,
  value,
  color = 'var(--btn-primary-bg)',
  sub,
}: {
  icon: string;
  label: string;
  value: string | number;
  color?: string;
  sub?: string;
}) => (
  <div
    className="card-animate-in"
    style={{
      background: 'var(--bg-card)',
      border: '1px solid var(--border-color)',
      borderRadius: 14,
      padding: '18px 20px',
      display: 'flex',
      alignItems: 'center',
      gap: 14,
    }}
  >
    <div
      style={{
        width: 44,
        height: 44,
        borderRadius: 12,
        background: `${color}22`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 20,
        flexShrink: 0,
      }}
    >
      {icon}
    </div>
    <div>
      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 2 }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 800, color }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>{sub}</div>}
    </div>
  </div>
);

/* ───────────── main component ───────────── */
const MemberProfile = () => {
  const params = useParams();
  const id = params?.id;
  const router = useRouter();

  const { data: profile, mutate: fetchProfile, isLoading } = useFastQuery(
    id ? `/members/${id}/profile` : null
  );

  const [payTarget, setPayTarget] = useState<any>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('CASH');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [alertMessage, setAlertMessage] = useState<string | null>(null);

  const handleOpenPayRemaining = (p: any) => {
    setPayTarget(p);
    setPayAmount(String(p.remainingAmount || ''));
    setPayMethod('CASH');
  };

  const handleConfirmPay = async () => {
    if (!payTarget) return;
    const amt = Number(payAmount);
    if (isNaN(amt) || amt <= 0 || amt > payTarget.remainingAmount) {
      setAlertMessage('يرجى إدخال مبلغ صحيح لا يتجاوز المتبقي');
      return;
    }
    setConfirmOpen(true);
  };

  const executePay = async () => {
    setConfirmOpen(false);
    if (!payTarget) return;
    try {
      await api.post(`/payments/${payTarget._id}/pay-remaining`, {
        amountPaid: Number(payAmount),
        paymentMethod: payMethod,
      });
      setPayTarget(null);
      fetchProfile();
    } catch (err: any) {
      setAlertMessage(err.response?.data?.message || 'فشل السداد');
    }
  };

  if (isLoading && !profile)
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg-dark)', color: 'var(--text-main)', direction: 'rtl' }}>
        <TopHeader title="ملف العضو" />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', fontSize: 16, color: 'var(--text-muted)' }}>
          جاري التحميل...
        </div>
      </div>
    );

  if (!profile?.member)
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg-dark)', color: 'var(--text-main)', direction: 'rtl' }}>
        <TopHeader title="ملف العضو" />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', fontSize: 16, color: '#ef4444' }}>
          ⚠️ العضو غير موجود
        </div>
      </div>
    );

  const { member, subscription, attendance, payments, workoutPlan, dietPlan } = profile;
  const remaining = daysLeft(subscription?.endDate);
  const isExpired = subscription?.status === 'expired';
  const isFrozen = subscription?.status === 'frozen';
  const statusColor = isExpired ? '#ef4444' : isFrozen ? '#f59e0b' : '#22c55e';
  const statusLabel = isExpired ? 'منتهي' : isFrozen ? 'مجمد' : 'نشط';

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-dark)', color: 'var(--text-main)', direction: 'rtl' }}>
      <TopHeader title="ملف العضو" />

      <main style={{ padding: '28px 36px 60px', maxWidth: 1200, margin: '0 auto' }}>

        {/* ── Back button ── */}
        <button
          onClick={() => router.push('/members')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            background: 'rgba(255,255,255,0.05)',
            border: '1px solid var(--border-color)',
            borderRadius: 8,
            color: 'var(--text-muted)',
            padding: '7px 14px',
            fontSize: 13,
            marginBottom: 24,
            cursor: 'pointer',
          }}
        >
          ← رجوع للأعضاء
        </button>

        {/* ══════════════════════════════════
            HERO CARD
        ══════════════════════════════════ */}
        <div
          className="card-animate-in"
          style={{
            background: 'linear-gradient(135deg, #151622 0%, #1a1b2e 100%)',
            border: '1px solid rgba(99,102,241,0.2)',
            borderRadius: 20,
            padding: '32px 36px',
            marginBottom: 20,
            position: 'relative',
            overflow: 'hidden',
            boxShadow: '0 0 60px rgba(255, 255, 255, 0.04)',
          }}
        >
          {/* glow blob */}
          <div style={{
            position: 'absolute', top: -60, right: -60,
            width: 220, height: 220,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(255, 255, 255, 0.09) 0%, transparent 70%)',
            pointerEvents: 'none',
          }} />

          <div style={{ display: 'flex', alignItems: 'center', gap: 28, flexWrap: 'wrap' }}>
            {/* Avatar */}
            <div style={{
              width: 88,
              height: 88,
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 30,
              fontWeight: 800,
              color: '#fff',
              flexShrink: 0,
              boxShadow: '0 0 24px rgba(99,102,241,0.4)',
            }}>
              {initials(member.name)}
            </div>

            {/* Info */}
            <div style={{ flex: 1, minWidth: 200 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 6 }}>
                <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--text-heading)', margin: 0 }}>{member.name}</h1>
                <span style={{
                  background: `${statusColor}22`,
                  color: statusColor,
                  border: `1px solid ${statusColor}55`,
                  borderRadius: 20,
                  padding: '3px 12px',
                  fontSize: 12,
                  fontWeight: 700,
                }}>
                  {statusLabel}
                </span>
              </div>

              <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', marginTop: 4 }}>
                <span style={{ color: 'var(--text-muted)', fontSize: 14 }}>
                  📱 {member.phone || '—'}
                </span>
                <span style={{ color: 'var(--text-muted)', fontSize: 14 }}>
                  {member.gender === 'male' ? '♂ ذكر' : '♀ أنثى'}
                </span>
                {member.email && (
                  <span style={{ color: 'var(--text-muted)', fontSize: 14 }}>✉️ {member.email}</span>
                )}
              </div>

              {subscription && (
                <div style={{ marginTop: 10, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                    🗓 من: <strong style={{ color: 'var(--text-heading)' }}>{fmtDate(subscription.startDate)}</strong>
                  </span>
                  <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                    حتى: <strong style={{ color: 'var(--text-heading)' }}>{fmtDate(subscription.endDate)}</strong>
                  </span>
                  <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                    الباقة: <strong style={{ color: 'var(--btn-primary-bg)' }}>{subscription.plan?.name || '—'}</strong>
                  </span>
                </div>
              )}
            </div>

            {/* Days left badge */}
            {subscription && (
              <div style={{ textAlign: 'center', flexShrink: 0 }}>
                <div style={{
                  fontSize: 42,
                  fontWeight: 900,
                  color: remaining <= 0 ? '#ef4444' : remaining <= 7 ? '#f59e0b' : '#22c55e',
                  lineHeight: 1,
                }}>
                  {remaining <= 0 ? '0' : remaining}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                  {remaining <= 0 ? 'الاشتراك منتهي' : 'يوم متبقي'}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ══════════════════════════════════
            STATS ROW (4 cards)
        ══════════════════════════════════ */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 14,
          marginBottom: 20,
        }}>
          <StatCard
            icon="📅"
            label="حضور الاشتراك الحالي"
            value={attendance?.currentSubscription ?? (subscription?.sessionsUsed ?? 0)}
            sub={subscription?.subscriptionType === 'sessions' ? `من ${subscription.sessionsLimit} حصة` : 'يوم حضور'}
            color="#6366f1"
          />
          <StatCard
            icon="⏱"
            label="هذا الشهر"
            value={attendance?.thisMonth ?? 0}
            sub="يوم في الشهر الحالي"
            color="#00d4ff"
          />
          <StatCard
            icon="💰"
            label="إجمالي المدفوع"
            value={`${(payments?.totalPaid ?? 0).toLocaleString()} ج.م`}
            color="#22c55e"
          />
          <StatCard
            icon="⚠️"
            label="المبلغ المتبقي"
            value={`${(payments?.totalRemaining ?? 0).toLocaleString()} ج.م`}
            color={(payments?.totalRemaining ?? 0) > 0 ? '#f59e0b' : 'var(--text-muted)'}
          />
        </div>

        {/* ══════════════════════════════════
            MAIN TWO-COLUMN LAYOUT
        ══════════════════════════════════ */}
        <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: 20 }}>

          {/* ─── LEFT COLUMN ─── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

            {/* Subscription card */}
            <div
              className="card-animate-in"
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: 16,
                padding: 24,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                <span style={{ fontSize: 18 }}>📋</span>
                <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--btn-primary-bg)', margin: 0 }}>الاشتراك</h3>
              </div>

              {subscription ? (
                <>
                  {isExpired && (
                    <div style={{
                      background: 'rgba(239,68,68,0.1)',
                      border: '1px solid rgba(239,68,68,0.3)',
                      borderRadius: 10,
                      padding: '10px 14px',
                      color: '#ef4444',
                      fontSize: 13,
                      fontWeight: 700,
                      marginBottom: 14,
                    }}>
                      ⚠️ الاشتراك منتهي — الـ QR غير صالح للدخول
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                    <span style={{ fontSize: 17, fontWeight: 700, color: 'var(--text-heading)' }}>
                      {subscription.plan?.name || 'اشتراك'}
                    </span>
                    <span style={{
                      background: `${statusColor}22`,
                      color: statusColor,
                      border: `1px solid ${statusColor}44`,
                      borderRadius: 20,
                      padding: '4px 14px',
                      fontSize: 12,
                      fontWeight: 700,
                    }}>
                      {statusLabel}
                    </span>
                  </div>

                  {subscription.subscriptionType === 'sessions' && subscription.sessionsLimit > 0 && (
                    <div style={{
                      background: 'rgba(59,130,246,0.08)',
                      border: '1px solid rgba(59,130,246,0.2)',
                      borderRadius: 10,
                      padding: '10px 14px',
                      marginBottom: 14,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}>
                      <span style={{ fontSize: 13, color: '#93c5fd', fontWeight: 600 }}>🏋️ رصيد الحصص:</span>
                      <span style={{ fontSize: 15, fontWeight: 800, color: '#60a5fa' }}>
                        {subscription.sessionsUsed || 0} / {subscription.sessionsLimit}
                        <span style={{ fontSize: 11, color: 'var(--text-muted)', marginRight: 6 }}>
                          ({Math.max(0, subscription.sessionsLimit - (subscription.sessionsUsed || 0))} متبقي)
                        </span>
                      </span>
                    </div>
                  )}

                  {/* Payment summary */}
                  {profile.subscriptionPayment && (
                    <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: 14 }}>
                      {[
                        { label: 'سعر الاشتراك', value: `${profile.subscriptionPayment.amount} ج.م`, color: 'var(--text-heading)' },
                        { label: 'المبلغ المدفوع', value: `${profile.subscriptionPayment.paidAmount} ج.م`, color: '#22c55e' },
                        { label: 'المبلغ المتبقي', value: `${profile.subscriptionPayment.remainingAmount} ج.م`, color: profile.subscriptionPayment.remainingAmount > 0 ? '#f59e0b' : 'var(--text-muted)' },
                      ].map(({ label, value, color }) => (
                        <div key={label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                          <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{label}</span>
                          <span style={{ fontSize: 14, fontWeight: 700, color }}>{value}</span>
                        </div>
                      ))}

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                        <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>حالة الدفع</span>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                          <span style={{
                            background: profile.subscriptionPayment.status === 'PAID' ? 'rgba(34,197,94,0.15)' : 'rgba(245,158,11,0.15)',
                            color: profile.subscriptionPayment.status === 'PAID' ? '#22c55e' : '#f59e0b',
                            border: `1px solid ${profile.subscriptionPayment.status === 'PAID' ? 'rgba(34,197,94,0.3)' : 'rgba(245,158,11,0.3)'}`,
                            borderRadius: 20,
                            padding: '3px 10px',
                            fontSize: 11,
                            fontWeight: 700,
                          }}>
                            {profile.subscriptionPayment.status === 'PAID' ? 'مدفوع بالكامل' : profile.subscriptionPayment.status === 'PARTIAL' ? 'مدفوع جزئياً' : 'معلق'}
                          </span>
                          {(profile.subscriptionPayment.remainingAmount > 0 || profile.subscriptionPayment.status !== 'PAID') && (
                            <button
                              onClick={() => handleOpenPayRemaining(profile.subscriptionPayment)}
                              style={{
                                background: 'rgba(34,197,94,0.15)',
                                color: '#4ade80',
                                border: '1px solid rgba(34,197,94,0.3)',
                                borderRadius: 8,
                                padding: '5px 12px',
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              💵 سداد المتبقي
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div style={{ color: 'var(--text-muted)', fontSize: 14 }}>لا يوجد اشتراك نشط</div>
              )}
            </div>

            {/* Payment history */}
            <div
              className="card-animate-in"
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: 16,
                padding: 24,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                <span style={{ fontSize: 18 }}>💳</span>
                <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--btn-primary-bg)', margin: 0 }}>سجل المدفوعات</h3>
              </div>

              {payments?.history?.length > 0 ? (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                        {['المبلغ', 'المدفوع', 'المتبقي', 'الحالة', 'إجراء'].map((h) => (
                          <th key={h} style={{ padding: '8px 12px', color: 'var(--text-muted)', fontWeight: 600, textAlign: 'right' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {payments.history.slice(0, 6).map((p: any) => (
                        <tr key={p._id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                          <td style={{ padding: '10px 12px', color: 'var(--text-heading)' }}>{p.amount?.toLocaleString()} ج.م</td>
                          <td style={{ padding: '10px 12px', color: '#22c55e', fontWeight: 700 }}>{p.paidAmount?.toLocaleString()} ج.م</td>
                          <td style={{ padding: '10px 12px', color: p.remainingAmount > 0 ? '#f59e0b' : 'var(--text-muted)', fontWeight: 700 }}>
                            {p.remainingAmount?.toLocaleString()} ج.م
                          </td>
                          <td style={{ padding: '10px 12px' }}>
                            <span style={{
                              background: p.status === 'PAID' ? 'rgba(34,197,94,0.15)' : 'rgba(245,158,11,0.15)',
                              color: p.status === 'PAID' ? '#22c55e' : '#f59e0b',
                              border: `1px solid ${p.status === 'PAID' ? 'rgba(34,197,94,0.3)' : 'rgba(245,158,11,0.3)'}`,
                              borderRadius: 20,
                              padding: '2px 8px',
                              fontSize: 11,
                              fontWeight: 700,
                            }}>
                              {p.status === 'PAID' ? 'مكتمل' : 'جزئي'}
                            </span>
                          </td>
                          <td style={{ padding: '10px 12px' }}>
                            {(p.remainingAmount > 0 || p.status !== 'PAID') ? (
                              <button
                                onClick={() => handleOpenPayRemaining(p)}
                                style={{
                                  background: 'rgba(34,197,94,0.1)',
                                  color: '#4ade80',
                                  border: '1px solid rgba(34,197,94,0.25)',
                                  borderRadius: 6,
                                  padding: '4px 10px',
                                  fontSize: 11,
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                }}
                              >
                                سداد
                              </button>
                            ) : (
                              <span style={{ color: '#22c55e', fontSize: 14 }}>✓</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div style={{ color: 'var(--text-muted)', fontSize: 14 }}>لا توجد مدفوعات مسجلة</div>
              )}
            </div>

            {/* Attendance history */}
            {attendance?.recent?.length > 0 && (
              <div
                className="card-animate-in"
                style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 16,
                  padding: 24,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                  <span style={{ fontSize: 18 }}>✅</span>
                  <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--btn-primary-bg)', margin: 0 }}>
                    سجل الحضور ({attendance.recent.length})
                  </h3>
                </div>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                        {['التاريخ', 'الدخول', 'الخروج', 'الاشتراك', 'الطريقة'].map((h) => (
                          <th key={h} style={{ padding: '8px 12px', color: 'var(--text-muted)', fontWeight: 600, textAlign: 'right' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {attendance.recent.map((a: any) => {
                        const isCurrentSub =
                          subscription?.startDate &&
                          new Date(a.checkInTime) >= new Date(subscription.startDate);
                        return (
                          <tr
                            key={a._id}
                            style={{
                              borderBottom: '1px solid rgba(255,255,255,0.03)',
                              background: isCurrentSub ? 'rgba(34,197,94,0.03)' : undefined,
                            }}
                          >
                            <td style={{ padding: '10px 12px', color: '#fff' }}>{a.date}</td>
                            <td style={{ padding: '10px 12px', color: 'var(--text-muted)' }}>
                              {new Date(a.checkInTime).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                            </td>
                            <td style={{ padding: '10px 12px', color: 'var(--text-muted)' }}>
                              {a.checkOutTime
                                ? new Date(a.checkOutTime).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
                                : '—'}
                            </td>
                            <td style={{ padding: '10px 12px' }}>
                              {isCurrentSub ? (
                                <span style={{
                                  background: 'rgba(34,197,94,0.15)',
                                  color: '#22c55e',
                                  border: '1px solid rgba(34,197,94,0.3)',
                                  borderRadius: 20,
                                  padding: '2px 8px',
                                  fontSize: 11,
                                  fontWeight: 700,
                                }}>
                                  الحالي
                                </span>
                              ) : (
                                <span style={{
                                  background: 'rgba(255,255,255,0.05)',
                                  color: 'var(--text-muted)',
                                  border: '1px solid var(--border-color)',
                                  borderRadius: 20,
                                  padding: '2px 8px',
                                  fontSize: 11,
                                }}>
                                  سابق
                                </span>
                              )}
                            </td>
                            <td style={{ padding: '10px 12px', color: 'var(--text-muted)' }}>{a.method || 'QR'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* ─── RIGHT COLUMN ─── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

            {/* Attendance summary card */}
            <div
              className="card-animate-in"
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: 16,
                padding: 24,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
                <span style={{ fontSize: 18 }}>📊</span>
                <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--btn-primary-bg)', margin: 0 }}>إحصائيات الحضور</h3>
              </div>

              <div style={{ textAlign: 'center', marginBottom: 20 }}>
                <div style={{ fontSize: 54, fontWeight: 900, color: '#22c55e', lineHeight: 1 }}>
                  {attendance?.currentSubscription ?? (subscription?.sessionsUsed ?? 0)}
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 6 }}>
                  {subscription?.subscriptionType === 'sessions' && subscription.sessionsLimit > 0
                    ? `من ${subscription.sessionsLimit} حصة`
                    : 'يوم حضور بالاشتراك الحالي'}
                </div>
              </div>

              <div style={{
                background: 'rgba(255,255,255,0.03)',
                borderRadius: 10,
                padding: '12px 16px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}>
                <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>هذا الشهر</span>
                <span style={{ fontSize: 16, fontWeight: 800, color: '#00d4ff' }}>
                  {attendance?.thisMonth ?? 0} يوم
                </span>
              </div>
            </div>

            {/* Workout plan card */}
            <div
              className="card-animate-in"
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: 16,
                padding: 24,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                <span style={{ fontSize: 18 }}>🏋️</span>
                <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--btn-primary-bg)', margin: 0 }}>جدول التمرين</h3>
              </div>

              {workoutPlan ? (
                <div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-heading)', marginBottom: 8 }}>
                    {workoutPlan.planName}
                  </div>
                  {[
                    { label: 'الهدف', value: workoutPlan.goal || '—' },
                    { label: 'المدة', value: workoutPlan.duration || '—' },
                    { label: 'أيام التمرين', value: `${workoutPlan.days?.length || 0} أيام` },
                  ].map(({ label, value }) => (
                    <div key={label} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{label}</span>
                      <span style={{ fontSize: 12, color: 'var(--text-heading)', fontWeight: 600 }}>{value}</span>
                    </div>
                  ))}
                  <span style={{
                    display: 'inline-block',
                    marginTop: 8,
                    background: workoutPlan.status === 'ACTIVE' ? 'rgba(34,197,94,0.15)' : 'rgba(245,158,11,0.15)',
                    color: workoutPlan.status === 'ACTIVE' ? '#22c55e' : '#f59e0b',
                    border: `1px solid ${workoutPlan.status === 'ACTIVE' ? 'rgba(34,197,94,0.3)' : 'rgba(245,158,11,0.3)'}`,
                    borderRadius: 20,
                    padding: '3px 10px',
                    fontSize: 11,
                    fontWeight: 700,
                  }}>
                    {workoutPlan.status === 'ACTIVE' ? 'نشط' : workoutPlan.status}
                  </span>
                </div>
              ) : (
                <div style={{ color: 'var(--text-muted)', fontSize: 14 }}>لا يوجد جدول تمرين نشط</div>
              )}
            </div>

            {/* Diet plan card */}
            <div
              className="card-animate-in"
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: 16,
                padding: 24,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                <span style={{ fontSize: 18 }}>🥗</span>
                <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--btn-primary-bg)', margin: 0 }}>النظام الغذائي</h3>
              </div>

              {dietPlan ? (
                <div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-heading)', marginBottom: 8 }}>
                    {dietPlan.planName}
                  </div>
                  {[
                    { label: 'الهدف', value: dietPlan.goal || '—' },
                    { label: 'السعرات', value: dietPlan.calories ? `${dietPlan.calories} سعرة` : '—' },
                    { label: 'بروتين', value: dietPlan.protein || '—' },
                    { label: 'كربوهيدرات', value: dietPlan.carbs || '—' },
                    { label: 'دهون', value: dietPlan.fats || '—' },
                  ].map(({ label, value }) => (
                    <div key={label} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{label}</span>
                      <span style={{ fontSize: 12, color: 'var(--text-heading)', fontWeight: 600 }}>{value}</span>
                    </div>
                  ))}
                  <span style={{
                    display: 'inline-block',
                    marginTop: 8,
                    background: dietPlan.status === 'ACTIVE' ? 'rgba(34,197,94,0.15)' : 'rgba(245,158,11,0.15)',
                    color: dietPlan.status === 'ACTIVE' ? '#22c55e' : '#f59e0b',
                    border: `1px solid ${dietPlan.status === 'ACTIVE' ? 'rgba(34,197,94,0.3)' : 'rgba(245,158,11,0.3)'}`,
                    borderRadius: 20,
                    padding: '3px 10px',
                    fontSize: 11,
                    fontWeight: 700,
                  }}>
                    {dietPlan.status === 'ACTIVE' ? 'نشط' : dietPlan.status}
                  </span>
                </div>
              ) : (
                <div style={{ color: 'var(--text-muted)', fontSize: 14 }}>لا يوجد نظام غذائي نشط</div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* ══════════════════════════════════
          MODALS
      ══════════════════════════════════ */}

      {/* Pay Remaining Modal */}
      {payTarget && (
        <ConfirmModal
          open={true}
          type="info"
          title="سداد المبلغ المتبقي"
          message={`المبلغ المتبقي المستحق: ${payTarget.remainingAmount} ج.م`}
          confirmText="متابعة السداد"
          cancelText="إلغاء"
          onConfirm={handleConfirmPay}
          onCancel={() => setPayTarget(null)}
        >
          <div style={{ textAlign: 'right', marginTop: 12 }}>
            <label style={{ display: 'block', marginBottom: 6, fontSize: 13, color: 'var(--text-muted)' }}>
              المبلغ المراد سداده (ج.م)
            </label>
            <input
              type="number"
              min="1"
              max={payTarget.remainingAmount}
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              style={{
                width: '100%',
                padding: '10px',
                borderRadius: 8,
                background: 'var(--bg-input)',
                border: '1px solid var(--border-color)',
                color: 'var(--text-heading)',
                marginBottom: 12,
                fontFamily: 'Cairo, sans-serif',
              }}
            />
            <label style={{ display: 'block', marginBottom: 6, fontSize: 13, color: 'var(--text-muted)' }}>
              طريقة الدفع
            </label>
            <select
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value)}
              style={{
                width: '100%',
                padding: '10px',
                borderRadius: 8,
                background: 'var(--bg-input)',
                border: '1px solid var(--border-color)',
                color: 'var(--text-heading)',
                fontFamily: 'Cairo, sans-serif',
              }}
            >
              <option value="CASH">كاش</option>
              <option value="CARD">بطاقة</option>
              <option value="BANK_TRANSFER">تحويل بنكي</option>
              <option value="ONLINE">أونلاين</option>
              <option value="OTHER">أخرى</option>
            </select>
          </div>
        </ConfirmModal>
      )}

      {/* Confirm payment modal */}
      <ConfirmModal
        open={confirmOpen}
        type="success"
        title="تأكيد عملية السداد"
        message={
          <span>
            هل أنت متأكد من سداد مبلغ بقيمة{' '}
            <strong style={{ color: '#22c55e' }}>{payAmount} ج.م</strong> لـ{' '}
            <strong style={{ color: 'var(--btn-primary-bg)' }}>{member?.name}</strong>؟
          </span>
        }
        confirmText="تأكيد ونقل المبلغ"
        cancelText="إلغاء"
        onConfirm={executePay}
        onCancel={() => setConfirmOpen(false)}
      />

      {/* Error / Alert modal */}
      <ConfirmModal
        open={!!alertMessage}
        type="warning"
        title="تنبيه"
        message={alertMessage || ''}
        confirmText="حسناً"
        cancelText={null}
        onConfirm={() => setAlertMessage(null)}
      />
    </div>
  );
};

export default MemberProfile;
