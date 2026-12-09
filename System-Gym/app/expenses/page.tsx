'use client';
import React, { useState, useMemo } from 'react';
import { useFastQuery } from '../../lib/swr';
import api from '../../lib/axios';
import { useLanguage } from '../../context/LanguageContext';
import { formatCurrencyLabel, translateApiText } from '../../lib/i18n';
import TopHeader from '../../components/TopHeader';
import ConfirmModal from '../../components/ConfirmModal';
import { AnimatedNumber, AnimatedStatEqualizer } from '../../components/AnimatedCharts';
import {
  Search,
  X,
  Trash2,
} from 'lucide-react';

const CATEGORY_MAP_AR: Record<string, string> = {
  RENT: 'إيجار',
  SALARIES: 'رواتب',
  MAINTENANCE: 'صيانة',
  UTILITIES: 'مرافق',
  ELECTRICITY: 'كهرباء ومرافق',
  WATER: 'مياه',
  EQUIPMENT: 'معدات',
  MARKETING: 'تسويق',
  OTHER: 'أخرى',
};

const CATEGORY_MAP_EN: Record<string, string> = {
  RENT: 'Rent',
  SALARIES: 'Salaries',
  MAINTENANCE: 'Maintenance',
  UTILITIES: 'Utilities',
  ELECTRICITY: 'Electricity',
  WATER: 'Water',
  EQUIPMENT: 'Equipment',
  MARKETING: 'Marketing',
  OTHER: 'Other',
};

const METHOD_MAP_AR: Record<string, string> = {
  CASH: 'نقدي',
  CARD: 'بطاقة',
  BANK_TRANSFER: 'تحويل بنكي',
  ONLINE: 'إلكتروني / فوري',
  OTHER: 'أخرى',
};

const METHOD_MAP_EN: Record<string, string> = {
  CASH: 'Cash',
  CARD: 'Card',
  BANK_TRANSFER: 'Bank Transfer',
  ONLINE: 'Online',
  OTHER: 'Other',
};

export default function ExpensesPage() {
  const { lang, dir, isAr, pick } = useLanguage();
  const currency = formatCurrencyLabel(lang);
  const dateLocale = lang === 'ar' ? 'ar-EG' : 'en-US';
  const CATEGORY_MAP = isAr ? CATEGORY_MAP_AR : CATEGORY_MAP_EN;
  const METHOD_MAP = isAr ? METHOD_MAP_AR : METHOD_MAP_EN;
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'SALARIES' | 'RENT' | 'MAINTENANCE' | 'UTILITIES'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  const [showAddModal, setShowAddModal] = useState(false);
  const [receiptItem, setReceiptItem] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: '',
    amount: '',
    category: 'RENT',
    paymentMethod: 'CASH',
    notes: '',
  });

  const { data: expRes, mutate: mutateExpenses } = useFastQuery('/expenses');
  const { data: payRes } = useFastQuery('/payments/dashboard');
  const realExpenses: any[] = Array.isArray(expRes?.data) ? expRes.data : [];
  const monthRevenue: number = payRes?.data?.thisMonthRevenue ?? 0;

  const now = new Date();
  const currentMonthExpenses = useMemo(() => {
    return realExpenses.filter((e: any) => {
      const d = new Date(e.date || e.createdAt);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    });
  }, [realExpenses]);

  const monthTotal = useMemo(() => currentMonthExpenses.reduce((s, e) => s + (e.amount || 0), 0), [currentMonthExpenses]);
  const allTimeTotal = useMemo(() => realExpenses.reduce((s, e) => s + (e.amount || 0), 0), [realExpenses]);
  const categoriesCount = useMemo(() => new Set(realExpenses.map(e => (e.category || 'OTHER').toUpperCase())).size, [realExpenses]);
  const remainingFromRev = Math.max(0, monthRevenue - monthTotal);
  const revMarginPct = monthRevenue > 0 ? Math.round((remainingFromRev / monthRevenue) * 100) : 0;

  const formattedList = useMemo(() => {
    return realExpenses.map((e: any) => {
      const catUpper = (e.category || 'OTHER').toUpperCase();
      return {
        _id: e._id,
        title: e.title || pick('مصروف عام', 'General Expense'),
        categoryName: CATEGORY_MAP[catUpper] || catUpper,
        rawCategory: catUpper,
        amountNum: e.amount || 0,
        amount: `${(e.amount || 0).toLocaleString()} ${currency}`,
        date: new Date(e.date || e.createdAt).toLocaleDateString(dateLocale),
        method: METHOD_MAP[(e.paymentMethod || 'CASH').toUpperCase()] || e.paymentMethod || pick('نقدي', 'Cash'),
        notes: e.notes || '',
        createdBy: e.createdBy?.name || pick('النظام', 'System'),
        raw: e,
      };
    });
  }, [realExpenses, CATEGORY_MAP, METHOD_MAP, currency, dateLocale, pick]);

  const filteredList = useMemo(() => {
    return formattedList.filter(item => {
      const q = search.trim().toLowerCase();
      const matchSearch = !q || item.title.toLowerCase().includes(q) || item.categoryName.toLowerCase().includes(q);
      let matchCat = true;
      if (categoryFilter === 'UTILITIES') {
        matchCat = ['UTILITIES', 'ELECTRICITY', 'WATER'].includes(item.rawCategory);
      } else if (categoryFilter !== 'all') {
        matchCat = item.rawCategory === categoryFilter;
      }
      return matchSearch && matchCat;
    });
  }, [formattedList, search, categoryFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredList.length / itemsPerPage));
  const paginated = filteredList.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  const startIdx = filteredList.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const endIdx = Math.min(currentPage * itemsPerPage, filteredList.length);

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title || !form.amount) return;
    setIsSubmitting(true);
    try {
      await api.post('/expenses', {
        title: form.title,
        amount: Number(form.amount),
        category: form.category,
        paymentMethod: form.paymentMethod,
        notes: form.notes,
      });
      setShowAddModal(false);
      setForm({ title: '', amount: '', category: 'RENT', paymentMethod: 'CASH', notes: '' });
      mutateExpenses();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'حدث خطأ أثناء حفظ المصروف');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/expenses/${deleteTarget._id}`);
      setDeleteTarget(null);
      mutateExpenses();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'فشل حذف المصروف');
    }
  };

  const handleExportExcel = () => {
    if (filteredList.length === 0) return;
    const rows = filteredList.map(i => ({
      المصروف: i.title,
      الفئة: i.categoryName,
      المبلغ: i.amountNum,
      التاريخ: i.date,
      طريقة_الدفع: i.method,
    }));
    const csv = [Object.keys(rows[0]).join(','), ...rows.map(r => Object.values(r).join(','))].join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'expenses.csv';
    a.click();
  };

  const currentMonthLabel = now.toLocaleDateString(dateLocale, { month: 'long', year: 'numeric' });

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-dark)', color: 'var(--text-main)', direction: dir }}>
      <TopHeader title={pick('المصروفات', 'Expenses')} />

      <main style={{ padding: '28px 36px 40px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28, flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-heading)' }}>{pick('إدارة المصروفات', 'Expense Tracking')}</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
              {pick('سجّل مصروفات التشغيل وتابع أين تذهب ميزانيتك مباشرة.', 'Log operational costs and monitor monthly budget breakdown.')}
            </div>
          </div>

          <button
            onClick={() => setShowAddModal(true)}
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
            {pick('+ إضافة مصروف', '+ Add Expense')}
          </button>
        </div>

        {/* 3 Dynamic KPI Cards */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: 16,
          marginBottom: 24,
        }}>
          <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: '22px 24px', textAlign: isAr ? 'right' : 'left' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 12 }}>{pick('مصروفات الشهر', 'Monthly Expenses')}</div>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-heading)', lineHeight: 1 }}>
                <AnimatedNumber value={monthTotal} />
              </div>
              <AnimatedStatEqualizer color="#f59e0b" bars={5} height={24} />
            </div>
            <div style={{ fontSize: 11, color: '#f59e0b', fontWeight: 700, marginTop: 12 }}>
              {currency} · {currentMonthLabel} ({pick('الإجمالي الكلي:', 'All-time:')} {allTimeTotal.toLocaleString()} {currency})
            </div>
          </div>

          <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: '22px 24px', textAlign: isAr ? 'right' : 'left', animationDelay: '70ms' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 12 }}>{pick('الفائض من إيراد الشهر', 'Monthly Net Surplus')}</div>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-heading)', lineHeight: 1 }}>
                <AnimatedNumber value={remainingFromRev} />
              </div>
              <AnimatedStatEqualizer color="#a3e635" bars={5} height={24} />
            </div>
            <div style={{ fontSize: 11, color: '#a3e635', fontWeight: 700, marginTop: 12 }}>
              {revMarginPct}% {pick('متبقي من إيرادات الشهر', 'retained from monthly revenue')}
            </div>
          </div>

          <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: '22px 24px', textAlign: isAr ? 'right' : 'left', animationDelay: '140ms' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 12 }}>{pick('عدد العمليات', 'Total Entries')}</div>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-heading)', lineHeight: 1 }}>
                <AnimatedNumber value={realExpenses.length} />
              </div>
              <AnimatedStatEqualizer color="#4ade80" bars={5} height={24} />
            </div>
            <div style={{ fontSize: 11, color: '#4ade80', fontWeight: 700, marginTop: 12 }}>
              {pick(`موزّعة على ${categoriesCount} ${categoriesCount === 1 ? 'فئة' : 'فئات'}`, `across ${categoriesCount} categories`)}
            </div>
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
              { key: 'all', label: pick('كل المصروفات', 'All') },
              { key: 'SALARIES', label: pick('الرواتب', 'Salaries') },
              { key: 'RENT', label: pick('الإيجار', 'Rent') },
              { key: 'MAINTENANCE', label: pick('الصيانة', 'Maintenance') },
              { key: 'UTILITIES', label: pick('المرافق', 'Utilities') },
            ].map(tab => (
              <button
                key={tab.key}
                onClick={() => { setCategoryFilter(tab.key as any); setCurrentPage(1); }}
                style={{
                  background: categoryFilter === tab.key ? 'var(--bg-card-hover)' : 'transparent',
                  color: categoryFilter === tab.key ? '#ffffff' : 'var(--text-muted)',
                  borderRadius: 8,
                  padding: '6px 14px',
                  fontSize: 12,
                  fontWeight: categoryFilter === tab.key ? 700 : 500,
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div style={{ position: 'relative', width: 260 }}>
            <input
              type="text"
              placeholder={pick('بحث بالمصروف أو الفئة...', 'Search expense or category...')}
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
            <div style={{ fontSize: 16, fontWeight: 800, color: '#ffffff' }}>{pick('سجل المصروفات', 'Expense Ledger')}</div>
            <button
              onClick={handleExportExcel}
              style={{ background: 'transparent', color: 'var(--text-muted)', fontSize: 12, fontWeight: 600 }}
            >
              {pick('تصدير Excel ↓', 'Export CSV ↓')}
            </button>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: isAr ? 'right' : 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>{pick('المصروف', 'Title')}</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>{pick('الفئة', 'Category')}</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>{pick('المبلغ', 'Amount')}</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>{pick('التاريخ', 'Date')}</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>{pick('الدفع', 'Method')}</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600, textAlign: isAr ? 'left' : 'right' }}>{pick('الإجراءات', 'Actions')}</th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((item, idx) => (
                  <tr
                    key={item._id}
                    style={{ borderBottom: idx < paginated.length - 1 ? '1px solid rgba(255, 255, 255, 0.03)' : 'none' }}
                  >
                    <td style={{ padding: '16px 14px', fontSize: 13, fontWeight: 700, color: 'var(--text-heading)' }}>{translateApiText(item.title, lang)}</td>
                    <td style={{ padding: '16px 14px', fontSize: 12, color: 'var(--text-muted)' }}>{item.categoryName}</td>
                    <td className="tabular-nums" style={{ padding: '16px 14px', fontSize: 12, color: '#f87171', fontWeight: 700 }}>{item.amount}</td>
                    <td style={{ padding: '16px 14px', fontSize: 12, color: 'var(--text-muted)' }}>{item.date}</td>
                    <td style={{ padding: '16px 14px', fontSize: 12, color: 'var(--text-muted)' }}>{item.method}</td>
                    <td style={{ padding: '16px 14px', textAlign: isAr ? 'left' : 'right' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                        <button
                          onClick={() => setReceiptItem(item)}
                          style={{ background: 'transparent', color: '#a3e635', fontSize: 12, fontWeight: 600 }}
                        >
                          {pick('عرض الإيصال', 'Receipt')}
                        </button>
                        <button
                          onClick={() => setDeleteTarget(item)}
                          title={pick('حذف المصروف', 'Delete expense')}
                          style={{ background: 'transparent', color: '#f87171', padding: 4 }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {paginated.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: 36, color: 'var(--text-muted)', fontSize: 13 }}>
                      {pick('لا توجد مصروفات مسجلة حالياً', 'No expenses recorded')}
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

      {/* Add Expense Modal */}
      {showAddModal && (
        <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: 500, padding: '24px 28px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#fff' }}>إضافة مصروف جديد</h3>
              <button onClick={() => setShowAddModal(false)} style={{ background: 'transparent', color: 'var(--text-muted)' }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateExpense}>
              <div style={{ marginBottom: 14 }}>
                <label>بيان المصروف *</label>
                <input
                  required
                  placeholder="مثال: فاتورة صيانة أجهزة"
                  value={form.title}
                  onChange={e => setForm({ ...form, title: e.target.value })}
                />
              </div>

              <div style={{ marginBottom: 14 }}>
                <label>المبلغ (ج.م) *</label>
                <input
                  required
                  type="number"
                  min="1"
                  placeholder="مثال: 1500"
                  value={form.amount}
                  onChange={e => setForm({ ...form, amount: e.target.value })}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
                <div>
                  <label>الفئة</label>
                  <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
                    <option value="RENT">إيجار</option>
                    <option value="SALARIES">رواتب</option>
                    <option value="MAINTENANCE">صيانة</option>
                    <option value="UTILITIES">مرافق وكهرباء</option>
                    <option value="OTHER">أخرى</option>
                  </select>
                </div>

                <div>
                  <label>طريقة الدفع</label>
                  <select value={form.paymentMethod} onChange={e => setForm({ ...form, paymentMethod: e.target.value })}>
                    <option value="CASH">نقدي</option>
                    <option value="BANK_TRANSFER">تحويل بنكي</option>
                    <option value="ONLINE">إلكتروني / فوري</option>
                  </select>
                </div>
              </div>

              <div style={{ marginBottom: 14 }}>
                <label>ملاحظات (اختياري)</label>
                <input
                  value={form.notes}
                  onChange={e => setForm({ ...form, notes: e.target.value })}
                  placeholder="أي تفاصيل إضافية..."
                />
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 22 }}>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  style={{ flex: 1, background: 'var(--btn-primary-bg)', color: 'var(--btn-primary-text)', borderRadius: 8, padding: '12px', fontWeight: 700 }}
                >
                  {isSubmitting ? 'جاري الحفظ...' : 'حفظ المصروف'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  style={{ background: 'var(--secondary)', color: 'var(--text-muted)', border: '1px solid var(--border-color)', borderRadius: 8, padding: '12px 20px' }}
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Receipt Preview Modal */}
      {receiptItem && (
        <div className="modal-overlay" onClick={() => setReceiptItem(null)}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: 420, padding: '24px 28px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: '#fff' }}>تفاصيل إيصال المصروف</h3>
              <button onClick={() => setReceiptItem(null)} style={{ background: 'transparent', color: 'var(--text-muted)' }}>
                <X size={20} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 13 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-muted)' }}>البيان:</span><strong style={{ color: '#fff' }}>{receiptItem.title}</strong></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-muted)' }}>الفئة:</span><span>{receiptItem.categoryName}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-muted)' }}>المبلغ:</span><strong style={{ color: '#f87171' }}>{receiptItem.amount}</strong></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-muted)' }}>طريقة الدفع:</span><span>{receiptItem.method}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-muted)' }}>التاريخ:</span><span>{receiptItem.date}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-muted)' }}>بواسطة:</span><span>{receiptItem.createdBy}</span></div>
              {receiptItem.notes && <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-muted)' }}>ملاحظات:</span><span>{receiptItem.notes}</span></div>}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      <ConfirmModal
        open={!!deleteTarget}
        type="danger"
        title="تأكيد حذف المصروف"
        message={`هل أنت متأكد من حذف المصروف "${deleteTarget?.title}"؟ سيتم خصمه من سجل المعاملات المالية أيضاً.`}
        confirmText="نعم، احذف"
        cancelText="إلغاء"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmModal
        open={!!errorMsg}
        type="warning"
        title="خطأ"
        message={errorMsg || ''}
        confirmText="حسناً"
        cancelText={null}
        onConfirm={() => setErrorMsg(null)}
      />
    </div>
  );
}
