'use client';
import React, { useState, useMemo } from 'react';
import api from '../../lib/axios';
import { useFastQuery, invalidateData } from '../../lib/swr';
import { useLanguage } from '../../context/LanguageContext';
import { translateApiText, formatCurrencyLabel } from '../../lib/i18n';
import TopHeader from '../../components/TopHeader';
import ConfirmModal from '../../components/ConfirmModal';
import { AnimatedNumber, AnimatedStatEqualizer } from '../../components/AnimatedCharts';
import { getLocalDateString } from '../../lib/qrUtils';
import {
  Search,
  X,
  PauseCircle,
  PlayCircle,
  Trash2,
} from 'lucide-react';

export default function SubscriptionsPage() {
  const { lang, dir, isAr, pick } = useLanguage();
  const currency = formatCurrencyLabel(lang);
  const dateLocale = lang === 'ar' ? 'ar-EG' : 'en-US';
  const todayStr = getLocalDateString();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'frozen' | 'expired'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  const [showSubModal, setShowSubModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [subForm, setSubForm] = useState({
    memberId: '',
    planId: '',
    pricePaid: '',
    paidAmount: '',
    paymentMethod: 'CASH',
    notes: '',
    startDate: todayStr,
  });

  const [confirmModal, setConfirmModal] = useState<{
    open: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);

  const { data: subsData, mutate: mutateSubs } = useFastQuery('/subscriptions');
  const { data: plansData } = useFastQuery('/subscriptions/plans');
  const { data: membersData } = useFastQuery('/members');

  const rawSubs: any[] = Array.isArray(subsData) ? subsData : [];
  const plans: any[] = Array.isArray(plansData) ? plansData : [];
  const members: any[] = Array.isArray(membersData) ? membersData : [];

  const now = new Date();
  const displaySubs = useMemo(() => {
    return rawSubs.map((s: any) => {
      let status: 'active' | 'frozen' | 'expired' = s.status || 'active';
      if (status === 'active' && s.endDate && new Date(s.endDate) < now) {
        status = 'expired';
      }
      return {
        _id: s._id,
        memberId: s.member?._id || s.member || '',
        memberName: s.member?.name || pick('عضو غير معروف', 'Unknown Member'),
        planId: s.plan?._id || s.plan || '',
        planName: translateApiText(s.plan?.name || 'باقة غير محددة', lang),
        startDate: s.startDate ? new Date(s.startDate).toLocaleDateString(dateLocale) : '—',
        endDate: s.endDate ? new Date(s.endDate).toLocaleDateString(dateLocale) : '—',
        status,
        price: s.pricePaid ?? 0,
        createdAt: s.createdAt,
        raw: s,
      };
    });
  }, [rawSubs, lang, dateLocale, pick]);

  const activeCount = displaySubs.filter(s => s.status === 'active').length;
  const frozenCount = displaySubs.filter(s => s.status === 'frozen').length;
  const expiredCount = displaySubs.filter(s => s.status === 'expired').length;
  const thisMonthSubs = useMemo(() => {
    return displaySubs.filter(s => {
      if (!s.createdAt) return false;
      const d = new Date(s.createdAt);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    });
  }, [displaySubs]);

  const renewalsThisMonth = thisMonthSubs.length;
  const totalValue = thisMonthSubs.reduce((sum, s) => sum + (s.price || 0), 0);
  const activePct = displaySubs.length > 0 ? Math.round((activeCount / displaySubs.length) * 100) : 0;

  const filteredList = useMemo(() => {
    return displaySubs.filter((item) => {
      const q = search.trim().toLowerCase();
      const matchSearch = !q || item.memberName.toLowerCase().includes(q) || item.planName.toLowerCase().includes(q);
      const matchStatus = statusFilter === 'all' || item.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [displaySubs, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredList.length / itemsPerPage));
  const paginatedList = filteredList.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  const startIdx = filteredList.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const endIdx = Math.min(currentPage * itemsPerPage, filteredList.length);

  const handleOpenNewSub = (presetMemberId = '', presetPlanId = '') => {
    const targetPlan = plans.find(p => p._id === presetPlanId) || plans[0];
    setSubForm({
      memberId: presetMemberId,
      planId: targetPlan?._id || '',
      pricePaid: targetPlan?.price ? String(targetPlan.price) : '',
      paidAmount: targetPlan?.price ? String(targetPlan.price) : '',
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
      pricePaid: selected?.price !== undefined ? String(selected.price) : '',
      paidAmount: selected?.price !== undefined ? String(selected.price) : '',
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
      invalidateData(/^\/(subscriptions|reports|payments)/);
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
      invalidateData(/^\/(subscriptions|reports)/);
      mutateSubs();
    } catch (err: any) {
      setErrorMessage(err.response?.data?.message || 'فشل تغيير حالة الاشتراك');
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
    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `subscriptions_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-dark)', color: 'var(--text-main)', direction: dir }}>
      <TopHeader title={pick('الاشتراكات', 'Subscriptions')} />

      <main style={{ padding: '28px 36px 40px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28, flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-heading)' }}>
              {pick('إدارة الاشتراكات والتجديد', 'Subscriptions & Renewals')}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
              {pick('تتبع كل اشتراك، فعّل، جدّد، أو جمّد الباقات في ثوانٍ.', 'Track memberships, renew plans, and manage freeze statuses.')}
            </div>
          </div>

          <button
            onClick={() => handleOpenNewSub()}
            style={{
              background: 'var(--btn-primary-bg)',
              border: '1px solid var(--btn-primary-border)',
              color: 'var(--btn-primary-text)',
              borderRadius: 8,
              padding: '10px 24px',
              fontWeight: 700,
              fontSize: 13,
            }}
          >
            {pick('+ اشتراك جديد', '+ New Subscription')}
          </button>
        </div>

        {/* 3 Dynamic KPI Cards */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 16,
          marginBottom: 24,
        }}>
          <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: '22px 24px', textAlign: isAr ? 'right' : 'left' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 12 }}>{pick('الاشتراكات النشطة', 'Active Subscriptions')}</div>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-heading)', lineHeight: 1 }}><AnimatedNumber value={activeCount} /></div>
              <AnimatedStatEqualizer color="#a3e635" bars={5} height={24} />
            </div>
            <div style={{ fontSize: 11, color: '#a3e635', fontWeight: 700, marginTop: 12 }}>
              {activePct}% {pick(`من إجمالي الاشتراكات (${displaySubs.length})`, `of total subscriptions (${displaySubs.length})`)}
            </div>
          </div>

          <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: '22px 24px', textAlign: isAr ? 'right' : 'left', animationDelay: '70ms' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 12 }}>{pick('اشتراكات هذا الشهر', 'This Month')}</div>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-heading)', lineHeight: 1 }}><AnimatedNumber value={renewalsThisMonth} /></div>
              <AnimatedStatEqualizer color="#4ade80" bars={5} height={24} />
            </div>
            <div style={{ fontSize: 11, color: '#4ade80', fontWeight: 700, marginTop: 12 }}>{pick('اشتراكاً جديداً ومجدداً', 'new & renewed plans')}</div>
          </div>

          <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: '22px 24px', textAlign: isAr ? 'right' : 'left', animationDelay: '140ms' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 12 }}>{pick('إيراد باقات الشهر', 'Monthly Plan Revenue')}</div>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-heading)', lineHeight: 1 }}><AnimatedNumber value={totalValue} /></div>
              <AnimatedStatEqualizer color="#a3e635" bars={5} height={24} />
            </div>
            <div style={{ fontSize: 11, color: '#a3e635', fontWeight: 700, marginTop: 12 }}>{currency} · {pick('خلال الشهر الحالي', 'current month')}</div>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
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
              { key: 'all', label: `${pick('كل الاشتراكات', 'All')} (${displaySubs.length})` },
              { key: 'active', label: `${pick('ساري', 'Active')} (${activeCount})` },
              { key: 'frozen', label: `${pick('مجمد', 'Frozen')} (${frozenCount})` },
              { key: 'expired', label: `${pick('منتهي', 'Expired')} (${expiredCount})` },
            ].map(tab => (
              <button
                key={tab.key}
                onClick={() => { setStatusFilter(tab.key as any); setCurrentPage(1); }}
                style={{
                  background: statusFilter === tab.key ? 'var(--bg-card-hover)' : 'transparent',
                  color: statusFilter === tab.key ? '#ffffff' : 'var(--text-muted)',
                  borderRadius: 8,
                  padding: '6px 14px',
                  fontSize: 12,
                  fontWeight: statusFilter === tab.key ? 700 : 500,
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div style={{ position: 'relative', width: 260 }}>
            <input
              type="text"
              placeholder={pick('بحث بالاسم أو الخطة', 'Search member or plan...')}
              value={search}
              onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
              style={{
                width: '100%',
                background: 'var(--bg-input)',
                border: '1px solid var(--border-color)',
                borderRadius: 8,
                padding: isAr ? '8px 36px 8px 12px' : '8px 12px 8px 36px',
                fontSize: 12,
                color: 'var(--text-heading)',
              }}
            />
            <Search size={15} style={{ position: 'absolute', [isAr ? 'right' : 'left']: 12, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
          </div>
        </div>

        {/* Table Card */}
        <div style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: 16,
          padding: '24px 26px',
          marginBottom: 20,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#ffffff' }}>{pick('السجلات الأخيرة', 'Recent Subscriptions')}</div>
            <button onClick={handleExportCSV} style={{ background: 'transparent', color: 'var(--text-muted)', fontSize: 12, fontWeight: 600 }}>
              {pick('تصدير Excel ↓', 'Export CSV ↓')}
            </button>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: isAr ? 'right' : 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>{pick('العضو', 'Member')}</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>{pick('الخطة', 'Plan')}</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>{pick('البداية', 'Start')}</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>{pick('الانتهاء', 'End')}</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>{pick('المبلغ', 'Amount')}</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600, textAlign: 'center' }}>{pick('الحالة', 'Status')}</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600, textAlign: isAr ? 'left' : 'right' }}>{pick('الإجراءات', 'Actions')}</th>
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
                      <td style={{ padding: '16px 14px', fontSize: 13, fontWeight: 700, color: 'var(--text-heading)' }}>{sub.memberName}</td>
                      <td style={{ padding: '16px 14px', fontSize: 12, color: 'var(--text-muted)' }}>{sub.planName}</td>
                      <td style={{ padding: '16px 14px', fontSize: 12, color: 'var(--text-muted)' }}>{sub.startDate}</td>
                      <td style={{ padding: '16px 14px', fontSize: 12, color: 'var(--text-muted)' }}>{sub.endDate}</td>
                      <td className="tabular-nums" style={{ padding: '16px 14px', fontSize: 12, color: '#a3e635', fontWeight: 700 }}>{(sub.price || 0).toLocaleString()} {currency}</td>
                      <td style={{ padding: '16px 14px', textAlign: 'center' }}>
                        {isFrozen ? (
                          <span style={{ background: '#3b2e18', color: '#f59e0b', border: '1px solid rgba(245, 158, 11, 0.3)', borderRadius: 6, padding: '3px 14px', fontSize: 11, fontWeight: 700, display: 'inline-block' }}>{pick('مجمد', 'Frozen')}</span>
                        ) : isExpired ? (
                          <span style={{ background: '#3d1a24', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: 6, padding: '3px 14px', fontSize: 11, fontWeight: 700, display: 'inline-block' }}>{pick('منتهي', 'Expired')}</span>
                        ) : (
                          <span style={{ background: 'rgba(163, 230, 53, 0.12)', color: '#a3e635', border: '1px solid rgba(163, 230, 53, 0.28)', borderRadius: 6, padding: '3px 14px', fontSize: 11, fontWeight: 700, display: 'inline-block' }}>{pick('نشط', 'Active')}</span>
                        )}
                      </td>
                      <td style={{ padding: '16px 14px', textAlign: isAr ? 'left' : 'right' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10 }}>
                          <button
                            onClick={() => handleOpenNewSub(sub.memberId, sub.planId)}
                            style={{ background: 'transparent', color: '#a3e635', fontSize: 12, fontWeight: 600 }}
                          >
                            {pick('تجديد الاشتراك', 'Renew')}
                          </button>
                          <button
                            onClick={() => handleToggleFreeze(sub)}
                            title={isFrozen ? pick('إلغاء التجميد', 'Unfreeze') : pick('تجميد الاشتراك', 'Freeze')}
                            style={{ background: 'transparent', color: isFrozen ? '#22c55e' : '#f59e0b', padding: 4 }}
                          >
                            {isFrozen ? <PlayCircle size={17} /> : <PauseCircle size={17} />}
                          </button>
                          <button
                            onClick={() => {
                              setConfirmModal({
                                open: true,
                                title: pick('حذف الاشتراك', 'Delete Subscription'),
                                message: pick(`هل أنت متأكد من حذف اشتراك ${sub.memberName}؟`, `Are you sure you want to delete ${sub.memberName}'s subscription?`),
                                onConfirm: async () => {
                                  await api.delete(`/subscriptions/${sub._id}`);
                                  invalidateData(/^\/(subscriptions|reports|payments)/);
                                  mutateSubs();
                                  setConfirmModal(null);
                                },
                              });
                            }}
                            title={pick('حذف الاشتراك', 'Delete Subscription')}
                            style={{ background: 'transparent', color: '#ef4444', padding: 4 }}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {paginatedList.length === 0 && (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: 36, color: 'var(--text-muted)', fontSize: 13 }}>
                      {pick('لا توجد اشتراكات مسجلة', 'No subscriptions found')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: 24,
            paddingTop: 16,
            borderTop: '1px solid var(--border-color)',
          }}>
            <div style={{ fontSize: 12, color: '#64748b' }}>
              {pick(`عرض ${startIdx}-${endIdx} من ${filteredList.length} سجل`, `Showing ${startIdx}-${endIdx} of ${filteredList.length}`)}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                <button
                  key={page}
                  onClick={() => setCurrentPage(page)}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 6,
                    background: currentPage === page ? 'var(--btn-primary-bg)' : 'var(--bg-input)',
                    color: currentPage === page ? 'var(--btn-primary-text)' : 'var(--text-muted)',
                    border: '1px solid var(--border-color)',
                    fontSize: 12,
                    fontWeight: 700,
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
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#fff' }}>{pick('اشتراك جديد / تجديد', 'New / Renew Subscription')}</h3>
              <button onClick={() => setShowSubModal(false)} style={{ background: 'transparent', color: 'var(--text-muted)' }}>
                <X size={20} />
              </button>
            </div>

            {errorMessage && (
              <div style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444', padding: '10px 14px', borderRadius: 8, fontSize: 12, marginBottom: 16 }}>
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleSubSubmit}>
              <div style={{ marginBottom: 14 }}>
                <label>{pick('اختر العضو *', 'Select Member *')}</label>
                <select required value={subForm.memberId} onChange={e => setSubForm({ ...subForm, memberId: e.target.value })}>
                  <option value="">{pick('-- اضغط لاختيار عضو --', '-- Choose member --')}</option>
                  {members.map(m => (
                    <option key={m._id} value={m._id}>{m.name} ({m.phone})</option>
                  ))}
                </select>
              </div>

              <div style={{ marginBottom: 14 }}>
                <label>{pick('باقة الاشتراك *', 'Subscription Plan *')}</label>
                <select required value={subForm.planId} onChange={e => handlePlanChange(e.target.value)}>
                  <option value="">{pick('-- اختر الباقة --', '-- Choose plan --')}</option>
                  {plans.map(p => (
                    <option key={p._id} value={p._id}>{translateApiText(p.name, lang)} - {p.price} {currency}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
                <div>
                  <label>{pick(`المبلغ الإجمالي (${currency}) *`, `Total Amount (${currency}) *`)}</label>
                  <input required type="number" value={subForm.pricePaid} onChange={e => setSubForm({ ...subForm, pricePaid: e.target.value })} />
                </div>
                <div>
                  <label>{pick('المبلغ المدفوع الآن *', 'Paid Now *')}</label>
                  <input required type="number" value={subForm.paidAmount} onChange={e => setSubForm({ ...subForm, paidAmount: e.target.value })} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
                <div>
                  <label>{pick('طريقة الدفع', 'Payment Method')}</label>
                  <select value={subForm.paymentMethod} onChange={e => setSubForm({ ...subForm, paymentMethod: e.target.value })}>
                    <option value="CASH">{pick('نقدي (Cash)', 'Cash')}</option>
                    <option value="CARD">{pick('بطاقة / فيزا', 'Card / Visa')}</option>
                    <option value="BANK_TRANSFER">{pick('تحويل بنكي / محفظة', 'Bank Transfer / Wallet')}</option>
                    <option value="ONLINE">{pick('دفع إلكتروني', 'Online Payment')}</option>
                  </select>
                </div>
                <div>
                  <label>{pick('تاريخ البداية', 'Start Date')}</label>
                  <input type="date" value={subForm.startDate} onChange={e => setSubForm({ ...subForm, startDate: e.target.value })} />
                </div>
              </div>

              <div style={{ marginBottom: 16 }}>
                <label>{pick('ملاحظات', 'Notes')}</label>
                <input placeholder={pick('اختياري', 'Optional')} value={subForm.notes} onChange={e => setSubForm({ ...subForm, notes: e.target.value })} />
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 22 }}>
                <button type="submit" disabled={isSubmitting} style={{ flex: 1, background: 'var(--btn-primary-bg)', color: 'var(--btn-primary-text)', borderRadius: 8, padding: '12px', fontWeight: 700, fontSize: 13 }}>
                  {isSubmitting ? pick('جاري التأكيد...', 'Confirming...') : pick('إتمام وتفعيل الاشتراك', 'Activate Subscription')}
                </button>
                <button type="button" onClick={() => setShowSubModal(false)} style={{ background: 'var(--secondary)', color: 'var(--text-muted)', border: '1px solid var(--border-color)', borderRadius: 8, padding: '12px 20px', fontSize: 13 }}>
                  {pick('إلغاء', 'Cancel')}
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
          onConfirm={confirmModal.onConfirm}
          onCancel={() => setConfirmModal(null)}
        />
      )}

      <ConfirmModal
        open={!!errorMessage && !showSubModal}
        type="warning"
        title="خطأ"
        message={errorMessage || ''}
        confirmText="حسناً"
        cancelText={null}
        onConfirm={() => setErrorMessage('')}
      />
    </div>
  );
}
