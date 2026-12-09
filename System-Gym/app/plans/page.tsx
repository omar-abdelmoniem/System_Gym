'use client';

import React, { useState } from 'react';
import api from '../../lib/axios';
import { useFastQuery } from '../../lib/swr';
import { useLanguage } from '../../context/LanguageContext';
import { formatCurrencyLabel, translateApiText } from '../../lib/i18n';
import TopHeader from '../../components/TopHeader';
import ConfirmModal from '../../components/ConfirmModal';
import { Plus, Trash2, Check, Layers } from 'lucide-react';

interface SubscriptionPlan {
  _id: string;
  name: string;
  price: number;
  durationInDays?: number;
  durationMonths?: number;
  subscriptionType?: 'days' | 'sessions';
  sessionsLimit?: number;
  shiftType?: 'GIRLS' | 'BOYS' | 'BOTH';
  features?: string[];
  description?: string;
  freezeDays?: number;
  privateSessionsCount?: number;
  popular?: boolean;
}

const formatDurationText = (plan: SubscriptionPlan, isAr = true) => {
  if (plan.subscriptionType === 'sessions' && plan.sessionsLimit) {
    return `${plan.sessionsLimit} ${isAr ? 'حصة' : 'sessions'}`;
  }
  const days = plan.durationInDays || (plan.durationMonths ? plan.durationMonths * 30 : 30);
  if (days >= 360) return isAr ? '12 شهراً' : '12 Months';
  if (days % 30 === 0) {
    const months = days / 30;
    return months === 1 ? (isAr ? 'شهر واحد' : '1 Month') : `${months} ${isAr ? 'أشهر' : 'Months'}`;
  }
  return `${days} ${isAr ? (days > 10 ? 'يوماً' : 'أيام') : 'days'}`;
};

const Plans = () => {
  const { lang, dir, isAr, pick } = useLanguage();
  const currency = formatCurrencyLabel(lang);
  const { data: plansData, mutate: mutatePlans } = useFastQuery('/subscriptions/plans');
  const subscriptionPlans: SubscriptionPlan[] = Array.isArray(plansData) ? plansData : [];

  const [message, setMessage] = useState('');
  const showMsg = (m: string) => {
    setMessage(m);
    setTimeout(() => setMessage(''), 3500);
  };

  const emptyPlanForm = {
    name: '',
    price: '',
    durationInDays: '30',
    freezeDays: '3',
    privateSessionsCount: '0',
    shiftType: 'BOTH',
    popular: false,
    features: '',
    description: '',
  };
  const [planForm, setPlanForm] = useState(emptyPlanForm);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [planToDelete, setPlanToDelete] = useState<SubscriptionPlan | null>(null);

  const openAddPlan = () => {
    setEditingPlanId(null);
    setPlanForm(emptyPlanForm);
    setShowPlanModal(true);
  };

  const openEditPlan = (plan: SubscriptionPlan) => {
    setEditingPlanId(plan._id);
    const days = plan.durationInDays || (plan.durationMonths ? plan.durationMonths * 30 : 30);
    setPlanForm({
      name: plan.name,
      price: String(plan.price),
      durationInDays: String(days),
      freezeDays: String(plan.freezeDays ?? 3),
      privateSessionsCount: String(plan.privateSessionsCount ?? 0),
      shiftType: plan.shiftType || 'BOTH',
      popular: Boolean(plan.popular),
      features: (plan.features || []).join('\n'),
      description: plan.description || '',
    });
    setShowPlanModal(true);
  };

  const handleSubmitPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: planForm.name.trim(),
      price: Number(planForm.price),
      durationInDays: Number(planForm.durationInDays) || 30,
      freezeDays: Number(planForm.freezeDays) || 0,
      privateSessionsCount: Number(planForm.privateSessionsCount) || 0,
      shiftType: planForm.shiftType,
      popular: planForm.popular,
      features: planForm.features.split('\n').map(f => f.trim()).filter(Boolean),
      description: planForm.description.trim(),
    };
    try {
      if (editingPlanId) {
        await api.put(`/subscriptions/plans/${editingPlanId}`, payload);
        showMsg('✅ تم تعديل الخطة بنجاح');
      } else {
        await api.post('/subscriptions/plans', payload);
        showMsg('✅ تم إنشاء الخطة بنجاح');
      }
      setShowPlanModal(false);
      mutatePlans();
    } catch (err: any) {
      showMsg('❌ ' + (err.response?.data?.message || 'حدث خطأ'));
    }
  };

  const handleDeletePlan = async () => {
    if (!planToDelete) return;
    try {
      await api.delete(`/subscriptions/plans/${planToDelete._id}`);
      showMsg('✅ تم حذف الخطة بنجاح');
      setPlanToDelete(null);
      mutatePlans();
    } catch (err: any) {
      showMsg('❌ ' + (err.response?.data?.message || 'فشل الحذف'));
    }
  };

  const getBadgeConfig = (idx: number, plan: SubscriptionPlan) => {
    const hasCustomPopular = subscriptionPlans.some(p => p.popular);
    const isPopular = hasCustomPopular ? Boolean(plan.popular) : idx === 1;
    if (isPopular) {
      return {
        label: pick('الأكثر اشتراكاً', 'Most Popular'),
        bg: 'rgba(163, 230, 53, 0.14)',
        color: '#a3e635',
        border: 'rgba(163, 230, 53, 0.5)',
        isPopular: true,
      };
    }
    if (idx === 0) {
      return {
        label: pick('بداية قوية', 'Starter'),
        bg: 'rgba(74, 222, 128, 0.1)',
        color: '#4ade80',
        border: 'rgba(255, 255, 255, 0.08)',
        isPopular: false,
      };
    }
    return {
      label: pick('أفضل قيمة', 'Best Value'),
      bg: 'rgba(34, 197, 94, 0.1)',
      color: '#22c55e',
      border: 'rgba(255, 255, 255, 0.07)',
      isPopular: false,
    };
  };

  const comparisonFeatures = [
    {
      key: pick('مدة الاشتراك', 'Duration'),
      getValue: (p: SubscriptionPlan) => formatDurationText(p, isAr),
    },
    {
      key: pick('جلسات التدريب الخاص', 'PT Sessions'),
      getValue: (p: SubscriptionPlan) => (p.privateSessionsCount ? `${p.privateSessionsCount} ${pick('جلسة', 'sessions')}` : '—'),
    },
    {
      key: pick('أيام التجميد', 'Freeze Days'),
      getValue: (p: SubscriptionPlan) => {
        const f = p.freezeDays ?? 3;
        return f > 0 ? `${f} ${isAr ? (f > 10 ? 'يوماً' : 'أيام') : 'days'}` : pick('غير متاح', 'N/A');
      },
    },
    {
      key: pick('الشفت المتاح', 'Allowed Shift'),
      getValue: (p: SubscriptionPlan) =>
        p.shiftType === 'GIRLS'
          ? pick('بنات فقط', 'GIRLS Only')
          : p.shiftType === 'BOYS'
          ? pick('شباب فقط', 'BOYS Only')
          : pick('جميع الشفتات', 'All Shifts'),
    },
    {
      key: pick('الحالة', 'Status'),
      getValue: () => pick('متاحة للتسجيل', 'Available'),
    },
  ];

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-dark)', color: 'var(--text-main)', direction: dir }}>
      <TopHeader title={pick('الخطط', 'Plans')} />
      <main style={{ padding: '24px 36px 40px' }}>
      {/* Action Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, gap: 16, flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-heading)', margin: 0 }}>
            {pick('إدارة خطط الاشتراك والباقات', 'Membership Plans & Pricing')}
          </h2>
          <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4 }}>
            {pick('تنظيم الباقات الشهرية والأسعار وعدد أيام التجميد.', 'Configure subscription tiers, pricing, and freeze limits.')}
          </p>
        </div>
        <button
          onClick={openAddPlan}
          style={{
            background: 'var(--btn-primary-bg)',
            border: '1px solid var(--btn-primary-border)',
            color: 'var(--btn-primary-text)',
            padding: '10px 20px',
            borderRadius: 10,
            fontWeight: 700,
            fontSize: 13,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <Plus size={16} strokeWidth={2.2} />
          {pick('إضافة خطة', 'Add Plan')}
        </button>
      </div>

      {message && (
        <div style={{
          padding: '12px 20px',
          borderRadius: 12,
          marginBottom: 20,
          background: message.startsWith('✅') ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.12)',
          color: message.startsWith('✅') ? '#4ade80' : '#f87171',
          border: `1px solid ${message.startsWith('✅') ? 'rgba(34,197,94,0.3)' : 'rgba(239,68,68,0.3)'}`,
          fontWeight: 700,
          textAlign: 'center',
        }}>
          {message}
        </div>
      )}

      {/* Plan Cards */}
      {subscriptionPlans.length === 0 ? (
        <div style={{
          textAlign: 'center',
          padding: '70px 20px',
          background: 'var(--bg-card)',
          borderRadius: 16,
          border: '1px dashed var(--border-color)',
          color: 'var(--text-muted)',
          marginBottom: 24,
        }}>
          <Layers size={44} style={{ margin: '0 auto 12px', opacity: 0.4 }} />
          <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>لا توجد خطط اشتراك بعد</div>
          <div style={{ fontSize: 13 }}>اضغط على "إضافة خطة" لإنشاء أول باقة اشتراك</div>
        </div>
      ) : (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: 20,
          marginBottom: 24,
        }}>
          {subscriptionPlans.map((plan, idx) => {
            const cfg = getBadgeConfig(idx, plan);
            const feats = plan.features && plan.features.length > 0
              ? plan.features
              : [
                  'دخول مفتوح لصالة الجيم',
                  plan.description || `صلاحية لمدة ${formatDurationText(plan)}`,
                  'متابعة الحضور عبر QR',
                  `تجميد حتى ${plan.freezeDays ?? 3} ${(plan.freezeDays ?? 3) > 10 ? 'يوماً' : 'أيام'}`,
                ];

            return (
              <div
                key={plan._id}
                className="card-animate-in"
                style={{
                  background: cfg.isPopular
                    ? 'linear-gradient(180deg, rgba(163, 230, 53, 0.06) 0%, var(--bg-card) 100%)'
                    : 'var(--bg-card)',
                  border: `1.5px solid ${cfg.border}`,
                  borderRadius: 16,
                  padding: '18px 22px 22px',
                  display: 'flex',
                  flexDirection: 'column',
                  position: 'relative',
                  boxShadow: cfg.isPopular ? '0 0 28px rgba(163, 230, 53, 0.08)' : 'none',
                  animationDelay: `${idx * 80}ms`,
                }}
              >
                {/* Top Full-Width Pill Banner */}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  background: cfg.bg,
                  borderRadius: 8,
                  padding: '6px 12px',
                  marginBottom: 20,
                }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: cfg.color }}>{cfg.label}</span>
                  <button
                    onClick={() => setPlanToDelete(plan)}
                    title="حذف الخطة"
                    style={{
                      background: 'transparent',
                      color: 'rgba(255,255,255,0.35)',
                      padding: 2,
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                {/* Plan Title */}
                <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-heading)', marginBottom: 14 }}>
                  {translateApiText(plan.name, lang)}
                </div>

                {/* Price */}
                <div style={{ marginBottom: 18 }}>
                  <div className="tabular-nums" style={{ fontSize: 36, fontWeight: 900, color: 'var(--text-heading)', lineHeight: 1.1 }}>
                    {plan.price.toLocaleString()}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                    {currency} / {formatDurationText(plan, isAr)}
                  </div>
                </div>

                {/* Divider */}
                <div style={{ height: 1, background: 'var(--border-color)', marginBottom: 18 }} />

                {/* Features */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 11, marginBottom: 24, flex: 1 }}>
                  {(plan.features && plan.features.length > 0 && isAr
                    ? plan.features
                    : [
                        pick('دخول مفتوح لصالة الجيم', 'Full gym floor access'),
                        isAr ? (plan.description || `صلاحية لمدة ${formatDurationText(plan, true)}`) : `Valid for ${formatDurationText(plan, false)}`,
                        pick('متابعة الحضور عبر QR', 'QR attendance tracking'),
                        pick(`تجميد حتى ${plan.freezeDays ?? 3} ${(plan.freezeDays ?? 3) > 10 ? 'يوماً' : 'أيام'}`, `Up to ${plan.freezeDays ?? 3} freeze days`),
                      ]
                  ).map((feat, fi) => (
                    <div key={fi} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--text-secondary)' }}>
                      <Check size={15} style={{ color: cfg.isPopular ? '#a3e635' : '#94a3b8', flexShrink: 0 }} />
                      <span>{feat}</span>
                    </div>
                  ))}
                  {plan.privateSessionsCount ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--text-secondary)' }}>
                      <Check size={15} style={{ color: cfg.isPopular ? '#a3e635' : '#94a3b8', flexShrink: 0 }} />
                      <span>{plan.privateSessionsCount} {pick('جلسة تدريب شخصي', 'PT sessions')}</span>
                    </div>
                  ) : null}
                </div>

                {/* Edit Button */}
                <button
                  onClick={() => openEditPlan(plan)}
                  style={{
                    width: '100%',
                    padding: '11px 0',
                    borderRadius: 10,
                    background: cfg.isPopular ? 'var(--btn-primary-bg)' : 'var(--bg-input)',
                    border: cfg.isPopular ? '1px solid var(--btn-primary-border)' : '1px solid var(--border-color)',
                    color: cfg.isPopular ? 'var(--btn-primary-text)' : 'var(--text-main)',
                    fontSize: 13,
                    fontWeight: 700,
                  }}
                >
                  {pick('تعديل الخطة', 'Edit Plan')}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Comparison Table */}
      {subscriptionPlans.length > 0 && (
        <div style={{
          background: 'var(--bg-card)',
          borderRadius: 16,
          padding: 24,
          border: '1px solid var(--border-color)',
        }}>
          <div style={{ marginBottom: 18 }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-heading)' }}>{pick('مقارنة المزايا والسياسات', 'Plan Comparison')}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
              {pick('الأسعار تشمل رسوم الاشتراك · العملة: الجنيه المصري', `All prices include full membership access · Currency: ${currency}`)}
            </div>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: isAr ? 'right' : 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <th style={{ padding: '12px 14px', fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>{pick('الميزة', 'Feature')}</th>
                  {subscriptionPlans.map((p, idx) => {
                    const cfg = getBadgeConfig(idx, p);
                    return (
                      <th
                        key={p._id}
                        style={{
                          padding: '12px 14px',
                          fontSize: 13,
                          fontWeight: 800,
                          color: cfg.isPopular ? 'var(--accent-purple)' : '#fff',
                          textAlign: 'center',
                        }}
                      >
                        {translateApiText(p.name, lang)}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {comparisonFeatures.map((feat, fi) => (
                  <tr
                    key={fi}
                    style={{
                      borderBottom: fi === comparisonFeatures.length - 1 ? 'none' : '1px solid var(--border-color)',
                    }}
                  >
                    <td style={{ padding: '14px 14px', fontSize: 13, fontWeight: 700, color: '#e2e8f0' }}>{feat.key}</td>
                    {subscriptionPlans.map((p) => (
                      <td
                        key={p._id}
                        style={{
                          padding: '14px 14px',
                          fontSize: 13,
                          color: 'var(--text-muted)',
                          textAlign: 'center',
                        }}
                      >
                        {feat.getValue(p)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {showPlanModal && (
        <div className="modal-overlay" onClick={() => setShowPlanModal(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: 520 }}>
            <div className="modal-header">
              <h3>{editingPlanId ? 'تعديل خطة الاشتراك' : 'إضافة خطة اشتراك جديدة'}</h3>
              <button className="modal-close" onClick={() => setShowPlanModal(false)}>✕</button>
            </div>
            <form onSubmit={handleSubmitPlan} style={{ padding: '0 20px 20px' }}>
              <div className="form-row">
                <div>
                  <label>اسم الخطة</label>
                  <input
                    value={planForm.name}
                    onChange={e => setPlanForm({ ...planForm, name: e.target.value })}
                    placeholder="مثال: الباقة الشهرية"
                    required
                  />
                </div>
                <div>
                  <label>السعر (ج.م)</label>
                  <input
                    type="number"
                    min="0"
                    value={planForm.price}
                    onChange={e => setPlanForm({ ...planForm, price: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label>المدة بالأيام</label>
                  <input
                    type="number"
                    min="1"
                    value={planForm.durationInDays}
                    onChange={e => setPlanForm({ ...planForm, durationInDays: e.target.value })}
                    placeholder="مثال: 30 أو 90 أو 365"
                    required
                  />
                </div>
                <div>
                  <label>أيام التجميد المسموحة</label>
                  <input
                    type="number"
                    min="0"
                    value={planForm.freezeDays}
                    onChange={e => setPlanForm({ ...planForm, freezeDays: e.target.value })}
                    placeholder="مثال: 7"
                  />
                </div>
                <div>
                  <label>جلسات التدريب الخاص</label>
                  <input
                    type="number"
                    min="0"
                    value={planForm.privateSessionsCount}
                    onChange={e => setPlanForm({ ...planForm, privateSessionsCount: e.target.value })}
                    placeholder="مثال: 4"
                  />
                </div>
                <div>
                  <label>الشفت</label>
                  <select value={planForm.shiftType} onChange={e => setPlanForm({ ...planForm, shiftType: e.target.value })}>
                    <option value="BOTH">جميع الشفتات</option>
                    <option value="BOYS">شباب · BOYS</option>
                    <option value="GIRLS">بنات · GIRLS</option>
                  </select>
                </div>
              </div>
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={planForm.popular}
                    onChange={e => setPlanForm({ ...planForm, popular: e.target.checked })}
                    style={{ width: 'auto' }}
                  />
                  <span>تمييز كـ "الأكثر اشتراكاً"</span>
                </label>
              </div>
              <div>
                <label>المزايا (كل مزية في سطر)</label>
                <textarea
                  rows={4}
                  value={planForm.features}
                  onChange={e => setPlanForm({ ...planForm, features: e.target.value })}
                  placeholder={'دخول مفتوح لصالة الجيم\nتقييم لياقة أولي\nمتابعة الحضور عبر QR'}
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: 10,
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-heading)',
                    fontSize: 13,
                    fontFamily: 'Cairo, sans-serif',
                    resize: 'vertical',
                  }}
                />
              </div>
              <button
                type="submit"
                className="btn-primary"
                style={{ width: '100%', marginTop: 16, padding: 12, borderRadius: 10, fontWeight: 700, fontSize: 14 }}
              >
                {editingPlanId ? 'حفظ التعديلات' : 'إضافة الخطة'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Delete */}
      <ConfirmModal
        open={!!planToDelete}
        type="danger"
        title="تأكيد حذف الخطة"
        message={
          <span>
            هل أنت متأكد من حذف خطة <strong className="confirm-highlight">"{planToDelete?.name}"</strong>؟
          </span>
        }
        confirmText="نعم، احذف الخطة"
        cancelText="إلغاء"
        onConfirm={handleDeletePlan}
        onCancel={() => setPlanToDelete(null)}
      />
      </main>
    </div>
  );
};

export default Plans;
