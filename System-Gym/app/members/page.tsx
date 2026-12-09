'use client';
import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import api from '../../lib/axios';
import { useFastQuery, invalidateData } from '../../lib/swr';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { translateApiText } from '../../lib/i18n';
import TopHeader from '../../components/TopHeader';
import MemberQRModal from '../../components/MemberQRModal';
import DeleteConfirmModal from '../../components/DeleteConfirmModal';
import { AnimatedNumber, AnimatedStatEqualizer } from '../../components/AnimatedCharts';
import {
  Search,
  X,
  QrCode,
  Pencil,
  Trash2,
} from 'lucide-react';

const emptyForm = {
  name: '',
  phone: '',
  email: '',
  gender: 'male',
  address: '',
  notes: '',
  shiftType: 'BOYS',
};

export default function MembersPage() {
  const { cashier } = useAuth();
  const { lang, dir, isAr, pick } = useLanguage();
  const dateLocale = lang === 'ar' ? 'ar-EG' : 'en-US';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'frozen' | 'expired'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [qrMember, setQrMember] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: membersData, mutate: mutateMembers } = useFastQuery('/members');
  const { data: subsData } = useFastQuery('/subscriptions');
  const { data: statsData } = useFastQuery('/reports/dashboard');

  const rawMembers: any[] = Array.isArray(membersData) ? membersData : [];
  const rawSubs: any[] = Array.isArray(subsData) ? subsData : [];

  // Map latest subscription per member
  const subByMemberId = useMemo(() => {
    const map = new Map<string, any>();
    rawSubs.forEach((s: any) => {
      const mId = String(s.member?._id || s.member || '');
      if (!mId) return;
      const existing = map.get(mId);
      if (!existing || new Date(s.endDate) > new Date(existing.endDate)) {
        map.set(mId, s);
      }
    });
    return map;
  }, [rawSubs]);

  const now = new Date();
  const displayMembers = useMemo(() => {
    return rawMembers.map((m: any) => {
      const sub = subByMemberId.get(String(m._id));
      let status: 'active' | 'frozen' | 'expired' = 'expired';
      if (sub) {
        if (sub.status === 'frozen') status = 'frozen';
        else if (sub.status === 'active' && new Date(sub.endDate) >= now) status = 'active';
        else status = 'expired';
      }
      return {
        _id: m._id,
        name: m.name,
        phone: m.phone,
        planName: translateApiText(sub?.plan?.name || 'بدون باقة', lang),
        endDate: sub?.endDate ? new Date(sub.endDate).toLocaleDateString(dateLocale) : '—',
        status,
        raw: m,
      };
    });
  }, [rawMembers, subByMemberId, lang, dateLocale]);

  const totalCount = displayMembers.length;
  const activeCount = displayMembers.filter(m => m.status === 'active').length;
  const frozenCount = displayMembers.filter(m => m.status === 'frozen').length;
  const expiredCount = displayMembers.filter(m => m.status === 'expired').length;
  const newThisMonthCount = useMemo(() => {
    return rawMembers.filter((m: any) => {
      const d = new Date(m.createdAt);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    }).length;
  }, [rawMembers]);

  const membersGrowthPct = statsData?.membersGrowthPct ?? 0;
  const activePct = totalCount > 0 ? Math.round((activeCount / totalCount) * 100) : 0;

  const filteredList = useMemo(() => {
    return displayMembers.filter((item) => {
      const q = search.trim().toLowerCase();
      const matchSearch = !q || item.name?.toLowerCase().includes(q) || item.phone?.includes(q);
      const matchStatus = statusFilter === 'all' || item.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [displayMembers, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredList.length / itemsPerPage));
  const paginatedList = filteredList.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  const startIdx = filteredList.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const endIdx = Math.min(currentPage * itemsPerPage, filteredList.length);

  const handleOpenAddModal = () => {
    setEditingId(null);
    setForm({
      ...emptyForm,
      shiftType: cashier?.role === 'admin' ? 'BOYS' : (cashier?.shiftType || 'BOYS'),
    });
    setErrorMessage('');
    setShowMemberModal(true);
  };

  const handleEdit = (m: any) => {
    setEditingId(m._id);
    setForm({
      name: m.name,
      phone: m.phone,
      email: m.raw?.email || '',
      gender: m.raw?.gender || 'male',
      address: m.raw?.address || '',
      notes: m.raw?.notes || '',
      shiftType: m.raw?.shiftType || 'BOYS',
    });
    setErrorMessage('');
    setShowMemberModal(true);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    if (!form.name || form.name.trim().length < 2) {
      setErrorMessage('الاسم مطلوب ويجب أن يكون حرفين على الأقل');
      return;
    }
    const phoneRegex = /^01[0125]\d{8}$/;
    if (!form.phone || !phoneRegex.test(form.phone.trim())) {
      setErrorMessage('رقم الموبايل غير صحيح (11 رقم يبدأ بـ 01)');
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingId) {
        await api.put(`/members/${editingId}`, form);
      } else {
        await api.post('/members', form);
      }
      setShowMemberModal(false);
      invalidateData(/^\/(members|reports)/);
      mutateMembers();
    } catch (err: any) {
      setErrorMessage(err.response?.data?.message || 'حدث خطأ أثناء حفظ البيانات');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/members/${deleteTarget.id}`);
      invalidateData(/^\/(members|reports)/);
      mutateMembers();
    } catch (err: any) {
      setErrorMessage(err.response?.data?.message || 'فشل حذف العضو');
    } finally {
      setDeleteTarget(null);
    }
  };

  const handleExportCSV = () => {
    if (filteredList.length === 0) return;
    const headers = ['الاسم', 'رقم الهاتف', 'الباقة', 'تاريخ الانتهاء', 'الحالة'];
    const rows = filteredList.map(m => [
      `"${m.name}"`,
      `"${m.phone}"`,
      `"${m.planName}"`,
      `"${m.endDate}"`,
      `"${m.status === 'active' ? 'نشط' : m.status === 'frozen' ? 'مجمد' : 'منتهي'}"`,
    ]);
    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `members_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-dark)', color: 'var(--text-main)', direction: dir }}>
      <TopHeader title={pick('الأعضاء', 'Members')} />

      <main style={{ padding: '28px 36px 40px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28, flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-heading)' }}>{pick('سجل الأعضاء', 'Members Directory')}</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
              {pick('تصفّح وأدر جميع أعضاء الجيم وملفاتهم واشتراكاتهم من مكان واحد.', 'Browse and manage club members, profiles, and active plans.')}
            </div>
          </div>

          <button
            onClick={handleOpenAddModal}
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
            {pick('+ إضافة عضو', '+ Add Member')}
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
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 12 }}>{pick('إجمالي الأعضاء', 'Total Members')}</div>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-heading)', lineHeight: 1 }}><AnimatedNumber value={totalCount} /></div>
              <AnimatedStatEqualizer color="#a3e635" bars={5} height={24} />
            </div>
            <div style={{ fontSize: 11, color: '#a3e635', fontWeight: 700, marginTop: 12 }}>
              {membersGrowthPct >= 0 ? '↑' : '↓'} {Math.abs(membersGrowthPct)}% {pick('عن الشهر الماضي', 'vs last month')}
            </div>
          </div>

          <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: '22px 24px', textAlign: isAr ? 'right' : 'left', animationDelay: '70ms' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 12 }}>{pick('الأعضاء النشطون', 'Active Members')}</div>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-heading)', lineHeight: 1 }}><AnimatedNumber value={activeCount} /></div>
              <AnimatedStatEqualizer color="#84cc16" bars={5} height={24} />
            </div>
            <div style={{ fontSize: 11, color: '#a3e635', fontWeight: 700, marginTop: 12 }}>
              {activePct}% {pick('من الإجمالي', 'of total')}
            </div>
          </div>

          <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: '22px 24px', textAlign: isAr ? 'right' : 'left', animationDelay: '140ms' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 12 }}>{pick('أعضاء جدد هذا الشهر', 'New This Month')}</div>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-heading)', lineHeight: 1 }}><AnimatedNumber value={newThisMonthCount} /></div>
              <AnimatedStatEqualizer color="#4ade80" bars={5} height={24} />
            </div>
            <div style={{ fontSize: 11, color: '#4ade80', fontWeight: 700, marginTop: 12 }}>{pick('مسجلون خلال الشهر الحالي', 'joined this month')}</div>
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
              { key: 'all', label: `${pick('كل الأعضاء', 'All')} (${totalCount})` },
              { key: 'active', label: `${pick('نشط', 'Active')} (${activeCount})` },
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
              placeholder={pick('بحث بالاسم أو رقم الهاتف', 'Search by name or phone')}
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

        {/* Members Table Card */}
        <div style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: 16,
          padding: '24px 26px',
          marginBottom: 20,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#ffffff' }}>{pick('السجلات الأخيرة', 'Members List')}</div>
            <button onClick={handleExportCSV} style={{ background: 'transparent', color: 'var(--text-muted)', fontSize: 12, fontWeight: 600 }}>
              {pick('تصدير Excel ↓', 'Export CSV ↓')}
            </button>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: isAr ? 'right' : 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>{pick('العضو', 'Member')}</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>{pick('رقم الهاتف', 'Phone')}</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>{pick('الباقة', 'Plan')}</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>{pick('تاريخ الانتهاء', 'Expires')}</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600, textAlign: 'center' }}>{pick('الحالة', 'Status')}</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600, textAlign: isAr ? 'left' : 'right' }}>{pick('الإجراءات', 'Actions')}</th>
                </tr>
              </thead>
              <tbody>
                {paginatedList.map((member, idx) => {
                  const isFrozen = member.status === 'frozen';
                  const isExpired = member.status === 'expired';
                  return (
                    <tr
                      key={member._id}
                      style={{ borderBottom: idx < paginatedList.length - 1 ? '1px solid rgba(255, 255, 255, 0.03)' : 'none' }}
                    >
                      <td style={{ padding: '16px 14px', fontSize: 13, fontWeight: 700, color: 'var(--text-heading)' }}>{member.name}</td>
                      <td style={{ padding: '16px 14px', fontSize: 12, color: 'var(--text-muted)', fontFamily: 'Inter, sans-serif' }}>{member.phone}</td>
                      <td style={{ padding: '16px 14px', fontSize: 12, color: 'var(--text-muted)' }}>{member.planName}</td>
                      <td style={{ padding: '16px 14px', fontSize: 12, color: 'var(--text-muted)' }}>{member.endDate}</td>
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
                          <Link
                            href={`/members/${member._id}/profile`}
                            style={{ color: '#a3e635', textDecoration: 'none', fontSize: 12, fontWeight: 600 }}
                          >
                            {pick('عرض الملف ←', 'Profile →')}
                          </Link>
                          <button onClick={() => setQrMember(member.raw)} title={pick('عرض كود QR', 'View QR')} style={{ background: 'transparent', color: 'var(--text-muted)', padding: 4 }}>
                            <QrCode size={16} />
                          </button>
                          <button onClick={() => handleEdit(member)} title={pick('تعديل العضو', 'Edit')} style={{ background: 'transparent', color: 'var(--text-muted)', padding: 4 }}>
                            <Pencil size={15} />
                          </button>
                          <button onClick={() => setDeleteTarget({ id: member._id, name: member.name })} title={pick('حذف العضو', 'Delete')} style={{ background: 'transparent', color: '#ef4444', padding: 4 }}>
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {paginatedList.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: 36, color: 'var(--text-muted)', fontSize: 13 }}>
                      {pick('لا يوجد أعضاء مطابقون للبحث', 'No matching members')}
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

      {/* Add / Edit Member Modal */}
      {showMemberModal && (
        <div className="modal-overlay" onClick={() => setShowMemberModal(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: 520, padding: '24px 28px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#fff' }}>
                {editingId ? pick('تعديل بيانات العضو', 'Edit Member') : pick('إضافة عضو جديد', 'Add New Member')}
              </h3>
              <button onClick={() => setShowMemberModal(false)} style={{ background: 'transparent', color: 'var(--text-muted)' }}>
                <X size={20} />
              </button>
            </div>

            {errorMessage && (
              <div style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444', padding: '10px 14px', borderRadius: 8, fontSize: 12, marginBottom: 16 }}>
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleFormSubmit}>
              <div style={{ marginBottom: 14 }}>
                <label>{pick('الاسم بالكامل *', 'Full Name *')}</label>
                <input required placeholder={pick('مثال: أحمد محمد علي', 'e.g. John Doe')} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
              </div>

              <div style={{ marginBottom: 14 }}>
                <label>{pick('رقم الهاتف (11 رقم يبدأ بـ 01) *', 'Phone Number *')}</label>
                <input required placeholder="01012345678" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
                <div>
                  <label>{pick('النوع', 'Gender')}</label>
                  <select value={form.gender} onChange={e => setForm({ ...form, gender: e.target.value })}>
                    <option value="male">{pick('ذكر', 'Male')}</option>
                    <option value="female">{pick('أنثى', 'Female')}</option>
                  </select>
                </div>
                <div>
                  <label>{pick('البريد الإلكتروني', 'Email')}</label>
                  <input type="email" placeholder={pick('اختياري', 'Optional')} value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
                </div>
              </div>

              <div style={{ marginBottom: 14 }}>
                <label>{pick('العنوان', 'Address')}</label>
                <input placeholder={pick('اختياري', 'Optional')} value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} />
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 22 }}>
                <button type="submit" disabled={isSubmitting} style={{ flex: 1, background: 'var(--btn-primary-bg)', color: 'var(--btn-primary-text)', borderRadius: 8, padding: '12px', fontWeight: 700, fontSize: 13 }}>
                  {isSubmitting ? pick('جاري الحفظ...', 'Saving...') : editingId ? pick('تحديث البيانات', 'Update Member') : pick('حفظ العضو', 'Save Member')}
                </button>
                <button type="button" onClick={() => setShowMemberModal(false)} style={{ background: 'var(--secondary)', color: 'var(--text-muted)', border: '1px solid var(--border-color)', borderRadius: 8, padding: '12px 20px', fontSize: 13 }}>
                  {pick('إلغاء', 'Cancel')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {qrMember && <MemberQRModal member={qrMember} onClose={() => setQrMember(null)} />}

      {deleteTarget && (
        <DeleteConfirmModal
          memberName={deleteTarget.name}
          onConfirm={handleDeleteConfirm}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
