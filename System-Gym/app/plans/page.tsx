'use client';

import React, { useState, useEffect } from 'react';
import api from '../../lib/axios';
import { useFastQuery } from '../../lib/swr';
import ConfirmModal from '../../components/ConfirmModal';
import {
  PlusIcon,
  PencilSquareIcon,
  TrashIcon,
  CheckCircleIcon,
  ClipboardDocumentListIcon,
} from '@heroicons/react/24/outline';

// ─── Types ───────────────────────────────────────────────────────────────────
interface SubscriptionPlan {
  _id: string;
  name: string;
  price: number;
  durationMonths: number;
  features?: string[];
  description?: string;
  freezeDays?: number;
  privateSessionsCount?: number;
  popular?: boolean;
}

const Plans = () => {
  const { data: plansData, mutate: mutatePlans } = useFastQuery('/subscriptions/plans');
  const subscriptionPlans: SubscriptionPlan[] = Array.isArray(plansData) ? plansData : [];

  const [message, setMessage] = useState('');
  const showMsg = (m: string) => { setMessage(m); setTimeout(() => setMessage(''), 3500); };

  // Plan Form State
  const emptyPlanForm = { name: '', price: '', durationMonths: '', freezeDays: '', privateSessionsCount: '', features: '', description: '' };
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
    setPlanForm({
      name: plan.name,
      price: String(plan.price),
      durationMonths: String(plan.durationMonths),
      freezeDays: String(plan.freezeDays || ''),
      privateSessionsCount: String(plan.privateSessionsCount || ''),
      features: (plan.features || []).join('\n'),
      description: plan.description || '',
    });
    setShowPlanModal(true);
  };

  const handleSubmitPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: planForm.name,
      price: Number(planForm.price),
      durationMonths: Number(planForm.durationMonths),
      freezeDays: planForm.freezeDays ? Number(planForm.freezeDays) : undefined,
      privateSessionsCount: planForm.privateSessionsCount ? Number(planForm.privateSessionsCount) : undefined,
      features: planForm.features.split('\n').map(f => f.trim()).filter(Boolean),
      description: planForm.description,
    };
    try {
      if (editingPlanId) {
        await api.put(`/subscriptions/plans/${editingPlanId}`, payload);
        showMsg('✅ تم تعديل الخطة');
      } else {
        await api.post('/subscriptions/plans', payload);
        showMsg('✅ تم إنشاء الخطة');
      }
      setShowPlanModal(false);
      mutatePlans();
    } catch (err: any) {
      showMsg('❌ ' + (err.response?.data?.message || 'خطأ'));
    }
  };

  const handleDeletePlan = async () => {
    if (!planToDelete) return;
    try {
      await api.delete(`/subscriptions/plans/${planToDelete._id}`);
      showMsg('✅ تم حذف الخطة');
      setPlanToDelete(null);
      mutatePlans();
    } catch (err: any) {
      showMsg('❌ ' + (err.response?.data?.message || 'فشل الحذف'));
    }
  };

  // Plan accent colors — matches screenshot design
  const planAccents = [
    { accent: '#00d4ff', glow: 'rgba(0,212,255,0.12)', border: 'rgba(0,212,255,0.3)', bg: 'rgba(0,212,255,0.04)' },
    { accent: '#818cf8', glow: 'rgba(99,102,241,0.2)', border: 'rgba(99,102,241,0.5)', bg: 'rgba(99,102,241,0.08)' },
    { accent: '#34d399', glow: 'rgba(16,185,129,0.12)', border: 'rgba(16,185,129,0.3)', bg: 'rgba(16,185,129,0.04)' },
    { accent: '#f59e0b', glow: 'rgba(245,158,11,0.12)', border: 'rgba(245,158,11,0.3)', bg: 'rgba(245,158,11,0.04)' },
  ];

  const comparisonFeatures = [
    { key: 'مدة الاشتراك', getValue: (p: SubscriptionPlan) => `${p.durationMonths} ${p.durationMonths === 1 ? 'شهر' : 'أشهر'}` },
    { key: 'جلسات التدريب الخاص', getValue: (p: SubscriptionPlan) => p.privateSessionsCount ? `${p.privateSessionsCount} جلسات` : '—' },
    { key: 'أيام التجميد', getValue: (p: SubscriptionPlan) => `${p.freezeDays || 3} أيام` },
    { key: 'الحالة', getValue: () => 'متاحة للتسجيل' },
  ];

  return (
    <div className="page">
      {/* ─── Page Header ─── */}
      <div className="page-header" style={{ marginBottom: 32 }}>
        <button
          className="btn-primary"
          onClick={openAddPlan}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '10px 20px', borderRadius: 12, fontWeight: 700, fontSize: 14 }}
        >
          <PlusIcon style={{ width: 18, height: 18 }} />
          إضافة خطة
        </button>
        <div style={{ textAlign: 'right' }}>
          <h1 style={{ margin: 0 }}>الخطط</h1>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
            خطط مرنة لكل هدف · صمّم باقات الاشتراك والأسعار والمزايا لأعضائك
          </div>
        </div>
      </div>

      {/* ─── Message ─── */}
      {message && (
        <div style={{
          padding: '12px 20px', borderRadius: 12, marginBottom: 20,
          background: message.startsWith('✅') ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)',
          color: message.startsWith('✅') ? '#34d399' : '#f87171',
          border: `1px solid ${message.startsWith('✅') ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)'}`,
          fontWeight: 700, textAlign: 'center',
        }}>{message}</div>
      )}

      {/* ─── Plan Cards ─── */}
      {subscriptionPlans.length === 0 ? (
        <div style={{
          textAlign: 'center', padding: '80px 20px', background: 'var(--bg-card)',
          borderRadius: 20, border: '1px dashed var(--border-color)', color: 'var(--text-muted)', marginBottom: 24,
        }}>
          <ClipboardDocumentListIcon style={{ width: 52, height: 52, margin: '0 auto 16px', opacity: 0.4 }} />
          <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>لا توجد خطط اشتراك بعد</div>
          <div style={{ fontSize: 14 }}>اضغط "إضافة خطة" لإنشاء أول خطة اشتراك</div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 24, marginBottom: 32 }}>
          {subscriptionPlans.map((plan, idx) => {
            const color = planAccents[idx % planAccents.length];
            const isPopular = idx === 1 || plan.popular;
            const isAnnual = idx >= 2;
            return (
              <div
                key={plan._id}
                style={{
                  background: isPopular
                    ? `linear-gradient(145deg, rgba(99,102,241,0.14) 0%, rgba(99,102,241,0.05) 100%)`
                    : `var(--bg-card)`,
                  border: `1.5px solid ${color.border}`,
                  borderRadius: 24,
                  padding: '28px 24px 20px',
                  position: 'relative',
                  boxShadow: isPopular
                    ? `0 8px 40px rgba(99,102,241,0.18), 0 0 0 1px rgba(99,102,241,0.15)`
                    : `0 4px 20px rgba(0,0,0,0.2)`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 0,
                  transition: 'transform 0.2s, box-shadow 0.2s',
                }}
              >
                {/* Badge */}
                {isPopular && (
                  <div style={{
                    position: 'absolute', top: -13, right: 24,
                    background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
                    color: '#fff', fontSize: 11, fontWeight: 800,
                    padding: '5px 16px', borderRadius: 20,
                    boxShadow: '0 4px 14px rgba(99,102,241,0.5)',
                    letterSpacing: '0.3px',
                  }}>الأكثر اشتراكاً</div>
                )}
                {!isPopular && isAnnual && (
                  <div style={{
                    position: 'absolute', top: -13, right: 24,
                    background: 'rgba(16,185,129,0.15)', color: '#34d399',
                    border: '1px solid rgba(16,185,129,0.4)',
                    fontSize: 11, fontWeight: 800, padding: '5px 16px', borderRadius: 20,
                  }}>أفضل قيمة</div>
                )}

                {/* Plan Name */}
                <div style={{ fontSize: 20, fontWeight: 800, color: '#fff', textAlign: 'right', marginBottom: 12, marginTop: (isPopular || isAnnual) ? 8 : 0 }}>
                  {plan.name}
                </div>

                {/* Price */}
                <div style={{ textAlign: 'right', marginBottom: 20 }}>
                  <span style={{ fontSize: 46, fontWeight: 900, color: color.accent, lineHeight: 1 }}>
                    {plan.price.toLocaleString()}
                  </span>
                  <span style={{ fontSize: 13, color: 'var(--text-muted)', marginRight: 8 }}>
                    ج.م / {plan.durationMonths === 1 ? 'شهر' : plan.durationMonths === 12 ? 'سنة' : `${plan.durationMonths} أشهر`}
                  </span>
                </div>

                {/* Features List */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20, flex: 1 }}>
                  {(plan.features && plan.features.length > 0 ? plan.features : [
                    'دخول مفتوح لصالة الجيم',
                    'تقييم لياقة أولي',
                    'مراقبة الحضور عبر QR',
                    `تجميد حتى ${plan.freezeDays || 3} أيام`,
                  ]).map((feat, fi) => (
                    <div key={fi} style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'flex-end', fontSize: 13, color: 'rgba(255,255,255,0.8)' }}>
                      <span>{feat}</span>
                      <CheckCircleIcon style={{ width: 17, height: 17, color: color.accent, flexShrink: 0 }} />
                    </div>
                  ))}
                  {plan.privateSessionsCount ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'flex-end', fontSize: 13, color: 'rgba(255,255,255,0.8)' }}>
                      <span>{plan.privateSessionsCount} جلسة مع مدرب خاص</span>
                      <CheckCircleIcon style={{ width: 17, height: 17, color: color.accent, flexShrink: 0 }} />
                    </div>
                  ) : null}
                </div>

                {/* Divider */}
                <div style={{ height: 1, background: `${color.border}`, marginBottom: 16 }} />

                {/* Action Buttons */}
                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    onClick={() => setPlanToDelete(plan)}
                    style={{
                      padding: '10px 0', borderRadius: 12, border: '1px solid rgba(239,68,68,0.3)',
                      background: 'rgba(239,68,68,0.06)', color: '#f87171', cursor: 'pointer',
                      fontFamily: 'Cairo, sans-serif', fontWeight: 700, fontSize: 13, flex: 1,
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                      transition: 'all 0.2s',
                    }}
                  >
                    <TrashIcon style={{ width: 15, height: 15 }} />
                    حذف
                  </button>
                  <button
                    onClick={() => openEditPlan(plan)}
                    style={{
                      padding: '10px 0', borderRadius: 12,
                      border: `1px solid ${color.border}`,
                      background: color.glow, color: color.accent, cursor: 'pointer',
                      fontFamily: 'Cairo, sans-serif', fontWeight: 700, fontSize: 13, flex: 2,
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                      transition: 'all 0.2s',
                    }}
                  >
                    <PencilSquareIcon style={{ width: 15, height: 15 }} />
                    تعديل الخطة
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ─── Comparison Table ─── */}
      {subscriptionPlans.length > 0 && (
        <div style={{ background: 'var(--bg-card)', borderRadius: 20, padding: 24, border: '1px solid var(--border-color)' }}>
          <div style={{ textAlign: 'right', marginBottom: 20 }}>
            <div style={{ fontSize: 18, fontWeight: 800, color: '#fff' }}>مقارنة المزايا والسياسات</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
              الأسعار تشمل رسوم الاشتراك · العملة الجنيه المصري
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'right', direction: 'rtl' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <th style={{ padding: '12px 16px', color: 'var(--text-muted)', fontWeight: 700, fontSize: 13, minWidth: 160 }}>الميزة</th>
                  {subscriptionPlans.map((p, idx) => (
                    <th key={p._id} style={{ padding: '12px 16px', color: planAccents[idx % planAccents.length].accent, fontWeight: 800, fontSize: 14, textAlign: 'center', minWidth: 140 }}>
                      {p.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {comparisonFeatures.map((feat, fi) => (
                  <tr key={fi} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)', background: fi % 2 === 0 ? 'rgba(255,255,255,0.01)' : 'transparent' }}>
                    <td style={{ padding: '14px 16px', color: 'var(--text-muted)', fontWeight: 600, fontSize: 13 }}>{feat.key}</td>
                    {subscriptionPlans.map(p => (
                      <td key={p._id} style={{ padding: '14px 16px', color: '#e2e8f0', fontWeight: 700, fontSize: 13, textAlign: 'center' }}>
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

      {/* ─── Add/Edit Plan Modal ─── */}
      {showPlanModal && (
        <div className="modal-overlay" onClick={() => setShowPlanModal(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: 500 }}>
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
                    type="number" min="0"
                    value={planForm.price}
                    onChange={e => setPlanForm({ ...planForm, price: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label>المدة (أشهر)</label>
                  <input
                    type="number" min="1"
                    value={planForm.durationMonths}
                    onChange={e => setPlanForm({ ...planForm, durationMonths: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label>أيام التجميد</label>
                  <input
                    type="number" min="0"
                    value={planForm.freezeDays}
                    onChange={e => setPlanForm({ ...planForm, freezeDays: e.target.value })}
                    placeholder="مثال: 7"
                  />
                </div>
                <div>
                  <label>جلسات التدريب الخاص</label>
                  <input
                    type="number" min="0"
                    value={planForm.privateSessionsCount}
                    onChange={e => setPlanForm({ ...planForm, privateSessionsCount: e.target.value })}
                    placeholder="مثال: 4"
                  />
                </div>
              </div>
              <div>
                <label>المزايا (كل مزية في سطر)</label>
                <textarea
                  rows={4}
                  value={planForm.features}
                  onChange={e => setPlanForm({ ...planForm, features: e.target.value })}
                  placeholder={'دخول مفتوح للجيم\nتقييم لياقة أولي\nمراقبة الحضور عبر QR'}
                  style={{ width: '100%', padding: '10px 14px', borderRadius: 10, background: 'var(--bg-input)', border: '1px solid var(--border-color)', color: '#fff', fontSize: 13, fontFamily: 'Cairo, sans-serif', resize: 'vertical' }}
                />
              </div>
              <div style={{ marginTop: 12 }}>
                <label>وصف (اختياري)</label>
                <input
                  value={planForm.description}
                  onChange={e => setPlanForm({ ...planForm, description: e.target.value })}
                  placeholder="وصف مختصر للخطة"
                />
              </div>
              <button
                type="submit"
                className="btn-primary"
                style={{ width: '100%', marginTop: 16, padding: 13, borderRadius: 12, fontWeight: 700, fontSize: 15 }}
              >
                {editingPlanId ? '💾 حفظ التعديلات' : '+ إضافة الخطة'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ─── Confirm Delete ─── */}
      <ConfirmModal
        open={!!planToDelete}
        type="danger"
        title="تأكيد حذف الخطة"
        message={
          <span>
            هل أنت متأكد من حذف خطة <strong className="confirm-highlight">"{planToDelete?.name}"</strong>؟
            <br />
            <span style={{ fontSize: 13, color: '#f87171', display: 'block', marginTop: 6 }}>
              سيؤثر هذا على الاشتراكات المرتبطة بهذه الخطة.
            </span>
          </span>
        }
        confirmText="نعم، احذف الخطة"
        cancelText="إلغاء"
        onConfirm={handleDeletePlan}
        onCancel={() => setPlanToDelete(null)}
      />
    </div>
  );
};

export default Plans;
