'use client';
import React, { useState, useMemo } from 'react';
import api from '../../lib/axios';
import { useFastQuery, invalidateData } from '../../lib/swr';
import { getLocalDateString } from '../../lib/qrUtils';
import ConfirmModal from '../../components/ConfirmModal';
import TopHeader from '../../components/TopHeader';
import { AnimatedNumber } from '../../components/AnimatedCharts';
import {
  MagnifyingGlassIcon,
  XMarkIcon,
  PauseCircleIcon,
  PlayCircleIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';

export default function SubscriptionsPage() {
  const todayStr = getLocalDateString();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'frozen' | 'expired'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  const [showSubModal, setShowSubModal] = useState(false);
  const [subForm, setSubForm] = useState({
    memberId: '',
    planId: '',
    pricePaid: '',
    paidAmount: '',
    paymentMethod: 'CASH',
    notes: '',
    startDate: todayStr,
  });

  const [confirmModal, setConfirmModal] = useState<{ open: boolean; title: string; message: string; onConfirm: () => void } | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: subsData, mutate: mutateSubs } = useFastQuery('/subscriptions');
  const { data: plansData } = useFastQuery('/subscriptions/plans');
  const { data: membersData } = useFastQuery('/members');

  const rawSubs: any[] = Array.isArray(subsData) ? subsData : [];
  const plans: any[] = Array.isArray(plansData) ? plansData : [];
  const members: any[] = Array.isArray(membersData) ? membersData : [];

  const displaySubs = useMemo(() => {
    const now = new Date();
    return rawSubs.map((s: any) => {
      let computedStatus: 'active' | 'frozen' | 'expired' = s.status || 'active';
      if (computedStatus === 'active' && s.endDate && new Date(s.endDate) < now) {
        computedStatus = 'expired';
      }
      return {
        _id: s._id,
        memberId: s.member?._id || '',
        memberName: s.member?.name || 'عضو غير معروف',
        planId: s.plan?._id || '',
        planName: s.plan?.name || 'باقة اشتراك',
        startDate: s.startDate ? new Date(s.startDate).toLocaleDateString('ar-EG') : '—',
        endDate: s.endDate ? new Date(s.endDate).toLocaleDateString('ar-EG') : '—',
        status: computedStatus,
        price: s.pricePaid || 0,
        createdAt: s.createdAt,
        raw: s,
      };
    });
  }, [rawSubs]);

  const now = new Date();
  const currMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const activeCount = displaySubs.filter((s) => s.status === 'active').length;
  const frozenCount = displaySubs.filter((s) => s.status === 'frozen').length;
  const expiredCount = displaySubs.filter((s) => s.status === 'expired').length;
  const subsThisMonth = displaySubs.filter((s) => s.createdAt && new Date(s.createdAt) >= currMonthStart).length;
  const totalValue = displaySubs.reduce((sum, s) => sum + (s.price || 0), 0);

  const filteredList = useMemo(() => {
    return displaySubs.filter((item) => {
      const q = search.trim().toLowerCase();
      const matchSearch = !q || item.memberName.toLowerCase().includes(q) || item.planName.toLowerCase().includes(q);
      let matchStatus = true;
      if (statusFilter !== 'all') matchStatus = item.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [displaySubs, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredList.length / itemsPerPage));
  const paginatedList = filteredList.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  const startIdx = filteredList.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const endIdx = Math.min(currentPage * itemsPerPage, filteredList.length);

  const handleOpenNewSub = (preselectedMemberId = '', preselectedPlanId = '') => {
    const defaultPlan = plans.find((p) => p._id === preselectedPlanId) || plans[0];
    setSubForm({
      memberId: preselectedMemberId,
      planId: defaultPlan?._id || '',
      pricePaid: defaultPlan?.price ? String(defaultPlan.price) : '',
      paidAmount: defaultPlan?.price ? String(defaultPlan.price) : '',
      paymentMethod: 'CASH',
      notes: '',
      startDate: todayStr,
    });
    setErrorMessage('');
    setShowSubModal(true);
  };

  const handlePlanChange = (planId: string) => {
    const selected = plans.find(p => p._id === planId);
    setSubForm(prev => ({
      ...prev,
      planId,
      pricePaid: selected?.price ? String(selected.price) : '',
      paidAmount: selected?.price ? String(selected.price) : '',
    }));
  };

  const handleSubSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    if (!subForm.memberId || !subForm.planId) {
      setErrorMessage('يرجى اختيار العضو والباقة');
      return;
    }

    setIsSubmitting(true);
    try {
      await api.post('/subscriptions', {
        memberId: subForm.memberId,
        planId: subForm.planId,
        pricePaid: Number(subForm.pricePaid),
        paidAmount: Number(subForm.paidAmount),
        paymentMethod: subForm.paymentMethod,
        notes: subForm.notes,
        startDate: subForm.startDate,
      });
      setShowSubModal(false);
      invalidateData(/^\/subscriptions/);
      mutateSubs();
    } catch (err: any) {
      setErrorMessage(err.response?.data?.message || 'حدث خطأ أثناء إضافة الاشتراك');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleFreeze = async (sub: any) => {
    const isFrozen = sub.status === 'frozen';
    const action = isFrozen ? 'unfreeze' : 'freeze';
    try {
      await api.post(`/subscriptions/${sub._id}/${action}`);
      invalidateData(/^\/subscriptions/);
      mutateSubs();
    } catch (err: any) {
      alert(err.response?.data?.message || 'فشل تغيير حالة الاشتراك');
    }
  };

  const handleExportCSV = () => {
    if (filteredList.length === 0) return;
    const headers = ['العضو', 'الخطة', 'البداية', 'الانتهاء', 'الحالة', 'المبلغ'];
    const rows = filteredList.map(s => [
      `"${s.memberName}"`,
      `"${s.planName}"`,
      `"${s.startDate}"`,
      `"${s.endDate}"`,
      `"${s.status === 'active' ? 'نشط' : s.status === 'frozen' ? 'مجمد' : 'منتهي'}"`,
      `"${s.price}"`,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `subscriptions_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div style={{ minHeight: '100vh', background: '#0c0d14', color: '#f3f4f6', direction: 'rtl' }}>
      <TopHeader title="الاشتراكات" />

      <main style={{ padding: '28px 36px 40px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28, flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div style={{ fontSize: 24, fontWeight: 800, color: '#ffffff' }}>إدارة الاشتراكات بمرونة تامة</div>
            <div style={{ fontSize: 13, color: '#8c90a4', marginTop: 4 }}>
              فعّل اشتراكات جديدة، جدّد الباقات، وتابع التجميد والانتهاء لحظياً.
            </div>
          </div>

          <button
            onClick={() => handleOpenNewSub()}
            style={{
              background: '#6366f1',
              color: '#ffffff',
              borderRadius: 8,
              padding: '10px 24px',
              fontWeight: 700,
              fontSize: 13,
              boxShadow: '0 4px 14px rgba(99, 102, 241, 0.35)',
            }}
          >
            + اشتراك جديد
          </button>
        </div>

        {/* 3 Dynamic KPI Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 16, marginBottom: 24 }}>
          <div className="card-animate-in" style={{ background: '#151622', border: '1px solid rgba(255, 255, 255, 0.06)', borderRadius: 16, padding: '24px 26px', textAlign: 'right' }}>
            <div style={{ fontSize: 12, color: '#8c90a4', fontWeight: 600, marginBottom: 12 }}>الاشتراكات النشطة</div>
            <div style={{ fontSize: 32, fontWeight: 800, color: '#ffffff', lineHeight: 1 }}><AnimatedNumber value={activeCount} /></div>
            <div style={{ fontSize: 11, color: '#22c55e', fontWeight: 700, marginTop: 12 }}>
              من إجمالي {displaySubs.length} اشتراك
            </div>
          </div>

          <div className="card-animate-in" style={{ background: '#151622', border: '1px solid rgba(255, 255, 255, 0.06)', borderRadius: 16, padding: '24px 26px', textAlign: 'right', animationDelay: '70ms' }}>
            <div style={{ fontSize: 12, color: '#8c90a4', fontWeight: 600, marginBottom: 12 }}>اشتراكات وتجديدات الشهر</div>
            <div style={{ fontSize: 32, fontWeight: 800, color: '#ffffff', lineHeight: 1 }}><AnimatedNumber value={subsThisMonth} /></div>
            <div style={{ fontSize: 11, color: '#818cf8', fontWeight: 700, marginTop: 12 }}>
              مجمد: {frozenCount} · منتهي: {expiredCount}
            </div>
          </div>

          <div className="card-animate-in" style={{ background: '#151622', border: '1px solid rgba(255, 255, 255, 0.06)', borderRadius: 16, padding: '24px 26px', textAlign: 'right', animationDelay: '140ms' }}>
            <div style={{ fontSize: 12, color: '#8c90a4', fontWeight: 600, marginBottom: 12 }}>إجمالي قيمة الاشتراكات</div>
            <div style={{ fontSize: 32, fontWeight: 800, color: '#ffffff', lineHeight: 1 }}><AnimatedNumber value={totalValue} /></div>
            <div style={{ fontSize: 11, color: '#00d4ff', fontWeight: 700, marginTop: 12 }}>ج.م · المسجلة في النظام</div>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div style={{
          background: '#151622',
          border: '1px solid rgba(255, 255, 255, 0.06)',
          borderRadius: 12,
          padding: '8px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 20,
          flexWrap: 'wrap',
          gap: 10,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {[
              { key: 'all', label: 'كل الاشتراكات', count: displaySubs.length },
              { key: 'active', label: 'نشط', count: activeCount },
              { key: 'frozen', label: 'مجمد', count: frozenCount },
              { key: 'expired', label: 'منتهي', count: expiredCount },
            ].map((f) => (
              <button
                key={f.key}
                onClick={() => { setStatusFilter(f.key as any); setCurrentPage(1); }}
                style={{
                  background: statusFilter === f.key ? '#1f2133' : 'transparent',
                  color: statusFilter === f.key ? '#ffffff' : '#8c90a4',
                  borderRadius: 8,
                  padding: '6px 14px',
                  fontSize: 12,
                  fontWeight: statusFilter === f.key ? 700 : 500,
                }}
              >
                {f.label} <span style={{ opacity: 0.7 }}>{f.count}</span>
              </button>
            ))}
          </div>

          <div style={{ position: 'relative', width: 250 }}>
            <input
              type="text"
              placeholder="بحث باسم العضو أو الباقة..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
              style={{
                width: '100%',
                background: '#10111a',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: 8,
                padding: '8px 36px 8px 12px',
                fontSize: 12,
                color: '#ffffff',
              }}
            />
            <MagnifyingGlassIcon style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', width: 15, height: 15, color: '#55586d' }} />
          </div>
        </div>

        {/* Table Card */}
        <div style={{ background: '#151622', border: '1px solid rgba(255, 255, 255, 0.06)', borderRadius: 16, padding: '24px 26px', marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#ffffff' }}>سجل الاشتراكات</div>
            <button onClick={handleExportCSV} style={{ background: 'transparent', color: '#8c90a4', fontSize: 12, fontWeight: 600 }}>
              تصدير Excel ↓
            </button>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'right' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>العضو</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>الباقة</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>المبلغ</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>البداية</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>الانتهاء</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600, textAlign: 'center' }}>الحالة</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600, textAlign: 'left' }}>الإجراءات</th>
                </tr>
              </thead>
              <tbody>
                {paginatedList.map((sub, idx) => {
                  const isFrozen = sub.status === 'frozen';
                  const isExpired = sub.status === 'expired';
                  return (
                    <tr
                      key={sub._id}
                      style={{ borderBottom: idx < paginatedList.length - 1 ? '1px solid rgba(255, 255, 255, 0.03)' : 'none' }}
                    >
                      <td style={{ padding: '16px 14px', fontSize: 13, fontWeight: 700, color: '#ffffff' }}>{sub.memberName}</td>
                      <td style={{ padding: '16px 14px', fontSize: 12, color: '#8c90a4' }}>{sub.planName}</td>
                      <td style={{ padding: '16px 14px', fontSize: 12, color: '#22c55e', fontWeight: 700 }}>{sub.price.toLocaleString()} ج.م</td>
                      <td style={{ padding: '16px 14px', fontSize: 12, color: '#8c90a4', fontFamily: 'Inter, sans-serif' }}>{sub.startDate}</td>
                      <td style={{ padding: '16px 14px', fontSize: 12, color: '#8c90a4', fontFamily: 'Inter, sans-serif' }}>{sub.endDate}</td>
                      <td style={{ padding: '16px 14px', textAlign: 'center' }}>
                        <span style={{
                          background: isFrozen ? '#3b2e18' : isExpired ? '#3d1a24' : '#143323',
                          color: isFrozen ? '#f59e0b' : isExpired ? '#ef4444' : '#22c55e',
                          border: `1px solid ${isFrozen ? 'rgba(245,158,11,0.3)' : isExpired ? 'rgba(239,68,68,0.3)' : 'rgba(34,197,94,0.3)'}`,
                          borderRadius: 6,
                          padding: '3px 14px',
                          fontSize: 11,
                          fontWeight: 700,
                          display: 'inline-block',
                        }}>
                          {isFrozen ? 'مجمد' : isExpired ? 'منتهي' : 'نشط'}
                        </span>
                      </td>
                      <td style={{ padding: '16px 14px', textAlign: 'left' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: 10 }}>
                          <button
                            onClick={() => handleOpenNewSub(sub.memberId, sub.planId)}
                            style={{ background: 'transparent', color: '#818cf8', fontSize: 12, fontWeight: 600, padding: 0 }}
                          >
                            تجديد
                          </button>
                          <button
                            onClick={() => handleToggleFreeze(sub)}
                            title={isFrozen ? 'إلغاء التجميد' : 'تجميد الاشتراك'}
                            style={{ background: 'transparent', color: isFrozen ? '#22c55e' : '#f59e0b', padding: 4 }}
                          >
                            {isFrozen ? <PlayCircleIcon style={{ width: 17, height: 17 }} /> : <PauseCircleIcon style={{ width: 17, height: 17 }} />}
                          </button>
                          <button
                            onClick={() => {
                              setConfirmModal({
                                open: true,
                                title: 'حذف الاشتراك',
                                message: `هل أنت متأكد من حذف اشتراك ${sub.memberName}؟`,
                                onConfirm: async () => {
                                  await api.delete(`/subscriptions/${sub._id}`);
                                  invalidateData(/^\/subscriptions/);
                                  mutateSubs();
                                  setConfirmModal(null);
                                },
                              });
                            }}
                            title="حذف الاشتراك"
                            style={{ background: 'transparent', color: '#ef4444', padding: 4 }}
                          >
                            <TrashIcon style={{ width: 16, height: 16 }} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {paginatedList.length === 0 && (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: 36, color: '#8c90a4', fontSize: 13 }}>
                      لا توجد اشتراكات مسجلة حتى الآن
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 24, paddingTop: 16, borderTop: '1px solid rgba(255, 255, 255, 0.04)' }}>
            <div style={{ fontSize: 12, color: '#55586d' }}>
              عرض {startIdx}-{endIdx} من {filteredList.length} سجل
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                <button
                  key={page}
                  onClick={() => setCurrentPage(page)}
                  style={{
                    width: 28, height: 28, borderRadius: 6,
                    background: currentPage === page ? '#6366f1' : '#10111a',
                    color: currentPage === page ? '#ffffff' : '#8c90a4',
                    border: '1px solid rgba(255, 255, 255, 0.06)',
                    fontSize: 12, fontWeight: 700,
                  }}
                >
                  {page}
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>

      {/* Add / Renew Subscription Modal */}
      {showSubModal && (
        <div className="modal-overlay" onClick={() => setShowSubModal(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: 540, padding: '24px 28px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#fff' }}>اشتراك جديد / تجديد</h3>
              <button onClick={() => setShowSubModal(false)} style={{ background: 'transparent', color: '#8c90a4' }}>
                <XMarkIcon style={{ width: 20, height: 20 }} />
              </button>
            </div>

            {errorMessage && (
              <div style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444', padding: '10px 14px', borderRadius: 8, fontSize: 12, marginBottom: 16 }}>
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleSubSubmit}>
              <div style={{ marginBottom: 14 }}>
                <label style={{ fontSize: 12, color: '#8c90a4', marginBottom: 6, display: 'block' }}>اختر العضو *</label>
                <select required value={subForm.memberId} onChange={e => setSubForm({ ...subForm, memberId: e.target.value })}>
                  <option value="">-- اضغط لاختيار عضو --</option>
                  {members.map(m => (
                    <option key={m._id} value={m._id}>{m.name} ({m.phone})</option>
                  ))}
                </select>
              </div>

              <div style={{ marginBottom: 14 }}>
                <label style={{ fontSize: 12, color: '#8c90a4', marginBottom: 6, display: 'block' }}>باقة الاشتراك *</label>
                <select required value={subForm.planId} onChange={e => handlePlanChange(e.target.value)}>
                  {plans.map(p => (
                    <option key={p._id} value={p._id}>{p.name} - {p.price} ج.م</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
                <div>
                  <label style={{ fontSize: 12, color: '#8c90a4', marginBottom: 6, display: 'block' }}>المبلغ الإجمالي (ج.م) *</label>
                  <input required type="number" value={subForm.pricePaid} onChange={e => setSubForm({ ...subForm, pricePaid: e.target.value })} />
                </div>
                <div>
                  <label style={{ fontSize: 12, color: '#8c90a4', marginBottom: 6, display: 'block' }}>المبلغ المدفوع الآن *</label>
                  <input required type="number" value={subForm.paidAmount} onChange={e => setSubForm({ ...subForm, paidAmount: e.target.value })} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
                <div>
                  <label style={{ fontSize: 12, color: '#8c90a4', marginBottom: 6, display: 'block' }}>طريقة الدفع</label>
                  <select value={subForm.paymentMethod} onChange={e => setSubForm({ ...subForm, paymentMethod: e.target.value })}>
                    <option value="CASH">نقدي (Cash)</option>
                    <option value="CARD">بطاقة / فيزا</option>
                    <option value="BANK_TRANSFER">تحويل بنكي / محفظة</option>
                    <option value="ONLINE">دفع إلكتروني</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 12, color: '#8c90a4', marginBottom: 6, display: 'block' }}>تاريخ البداية</label>
                  <input type="date" value={subForm.startDate} onChange={e => setSubForm({ ...subForm, startDate: e.target.value })} />
                </div>
              </div>

              <div style={{ marginBottom: 16 }}>
                <label style={{ fontSize: 12, color: '#8c90a4', marginBottom: 6, display: 'block' }}>ملاحظات</label>
                <input placeholder="اختياري" value={subForm.notes} onChange={e => setSubForm({ ...subForm, notes: e.target.value })} />
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 22 }}>
                <button type="submit" disabled={isSubmitting} style={{ flex: 1, background: '#6366f1', color: '#fff', borderRadius: 8, padding: '12px', fontWeight: 700, fontSize: 13 }}>
                  {isSubmitting ? 'جاري التأكيد...' : 'إتمام وتفعيل الاشتراك'}
                </button>
                <button type="button" onClick={() => setShowSubModal(false)} style={{ background: '#202330', color: '#8c90a4', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8, padding: '12px 20px', fontSize: 13 }}>
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmModal && confirmModal.open && (
        <ConfirmModal
          open={true}
          type="danger"
          title={confirmModal.title}
          message={confirmModal.message}
          confirmText="نعم، احذف"
          cancelText="إلغاء"
          onConfirm={confirmModal.onConfirm}
          onCancel={() => setConfirmModal(null)}
        />
      )}
    </div>
  );
}
