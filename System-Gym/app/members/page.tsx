'use client';
import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import api from '../../lib/axios';
import { useFastQuery, invalidateData } from '../../lib/swr';
import { useAuth } from '../../context/AuthContext';
import MemberQRModal from '../../components/MemberQRModal';
import DeleteConfirmModal from '../../components/DeleteConfirmModal';
import TopHeader from '../../components/TopHeader';
import { AnimatedNumber } from '../../components/AnimatedCharts';
import {
  MagnifyingGlassIcon,
  XMarkIcon,
  QrCodeIcon,
  PencilSquareIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';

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

  const subByMember = useMemo(() => {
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

  const displayMembers = useMemo(() => {
    const now = new Date();
    return rawMembers.map((m: any) => {
      const sub = subByMember.get(String(m._id));
      let status: 'active' | 'frozen' | 'expired' = 'expired';
      if (sub) {
        if (sub.status === 'frozen') status = 'frozen';
        else if (sub.status === 'active' && new Date(sub.endDate) >= now) status = 'active';
        else status = 'expired';
      } else if (m.active) {
        status = 'expired';
      }

      return {
        _id: m._id,
        name: m.name,
        phone: m.phone,
        planName: sub?.plan?.name || 'بدون باقة',
        endDate: sub?.endDate ? new Date(sub.endDate).toLocaleDateString('ar-EG') : '—',
        status,
        createdAt: m.createdAt,
        raw: m,
      };
    });
  }, [rawMembers, subByMember]);

  const now = new Date();
  const currMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const totalCount = displayMembers.length;
  const activeCount = displayMembers.filter((m) => m.status === 'active').length;
  const frozenCount = displayMembers.filter((m) => m.status === 'frozen').length;
  const expiredCount = displayMembers.filter((m) => m.status === 'expired').length;
  const newThisMonthCount = displayMembers.filter((m) => m.createdAt && new Date(m.createdAt) >= currMonthStart).length;
  const activePct = totalCount > 0 ? Math.round((activeCount / totalCount) * 100) : 0;
  const membersGrowthPct = statsData?.membersGrowthPct ?? 0;

  const filteredList = useMemo(() => {
    return displayMembers.filter((item) => {
      const q = search.trim().toLowerCase();
      const matchSearch = !q || item.name.toLowerCase().includes(q) || (item.phone || '').includes(q);
      let matchStatus = true;
      if (statusFilter !== 'all') matchStatus = item.status === statusFilter;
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
    if (!form.name || form.name.trim().length < 3) {
      setErrorMessage('الاسم مطلوب ويجب أن يكون 3 حروف على الأقل');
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
      invalidateData(/^\/members/);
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
      invalidateData(/^\/members/);
      mutateMembers();
    } catch (err: any) {
      alert(err.response?.data?.message || 'فشل حذف العضو');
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
    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `members_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div style={{ minHeight: '100vh', background: '#0c0d14', color: '#f3f4f6', direction: 'rtl' }}>
      <TopHeader title="الأعضاء" />

      <main style={{ padding: '28px 36px 40px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28, flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div style={{ fontSize: 24, fontWeight: 800, color: '#ffffff' }}>كل أعضائك، في مكان واحد</div>
            <div style={{ fontSize: 13, color: '#8c90a4', marginTop: 4 }}>
              أدر بيانات الأعضاء وتابع حالة اشتراكاتهم لحظياً.
            </div>
          </div>

          <button
            onClick={handleOpenAddModal}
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
            + إضافة عضو
          </button>
        </div>

        {/* 3 Dynamic KPI Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 16, marginBottom: 24 }}>
          <div className="card-animate-in" style={{ background: '#151622', border: '1px solid rgba(255, 255, 255, 0.06)', borderRadius: 16, padding: '24px 26px', textAlign: 'right' }}>
            <div style={{ fontSize: 12, color: '#8c90a4', fontWeight: 600, marginBottom: 12 }}>إجمالي الأعضاء</div>
            <div style={{ fontSize: 32, fontWeight: 800, color: '#ffffff', lineHeight: 1 }}><AnimatedNumber value={totalCount} /></div>
            <div style={{ fontSize: 11, color: membersGrowthPct >= 0 ? '#22c55e' : '#f87171', fontWeight: 700, marginTop: 12 }}>
              {membersGrowthPct >= 0 ? '↑' : '↓'} {Math.abs(membersGrowthPct)}% عن الشهر الماضي
            </div>
          </div>

          <div className="card-animate-in" style={{ background: '#151622', border: '1px solid rgba(255, 255, 255, 0.06)', borderRadius: 16, padding: '24px 26px', textAlign: 'right', animationDelay: '70ms' }}>
            <div style={{ fontSize: 12, color: '#8c90a4', fontWeight: 600, marginBottom: 12 }}>أعضاء باشتراك نشط</div>
            <div style={{ fontSize: 32, fontWeight: 800, color: '#ffffff', lineHeight: 1 }}><AnimatedNumber value={activeCount} /></div>
            <div style={{ fontSize: 11, color: '#22c55e', fontWeight: 700, marginTop: 12 }}>{activePct}% من إجمالي الأعضاء</div>
          </div>

          <div className="card-animate-in" style={{ background: '#151622', border: '1px solid rgba(255, 255, 255, 0.06)', borderRadius: 16, padding: '24px 26px', textAlign: 'right', animationDelay: '140ms' }}>
            <div style={{ fontSize: 12, color: '#8c90a4', fontWeight: 600, marginBottom: 12 }}>أعضاء جدد هذا الشهر</div>
            <div style={{ fontSize: 32, fontWeight: 800, color: '#ffffff', lineHeight: 1 }}><AnimatedNumber value={newThisMonthCount} /></div>
            <div style={{ fontSize: 11, color: '#00d4ff', fontWeight: 700, marginTop: 12 }}>
              مجمد: {frozenCount} · منتهي: {expiredCount}
            </div>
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
              { key: 'all', label: 'كل الأعضاء', count: totalCount },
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
              placeholder="بحث بالاسم أو رقم الهاتف..."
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
            <div style={{ fontSize: 16, fontWeight: 800, color: '#ffffff' }}>قائمة الأعضاء</div>
            <button onClick={handleExportCSV} style={{ background: 'transparent', color: '#8c90a4', fontSize: 12, fontWeight: 600 }}>
              تصدير Excel ↓
            </button>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'right' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>العضو</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>رقم الهاتف</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>الباقة</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>تاريخ الانتهاء</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600, textAlign: 'center' }}>الحالة</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600, textAlign: 'left' }}>الإجراءات</th>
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
                      <td style={{ padding: '16px 14px', fontSize: 13, fontWeight: 700, color: '#ffffff' }}>{member.name}</td>
                      <td style={{ padding: '16px 14px', fontSize: 12, color: '#8c90a4', fontFamily: 'Inter, sans-serif' }}>{member.phone}</td>
                      <td style={{ padding: '16px 14px', fontSize: 12, color: '#8c90a4' }}>{member.planName}</td>
                      <td style={{ padding: '16px 14px', fontSize: 12, color: '#8c90a4', fontFamily: 'Inter, sans-serif' }}>{member.endDate}</td>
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
                          <Link href={`/members/${member._id}/profile`} style={{ color: '#818cf8', textDecoration: 'none', fontSize: 12, fontWeight: 600 }}>
                            عرض الملف ←
                          </Link>
                          <button onClick={() => setQrMember(member.raw)} title="عرض كود QR" style={{ background: 'transparent', color: '#8c90a4', padding: 4 }}>
                            <QrCodeIcon style={{ width: 16, height: 16 }} />
                          </button>
                          <button onClick={() => handleEdit(member)} title="تعديل العضو" style={{ background: 'transparent', color: '#8c90a4', padding: 4 }}>
                            <PencilSquareIcon style={{ width: 16, height: 16 }} />
                          </button>
                          <button onClick={() => setDeleteTarget({ id: member._id, name: member.name })} title="حذف العضو" style={{ background: 'transparent', color: '#ef4444', padding: 4 }}>
                            <TrashIcon style={{ width: 16, height: 16 }} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {paginatedList.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: 36, color: '#8c90a4', fontSize: 13 }}>
                      لا يوجد أعضاء مطابقين للبحث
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

      {/* Add / Edit Modal */}
      {showMemberModal && (
        <div className="modal-overlay" onClick={() => setShowMemberModal(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: 520, padding: '24px 28px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#fff' }}>
                {editingId ? 'تعديل بيانات العضو' : 'إضافة عضو جديد'}
              </h3>
              <button onClick={() => setShowMemberModal(false)} style={{ background: 'transparent', color: '#8c90a4' }}>
                <XMarkIcon style={{ width: 20, height: 20 }} />
              </button>
            </div>

            {errorMessage && (
              <div style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444', padding: '10px 14px', borderRadius: 8, fontSize: 12, marginBottom: 16 }}>
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleFormSubmit}>
              <div style={{ marginBottom: 14 }}>
                <label style={{ fontSize: 12, color: '#8c90a4', marginBottom: 6, display: 'block' }}>الاسم بالكامل *</label>
                <input required placeholder="مثال: أحمد محمد علي" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
              </div>

              <div style={{ marginBottom: 14 }}>
                <label style={{ fontSize: 12, color: '#8c90a4', marginBottom: 6, display: 'block' }}>رقم الهاتف (11 رقم يبدأ بـ 01) *</label>
                <input required placeholder="01012345678" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
                <div>
                  <label style={{ fontSize: 12, color: '#8c90a4', marginBottom: 6, display: 'block' }}>النوع</label>
                  <select value={form.gender} onChange={e => setForm({ ...form, gender: e.target.value })}>
                    <option value="male">ذكر</option>
                    <option value="female">أنثى</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 12, color: '#8c90a4', marginBottom: 6, display: 'block' }}>الشفت</label>
                  <select value={form.shiftType} onChange={e => setForm({ ...form, shiftType: e.target.value })}>
                    <option value="BOYS">شباب · BOYS</option>
                    <option value="GIRLS">بنات · GIRLS</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
                <div>
                  <label style={{ fontSize: 12, color: '#8c90a4', marginBottom: 6, display: 'block' }}>البريد الإلكتروني</label>
                  <input type="email" placeholder="اختياري" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
                </div>
                <div>
                  <label style={{ fontSize: 12, color: '#8c90a4', marginBottom: 6, display: 'block' }}>العنوان</label>
                  <input placeholder="اختياري" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} />
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 22 }}>
                <button type="submit" disabled={isSubmitting} style={{ flex: 1, background: '#6366f1', color: '#fff', borderRadius: 8, padding: '12px', fontWeight: 700, fontSize: 13 }}>
                  {isSubmitting ? 'جاري الحفظ...' : editingId ? 'تحديث البيانات' : 'حفظ العضو'}
                </button>
                <button type="button" onClick={() => setShowMemberModal(false)} style={{ background: '#202330', color: '#8c90a4', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8, padding: '12px 20px', fontSize: 13 }}>
                  إلغاء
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
