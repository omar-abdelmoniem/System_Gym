'use client';
import React, { useState, useMemo } from 'react';
import api from '../../lib/axios';
import { useFastQuery } from '../../lib/swr';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import TopHeader from '../../components/TopHeader';
import ConfirmModal from '../../components/ConfirmModal';
import { AnimatedNumber, AnimatedStatEqualizer } from '../../components/AnimatedCharts';
import {
  Plus,
  Search,
  Download,
  KeyRound,
  ShieldCheck,
} from 'lucide-react';

const isOnlineNow = (lastActiveAt?: string | null, isCurrentUser?: boolean) => {
  if (isCurrentUser) return true;
  if (!lastActiveAt) return false;
  const diffMs = Date.now() - new Date(lastActiveAt).getTime();
  return diffMs <= 15 * 60 * 1000;
};

const formatLastActivity = (c: any, currentUserId?: string) => {
  const isMe = currentUserId && String(c._id) === String(currentUserId);
  if (isMe) return 'متصل الآن';
  if (!c.lastActiveAt) {
    return c.updatedAt ? new Date(c.updatedAt).toLocaleDateString('ar-EG') : 'لم يسجل دخول بعد';
  }
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(c.lastActiveAt).getTime()) / 1000));
  if (diffSec < 60) return 'متصل الآن';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `منذ ${mins} ${mins <= 2 ? 'دقيقة' : mins <= 10 ? 'دقائق' : 'دقيقة'}`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `منذ ${hrs} ${hrs <= 2 ? 'ساعة' : hrs <= 10 ? 'ساعات' : 'ساعة'}`;
  return new Date(c.lastActiveAt).toLocaleDateString('ar-EG');
};

const CashierUsersPage = () => {
  const { cashier: currentCashier } = useAuth();
  const { lang, dir, isAr, pick } = useLanguage();
  const dateLocale = lang === 'ar' ? 'ar-EG' : 'en-US';
  const { data: cashiersData, mutate: mutateCashiers } = useFastQuery('/auth/cashiers', { refreshInterval: 30000 });
  const cashiers: any[] = Array.isArray(cashiersData) ? cashiersData : [];

  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'cashier' | 'trainer'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm] = useState({
    name: '',
    username: '',
    password: '',
    role: 'cashier',
    shiftType: 'BOYS',
  });

  const [manageCashier, setManageCashier] = useState<any>(null);
  const [newPasswordInput, setNewPasswordInput] = useState('');

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'create' | 'toggleActive' | 'resetPassword'>('create');

  const showSuccess = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(''), 3500);
  };

  const showError = (msg: string) => {
    setErrorMessage(msg);
    setTimeout(() => setErrorMessage(''), 3500);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.username || !form.password) {
      showError('جميع الحقول مطلوبة');
      return;
    }
    setConfirmAction('create');
    setConfirmOpen(true);
  };

  const executeConfirmedAction = async () => {
    setConfirmOpen(false);
    try {
      if (confirmAction === 'create') {
        await api.post('/auth/register', form);
        showSuccess(`✅ تم إنشاء حساب (${form.name}) بنجاح`);
        setForm({ name: '', username: '', password: '', role: 'cashier', shiftType: 'BOYS' });
        setShowAddModal(false);
        mutateCashiers();
      } else if (confirmAction === 'toggleActive' && manageCashier) {
        const nextActiveState = !(manageCashier.active !== false);
        await api.put(`/auth/cashiers/${manageCashier._id}`, { active: nextActiveState });
        showSuccess(`✅ تم ${nextActiveState ? 'تفعيل' : 'تعطيل'} حساب (${manageCashier.name}) بنجاح`);
        setManageCashier(null);
        mutateCashiers();
      } else if (confirmAction === 'resetPassword' && manageCashier) {
        if (!newPasswordInput.trim()) {
          showError('يرجى إدخال كلمة المرور الجديدة');
          return;
        }
        await api.put(`/auth/cashiers/${manageCashier._id}`, { password: newPasswordInput });
        showSuccess(`✅ تم تغيير كلمة المرور للحساب (${manageCashier.name}) بنجاح`);
        setNewPasswordInput('');
        setManageCashier(null);
        mutateCashiers();
      }
    } catch (err: any) {
      showError(err.response?.data?.message || 'حدث خطأ أثناء تنفيذ العملية');
    }
  };

  const currentUserId = currentCashier?.id || currentCashier?._id;
  const exportExcel = () => {
    if (cashiers.length === 0) return;
    const rows = cashiers.map(c => ({
      الموظف: c.name,
      اسم_المستخدم: c.username,
      الدور: c.role === 'admin' ? 'أدمن' : c.role === 'trainer' ? 'مدرب' : 'كاشير',
      الوردية: c.shiftType || 'جميع الورديات',
      آخر_نشاط: formatLastActivity(c, currentUserId),
      الحالة: c.active !== false ? 'نشط' : 'معطل',
    }));
    const csv = [Object.keys(rows[0]).join(','), ...rows.map(r => Object.values(r).join(','))].join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cashier-accounts.csv';
    a.click();
  };

  const totalCount = cashiers.length;
  const activeNow = cashiers.filter(c =>
    c.active !== false && isOnlineNow(c.lastActiveAt, Boolean(currentUserId && String(c._id) === String(currentUserId)))
  ).length;
  const shiftTypesSet = new Set(cashiers.map(c => c.shiftType).filter(Boolean));
  const uniqueShifts = shiftTypesSet.size || (cashiers.length > 0 ? 1 : 0);
  const currentHour = new Date().getHours();
  const activeShiftLabel = currentCashier?.shiftType
    ? `وردية ${currentCashier.shiftType === 'GIRLS' ? 'البنات · GIRLS' : 'الأولاد · BOYS'}`
    : currentHour >= 16 ? 'الفترة المسائية' : 'الفترة الصباحية';

  const filtered = useMemo(() => {
    return cashiers.filter(c => {
      const matchRole = roleFilter === 'all' || c.role === roleFilter;
      const matchSearch =
        !search ||
        c.name?.toLowerCase().includes(search.toLowerCase()) ||
        c.username?.toLowerCase().includes(search.toLowerCase());
      return matchRole && matchSearch;
    });
  }, [cashiers, roleFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
  const paged = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  const startIdx = filtered.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const endIdx = Math.min(currentPage * itemsPerPage, filtered.length);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-dark)', color: 'var(--text-main)', direction: dir }}>
      <TopHeader title={pick('حسابات الكاشير', 'Staff Accounts')} />
      <main style={{ padding: '24px 36px 40px' }}>
      {/* Action Toolbar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, gap: 16, flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-heading)', margin: 0 }}>
            {pick('إدارة حسابات الموظفين والصلاحيات', 'Staff Accounts & Role Permissions')}
          </h2>
          <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4 }}>
            {pick('أدر حسابات الموظفين ووردياتهم وصلاحيات الوصول بشكل مباشر.', 'Manage staff accounts, assigned shifts, and access controls.')}
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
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
          {pick('إضافة حساب', 'Add Account')}
        </button>
      </div>

      {/* 3 KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16, marginBottom: 20 }}>
        <div className="card-animate-in" style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: 14,
          padding: '18px 22px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 14 }}>{pick('إجمالي الحسابات', 'Total Accounts')}</div>
            <div style={{ fontSize: 11, color: '#a3e635', fontWeight: 600 }}>{pick('حسابات إدارية وتشغيلية', 'Admin & front desk accounts')}</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <AnimatedStatEqualizer color="#a3e635" bars={4} height={22} />
            <div style={{ fontSize: 28, fontWeight: 900, color: 'var(--text-heading)' }}><AnimatedNumber value={totalCount} /></div>
          </div>
        </div>

        <div className="card-animate-in" style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: 14,
          padding: '18px 22px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          animationDelay: '70ms',
        }}>
          <div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 14 }}>{pick('متصلون الآن', 'Online Now')}</div>
            <div style={{ fontSize: 11, color: '#4ade80', fontWeight: 600 }}>{activeShiftLabel}</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <AnimatedStatEqualizer color="#4ade80" bars={4} height={22} active={activeNow > 0} />
            <div style={{ fontSize: 28, fontWeight: 900, color: 'var(--text-heading)' }}><AnimatedNumber value={activeNow} /></div>
          </div>
        </div>

        <div className="card-animate-in" style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: 14,
          padding: '18px 22px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          animationDelay: '140ms',
        }}>
          <div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 14 }}>{pick('ورديات النظام', 'Active Shifts')}</div>
            <div style={{ fontSize: 11, color: '#f59e0b', fontWeight: 600 }}>
              {Array.from(shiftTypesSet).join(' · ') || pick('الإدارة العامة', 'Administration')}
            </div>
          </div>
          <div style={{ fontSize: 28, fontWeight: 900, color: 'var(--text-heading)' }}><AnimatedNumber value={uniqueShifts} /></div>
        </div>
      </div>

      {/* Messages */}
      {successMessage && (
        <div style={{ padding: '12px 20px', borderRadius: 12, marginBottom: 16, background: 'rgba(34,197,94,0.12)', color: '#4ade80', border: '1px solid rgba(34,197,94,0.3)', fontWeight: 700, textAlign: 'center' }}>
          {successMessage}
        </div>
      )}
      {errorMessage && (
        <div style={{ padding: '12px 20px', borderRadius: 12, marginBottom: 16, background: 'rgba(239,68,68,0.12)', color: '#f87171', border: '1px solid rgba(239,68,68,0.3)', fontWeight: 700, textAlign: 'center' }}>
          {errorMessage}
        </div>
      )}

      {/* Filter & Search Bar */}
      <div style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-color)',
        borderRadius: 14,
        padding: '12px 18px',
        marginBottom: 18,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 12,
      }}>
        <div style={{ display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
          {[
            { key: 'all', label: `${pick('كل الحسابات', 'All Accounts')}  ${cashiers.length}` },
            { key: 'admin', label: `${pick('الأدمن', 'Admins')}  ${cashiers.filter(c => c.role === 'admin').length}` },
            { key: 'cashier', label: `${pick('الكاشير', 'Cashiers')}  ${cashiers.filter(c => c.role === 'cashier').length}` },
            { key: 'trainer', label: `${pick('المدربون', 'Trainers')}  ${cashiers.filter(c => c.role === 'trainer').length}` },
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => { setRoleFilter(tab.key as any); setCurrentPage(1); }}
              style={{
                background: 'transparent',
                color: roleFilter === tab.key ? '#fff' : 'var(--text-muted)',
                fontWeight: roleFilter === tab.key ? 700 : 500,
                fontSize: 12,
                padding: '4px 2px',
                borderBottom: roleFilter === tab.key ? '2px solid var(--accent-purple)' : '2px solid transparent',
                borderRadius: 0,
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div style={{ position: 'relative' }}>
          <Search size={14} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            placeholder={pick('بحث بالاسم أو اسم المستخدم', 'Search name or username')}
            value={search}
            onChange={e => { setSearch(e.target.value); setCurrentPage(1); }}
            style={{
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-color)',
              borderRadius: 8,
              padding: '8px 14px 8px 34px',
              color: 'var(--text-heading)',
              fontSize: 12,
              width: 220,
            }}
          />
        </div>
      </div>

      {/* Recent Records Table Card */}
      <div style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-color)',
        borderRadius: 16,
        overflow: 'hidden',
        marginBottom: 16,
      }}>
        <div style={{
          padding: '18px 22px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <span style={{ fontSize: 15, fontWeight: 800, color: '#fff' }}>{pick('حسابات الفريق', 'Staff Accounts')}</span>
          <button
            onClick={exportExcel}
            style={{
              background: 'transparent',
              color: 'var(--text-muted)',
              fontSize: 12,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Download size={14} />
            {pick('تصدير Excel', 'Export CSV')}
          </button>
        </div>

        <div style={{ overflowX: 'auto', padding: '0 14px' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: isAr ? 'right' : 'left' }}>
            <thead>
              <tr style={{ background: 'var(--bg-subtle)', borderRadius: 8 }}>
                <th style={{ padding: '12px 14px', fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>{pick('الموظف', 'Staff')}</th>
                <th style={{ padding: '12px 14px', fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>{pick('الدور', 'Role')}</th>
                <th style={{ padding: '12px 14px', fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>{pick('الوردية', 'Shift')}</th>
                <th style={{ padding: '12px 14px', fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>{pick('آخر نشاط', 'Last Active')}</th>
                <th style={{ padding: '12px 14px', fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, textAlign: 'center' }}>{pick('الحالة', 'Status')}</th>
                <th style={{ padding: '12px 14px', fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, textAlign: isAr ? 'left' : 'right' }}>{pick('الإجراءات', 'Actions')}</th>
              </tr>
            </thead>
            <tbody>
              {paged.map((c) => {
                const isActive = c.active !== false;
                const activityText = formatLastActivity(c, currentUserId);
                return (
                  <tr key={c._id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                    <td style={{ padding: '14px 14px', fontSize: 13, fontWeight: 700, color: '#fff' }}>
                      <div>{c.name}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 400 }}>@{c.username}</div>
                    </td>
                    <td style={{ padding: '14px 14px', fontSize: 12, color: 'var(--text-muted)' }}>
                      {c.role === 'admin' ? pick('أدمن', 'Admin') : c.role === 'trainer' ? pick('مدرب', 'Trainer') : pick('كاشير', 'Cashier')}
                    </td>
                    <td style={{ padding: '14px 14px', fontSize: 12, color: 'var(--text-muted)' }}>
                      {c.shiftType === 'GIRLS' ? pick('مسائية · GIRLS', 'Evening · GIRLS') : c.shiftType === 'BOYS' ? pick('صباحية · BOYS', 'Morning · BOYS') : pick('جميع الورديات', 'All Shifts')}
                    </td>
                    <td style={{ fontSize: 12, color: activityText === 'متصل الآن' ? '#a3e635' : 'var(--text-muted)', padding: '14px 14px', fontWeight: activityText === 'متصل الآن' ? 700 : 400 }}>
                      {activityText === 'متصل الآن' ? pick('متصل الآن', 'Online now') : activityText}
                    </td>
                    <td style={{ padding: '14px 14px', textAlign: 'center' }}>
                      <span style={{
                        display: 'inline-block',
                        minWidth: 74,
                        padding: '4px 14px',
                        borderRadius: 6,
                        fontSize: 11,
                        fontWeight: 700,
                        background: isActive ? 'rgba(163, 230, 53, 0.14)' : 'rgba(239, 68, 68, 0.16)',
                        color: isActive ? '#a3e635' : '#ef4444',
                      }}>
                        {isActive ? pick('نشط', 'Active') : pick('معطل', 'Disabled')}
                      </span>
                    </td>
                    <td style={{ padding: '14px 14px', textAlign: isAr ? 'left' : 'right' }}>
                      <button
                        onClick={() => { setManageCashier(c); setNewPasswordInput(''); }}
                        style={{
                          background: 'transparent',
                          color: '#a3e635',
                          fontSize: 12,
                          fontWeight: 600,
                          padding: '4px 8px',
                        }}
                      >
                        {pick('إدارة الصلاحيات', 'Manage Access')}
                      </button>
                    </td>
                  </tr>
                );
              })}
              {paged.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)', fontSize: 13 }}>
                    {pick('لا توجد حسابات مطابقة', 'No matching accounts')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Pagination */}
        <div style={{
          padding: '16px 22px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderTop: '1px solid var(--border-color)',
          marginTop: 8,
        }}>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {pick(`عرض ${startIdx}-${endIdx} من ${filtered.length} سجل`, `Showing ${startIdx}-${endIdx} of ${filtered.length}`)}
          </span>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
              <button
                key={page}
                onClick={() => setCurrentPage(page)}
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 6,
                  background: currentPage === page ? 'var(--btn-primary-bg)' : 'transparent',
                  color: currentPage === page ? 'var(--btn-primary-text)' : 'var(--text-muted)',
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

      {/* Bottom Security Note */}
      <div style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-color)',
        borderRadius: 12,
        padding: '14px 20px',
        textAlign: 'center',
        fontSize: 12,
        color: 'var(--text-muted)',
      }}>
        الصلاحيات آمنة: يمكن للكاشير إدارة المبيعات، ولا يمكنه تعديل التقارير المالية أو حذف الأعضاء.
      </div>

      {/* Add Account Modal */}
      {showAddModal && (
        <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <div className="modal-header">
              <h3>إضافة حساب موظف جديد</h3>
              <button className="modal-close" onClick={() => setShowAddModal(false)}>✕</button>
            </div>
            <form onSubmit={handleCreateSubmit} style={{ padding: '0 20px 20px' }}>
              <div className="form-row">
                <div>
                  <label>الاسم الكامل</label>
                  <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="مثال: محمد علي" required />
                </div>
                <div>
                  <label>اسم المستخدم</label>
                  <input value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} placeholder="مثال: cashier01" required />
                </div>
                <div>
                  <label>كلمة المرور</label>
                  <input type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder="كلمة مرور قوية" required />
                </div>
                <div>
                  <label>الدور</label>
                  <select value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
                    <option value="cashier">كاشير</option>
                    <option value="admin">أدمن</option>
                    <option value="trainer">مدرب</option>
                  </select>
                </div>
                {form.role === 'cashier' && (
                  <div>
                    <label>الوردية</label>
                    <select value={form.shiftType} onChange={e => setForm({ ...form, shiftType: e.target.value })}>
                      <option value="BOYS">صباحية · BOYS</option>
                      <option value="GIRLS">مسائية · GIRLS</option>
                    </select>
                  </div>
                )}
              </div>
              <button type="submit" className="btn-primary" style={{ width: '100%', marginTop: 14, padding: 12, borderRadius: 10, fontWeight: 700 }}>
                إنشاء الحساب
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Manage Permissions Modal */}
      {manageCashier && (
        <div className="modal-overlay" onClick={() => setManageCashier(null)}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div className="modal-header">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShieldCheck size={19} style={{ color: 'var(--btn-primary-bg)' }} />
                إدارة حساب: {manageCashier.name}
              </h3>
              <button className="modal-close" onClick={() => setManageCashier(null)}>✕</button>
            </div>
            <div style={{ padding: '0 20px 20px', display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>تغيير كلمة المرور</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="password"
                    value={newPasswordInput}
                    onChange={e => setNewPasswordInput(e.target.value)}
                    placeholder="كلمة المرور الجديدة"
                    style={{ flex: 1, padding: '9px 12px', borderRadius: 8, background: 'var(--bg-input)', border: '1px solid var(--border-color)', color: 'var(--text-heading)', fontSize: 13 }}
                  />
                  <button
                    onClick={() => { setConfirmAction('resetPassword'); setConfirmOpen(true); }}
                    style={{ padding: '9px 14px', borderRadius: 8, background: 'var(--btn-primary-bg)', border: '1px solid var(--btn-primary-border)', color: 'var(--btn-primary-text)', fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4 }}
                  >
                    <KeyRound size={14} />
                    حفظ
                  </button>
                </div>
              </div>

              <div style={{ height: 1, background: 'var(--border-color)' }} />

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-heading)' }}>حالة الحساب</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {manageCashier.active !== false ? 'الحساب نشط حالياً ويمكنه تسجيل الدخول' : 'الحساب معطل حالياً'}
                  </div>
                </div>
                <button
                  onClick={() => { setConfirmAction('toggleActive'); setConfirmOpen(true); }}
                  style={{
                    padding: '8px 16px',
                    borderRadius: 8,
                    fontSize: 12,
                    fontWeight: 700,
                    background: manageCashier.active !== false ? 'rgba(239,68,68,0.15)' : 'rgba(34,197,94,0.15)',
                    color: manageCashier.active !== false ? '#ef4444' : '#22c55e',
                    border: `1px solid ${manageCashier.active !== false ? 'rgba(239,68,68,0.35)' : 'rgba(34,197,94,0.35)'}`,
                  }}
                >
                  {manageCashier.active !== false ? 'تعطيل الحساب' : 'تفعيل الحساب'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Modal */}
      <ConfirmModal
        open={confirmOpen}
        type={confirmAction === 'toggleActive' && manageCashier?.active !== false ? 'danger' : 'info'}
        title={
          confirmAction === 'create'
            ? 'تأكيد إنشاء الحساب'
            : confirmAction === 'toggleActive'
            ? 'تأكيد تغيير الحالة'
            : 'تأكيد تغيير كلمة المرور'
        }
        message={
          confirmAction === 'create'
            ? `هل أنت متأكد من إنشاء حساب جديد باسم "${form.name}"؟`
            : confirmAction === 'toggleActive'
            ? `هل أنت متأكد من ${manageCashier?.active !== false ? 'تعطيل' : 'تفعيل'} حساب "${manageCashier?.name}"؟`
            : `هل أنت متأكد من تغيير كلمة مرور "${manageCashier?.name}"؟`
        }
        confirmText="نعم، تأكيد"
        cancelText="إلغاء"
        onConfirm={executeConfirmedAction}
        onCancel={() => setConfirmOpen(false)}
      />
      </main>
    </div>
  );
};

export default CashierUsersPage;
