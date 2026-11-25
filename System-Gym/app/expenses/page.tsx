'use client';
import React, { useState, useMemo } from 'react';
import { useFastQuery } from '../../lib/swr';
import api from '../../lib/axios';
import TopHeader from '../../components/TopHeader';
import ConfirmModal from '../../components/ConfirmModal';
import { AnimatedNumber } from '../../components/AnimatedCharts';
import { MagnifyingGlassIcon, XMarkIcon, TrashIcon } from '@heroicons/react/24/outline';

const CATEGORY_MAP: Record<string, string> = {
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

const METHOD_MAP: Record<string, string> = {
  CASH: 'نقدي',
  BANK_TRANSFER: 'تحويل بنكي',
  CARD: 'بطاقة بنكية',
  ONLINE: 'إلكتروني / فوري',
  OTHER: 'أخرى',
};

export default function ExpensesPage() {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  const [showAddModal, setShowAddModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [expenseToDelete, setExpenseToDelete] = useState<any>(null);
  const [receiptItem, setReceiptItem] = useState<any>(null);
  const [form, setForm] = useState({
    title: '',
    amount: '',
    category: 'RENT',
    paymentMethod: 'CASH',
    notes: '',
  });

  const { data: expRes, mutate: mutateExpenses } = useFastQuery('/expenses');
  const { data: payData } = useFastQuery('/payments/dashboard');
  const realExpenses: any[] = Array.isArray(expRes?.data) ? expRes.data : [];

  const now = new Date();
  const currMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const monthTotal = useMemo(() => {
    return realExpenses
      .filter((e) => new Date(e.date || e.createdAt) >= currMonthStart)
      .reduce((sum, e) => sum + (e.amount || 0), 0);
  }, [realExpenses, currMonthStart]);

  const allTotal = useMemo(
    () => realExpenses.reduce((sum, e) => sum + (e.amount || 0), 0),
    [realExpenses]
  );

  const monthRevenue = payData?.data?.thisMonthRevenue ?? 0;
  const remainingFromRevenue = monthRevenue - monthTotal;
  const uniqueCategoriesCount = new Set(realExpenses.map((e) => e.category)).size;

  const displayList = useMemo(() => {
    return realExpenses.map((e: any) => {
      const catUpper = (e.category || 'OTHER').toUpperCase();
      return {
        _id: e._id,
        title: e.title || 'مصروف عام',
        categoryName: CATEGORY_MAP[catUpper] || e.category || 'أخرى',
        rawCategory: catUpper,
        amountNum: e.amount || 0,
        amount: `${(e.amount || 0).toLocaleString()} ج.م`,
        date: new Date(e.date || e.createdAt).toLocaleDateString('ar-EG'),
        method: METHOD_MAP[(e.paymentMethod || 'CASH').toUpperCase()] || e.paymentMethod || 'نقدي',
        notes: e.notes || '',
        raw: e,
      };
    });
  }, [realExpenses]);

  const filteredList = useMemo(() => {
    return displayList.filter((item) => {
      const q = search.trim().toLowerCase();
      const matchSearch = !q || item.title.toLowerCase().includes(q) || item.categoryName.toLowerCase().includes(q);
      let matchCat = true;
      if (categoryFilter !== 'all') {
        if (categoryFilter === 'UTILITIES') {
          matchCat = ['UTILITIES', 'ELECTRICITY', 'WATER'].includes(item.rawCategory);
        } else {
          matchCat = item.rawCategory === categoryFilter;
        }
      }
      return matchSearch && matchCat;
    });
  }, [displayList, search, categoryFilter]);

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
      alert(err.response?.data?.message || 'حدث خطأ أثناء حفظ المصروف');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!expenseToDelete) return;
    try {
      await api.delete(`/expenses/${expenseToDelete._id}`);
      setExpenseToDelete(null);
      mutateExpenses();
    } catch (err: any) {
      alert(err.response?.data?.message || 'فشل حذف المصروف');
    }
  };

  const handleExportExcel = () => {
    if (filteredList.length === 0) return;
    const rows = filteredList.map((i) => ({
      المصروف: i.title,
      الفئة: i.categoryName,
      المبلغ: i.amountNum,
      التاريخ: i.date,
      طريقة_الدفع: i.method,
    }));
    const csv = [Object.keys(rows[0]).join(','), ...rows.map((r) => Object.values(r).join(','))].join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'expenses.csv';
    a.click();
  };

  return (
    <div style={{ minHeight: '100vh', background: '#0c0d14', color: '#f3f4f6', direction: 'rtl' }}>
      <TopHeader title="المصروفات" />

      <main style={{ padding: '28px 36px 40px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28, flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div style={{ fontSize: 24, fontWeight: 800, color: '#ffffff' }}>تحكّم في مصروفات الجيم</div>
            <div style={{ fontSize: 13, color: '#8c90a4', marginTop: 4 }}>
              سجّل مصروفات التشغيل وتابع أين تذهب ميزانيتك بشكل مباشر.
            </div>
          </div>

          <button
            onClick={() => setShowAddModal(true)}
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
            + إضافة مصروف
          </button>
        </div>

        {/* 3 Dynamic KPI Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16, marginBottom: 24 }}>
          <div className="card-animate-in" style={{ background: '#151622', border: '1px solid rgba(255, 255, 255, 0.06)', borderRadius: 16, padding: '24px 26px', textAlign: 'right' }}>
            <div style={{ fontSize: 12, color: '#8c90a4', fontWeight: 600, marginBottom: 12 }}>مصروفات الشهر</div>
            <div style={{ fontSize: 32, fontWeight: 800, color: '#ffffff', lineHeight: 1 }}><AnimatedNumber value={monthTotal} /></div>
            <div style={{ fontSize: 11, color: '#f59e0b', fontWeight: 700, marginTop: 12 }}>
              ج.م · {now.toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' })}
            </div>
          </div>

          <div className="card-animate-in" style={{ background: '#151622', border: '1px solid rgba(255, 255, 255, 0.06)', borderRadius: 16, padding: '24px 26px', textAlign: 'right', animationDelay: '70ms' }}>
            <div style={{ fontSize: 12, color: '#8c90a4', fontWeight: 600, marginBottom: 12 }}>صافي بعد المصروفات (الشهر)</div>
            <div style={{ fontSize: 32, fontWeight: 800, color: remainingFromRevenue >= 0 ? '#ffffff' : '#f87171', lineHeight: 1 }}>
              <AnimatedNumber value={remainingFromRevenue} />
            </div>
            <div style={{ fontSize: 11, color: '#22c55e', fontWeight: 700, marginTop: 12 }}>
              من أصل {monthRevenue.toLocaleString()} ج.م إيرادات الشهر
            </div>
          </div>

          <div className="card-animate-in" style={{ background: '#151622', border: '1px solid rgba(255, 255, 255, 0.06)', borderRadius: 16, padding: '24px 26px', textAlign: 'right', animationDelay: '140ms' }}>
            <div style={{ fontSize: 12, color: '#8c90a4', fontWeight: 600, marginBottom: 12 }}>عدد العمليات</div>
            <div style={{ fontSize: 32, fontWeight: 800, color: '#ffffff', lineHeight: 1 }}><AnimatedNumber value={realExpenses.length} /></div>
            <div style={{ fontSize: 11, color: '#60a5fa', fontWeight: 700, marginTop: 12 }}>
              إجمالي {allTotal.toLocaleString()} ج.م · {uniqueCategoriesCount} فئات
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
              { key: 'all', label: 'كل المصروفات' },
              { key: 'SALARIES', label: 'الرواتب' },
              { key: 'RENT', label: 'الإيجار' },
              { key: 'MAINTENANCE', label: 'الصيانة' },
              { key: 'UTILITIES', label: 'المرافق' },
            ].map((f) => (
              <button
                key={f.key}
                onClick={() => { setCategoryFilter(f.key); setCurrentPage(1); }}
                style={{
                  background: categoryFilter === f.key ? '#1f2133' : 'transparent',
                  color: categoryFilter === f.key ? '#ffffff' : '#8c90a4',
                  borderRadius: 8,
                  padding: '6px 14px',
                  fontSize: 12,
                  fontWeight: categoryFilter === f.key ? 700 : 500,
                }}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div style={{ position: 'relative', width: 240 }}>
            <input
              type="text"
              placeholder="بحث بالمصروف أو الفئة..."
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
                fontFamily: 'Cairo, sans-serif',
              }}
            />
            <MagnifyingGlassIcon style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', width: 15, height: 15, color: '#55586d' }} />
          </div>
        </div>

        {/* Table Card */}
        <div style={{ background: '#151622', border: '1px solid rgba(255, 255, 255, 0.06)', borderRadius: 16, padding: '24px 26px', marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#ffffff' }}>سجل المصروفات</div>
            <button onClick={handleExportExcel} style={{ background: 'transparent', color: '#8c90a4', fontSize: 12, fontWeight: 600 }}>
              تصدير Excel ↓
            </button>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'right' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>المصروف</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>الفئة</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>المبلغ</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>التاريخ</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>الدفع</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600, textAlign: 'left' }}>الإجراءات</th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((item, idx) => (
                  <tr
                    key={item._id || idx}
                    style={{ borderBottom: idx < paginated.length - 1 ? '1px solid rgba(255, 255, 255, 0.03)' : 'none' }}
                  >
                    <td style={{ padding: '16px 14px', fontSize: 13, fontWeight: 700, color: '#ffffff' }}>{item.title}</td>
                    <td style={{ padding: '16px 14px', fontSize: 12, color: '#8c90a4' }}>{item.categoryName}</td>
                    <td style={{ padding: '16px 14px', fontSize: 12, color: '#f87171', fontWeight: 700 }}>{item.amount}</td>
                    <td style={{ padding: '16px 14px', fontSize: 12, color: '#8c90a4' }}>{item.date}</td>
                    <td style={{ padding: '16px 14px', fontSize: 12, color: '#8c90a4' }}>{item.method}</td>
                    <td style={{ padding: '16px 14px', textAlign: 'left' }}>
                      <div style={{ display: 'inline-flex', gap: 10, alignItems: 'center' }}>
                        <button
                          onClick={() => setReceiptItem(item)}
                          style={{ background: 'transparent', color: '#818cf8', fontSize: 12, fontWeight: 600 }}
                        >
                          عرض الإيصال
                        </button>
                        <button
                          onClick={() => setExpenseToDelete(item)}
                          title="حذف المصروف"
                          style={{ background: 'transparent', color: '#f87171', padding: 4 }}
                        >
                          <TrashIcon style={{ width: 15, height: 15 }} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {paginated.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: 36, color: '#8c90a4', fontSize: 13 }}>
                      لا توجد مصروفات مسجلة حالياً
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

      {/* Add Expense Modal */}
      {showAddModal && (
        <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: 500, padding: '24px 28px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#fff' }}>إضافة مصروف جديد</h3>
              <button onClick={() => setShowAddModal(false)} style={{ background: 'transparent', color: '#8c90a4' }}>
                <XMarkIcon style={{ width: 20, height: 20 }} />
              </button>
            </div>

            <form onSubmit={handleCreateExpense}>
              <div style={{ marginBottom: 14 }}>
                <label style={{ fontSize: 12, color: '#8c90a4', marginBottom: 6, display: 'block' }}>بيان المصروف *</label>
                <input
                  required
                  placeholder="مثال: فاتورة صيانة أجهزة"
                  value={form.title}
                  onChange={e => setForm({ ...form, title: e.target.value })}
                  style={{ background: '#10111a', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8, padding: '10px 14px', color: '#fff', fontSize: 13 }}
                />
              </div>

              <div style={{ marginBottom: 14 }}>
                <label style={{ fontSize: 12, color: '#8c90a4', marginBottom: 6, display: 'block' }}>المبلغ (ج.م) *</label>
                <input
                  required
                  type="number"
                  min="1"
                  placeholder="مثال: 1500"
                  value={form.amount}
                  onChange={e => setForm({ ...form, amount: e.target.value })}
                  style={{ background: '#10111a', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8, padding: '10px 14px', color: '#fff', fontSize: 13 }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
                <div>
                  <label style={{ fontSize: 12, color: '#8c90a4', marginBottom: 6, display: 'block' }}>الفئة</label>
                  <select
                    value={form.category}
                    onChange={e => setForm({ ...form, category: e.target.value })}
                    style={{ background: '#10111a', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8, padding: '10px 14px', color: '#fff', fontSize: 13 }}
                  >
                    <option value="RENT">إيجار</option>
                    <option value="SALARIES">رواتب</option>
                    <option value="MAINTENANCE">صيانة</option>
                    <option value="ELECTRICITY">كهرباء ومرافق</option>
                    <option value="WATER">مياه</option>
                    <option value="EQUIPMENT">معدات</option>
                    <option value="MARKETING">تسويق</option>
                    <option value="OTHER">أخرى</option>
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: 12, color: '#8c90a4', marginBottom: 6, display: 'block' }}>طريقة الدفع</label>
                  <select
                    value={form.paymentMethod}
                    onChange={e => setForm({ ...form, paymentMethod: e.target.value })}
                    style={{ background: '#10111a', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8, padding: '10px 14px', color: '#fff', fontSize: 13 }}
                  >
                    <option value="CASH">نقدي</option>
                    <option value="CARD">بطاقة بنكية</option>
                    <option value="BANK_TRANSFER">تحويل بنكي</option>
                    <option value="ONLINE">إلكتروني / فوري</option>
                  </select>
                </div>
              </div>

              <div style={{ marginBottom: 14 }}>
                <label style={{ fontSize: 12, color: '#8c90a4', marginBottom: 6, display: 'block' }}>ملاحظات (اختياري)</label>
                <input
                  placeholder="تفاصيل إضافية..."
                  value={form.notes}
                  onChange={e => setForm({ ...form, notes: e.target.value })}
                  style={{ background: '#10111a', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8, padding: '10px 14px', color: '#fff', fontSize: 13 }}
                />
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 22 }}>
                <button type="submit" disabled={isSubmitting} style={{ flex: 1, background: '#6366f1', color: '#fff', borderRadius: 8, padding: '12px', fontWeight: 700 }}>
                  {isSubmitting ? 'جاري الحفظ...' : 'حفظ المصروف'}
                </button>
                <button type="button" onClick={() => setShowAddModal(false)} style={{ background: '#202330', color: '#8c90a4', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8, padding: '12px 20px' }}>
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
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: 420, padding: '24px 26px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: '#fff' }}>تفاصيل إيصال المصروف</h3>
              <button onClick={() => setReceiptItem(null)} style={{ background: 'transparent', color: '#8c90a4' }}>
                <XMarkIcon style={{ width: 20, height: 20 }} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#8c90a4' }}>البيان:</span><strong>{receiptItem.title}</strong></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#8c90a4' }}>الفئة:</span><span>{receiptItem.categoryName}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#8c90a4' }}>المبلغ:</span><strong style={{ color: '#f87171' }}>{receiptItem.amount}</strong></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#8c90a4' }}>التاريخ:</span><span>{receiptItem.date}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#8c90a4' }}>طريقة الدفع:</span><span>{receiptItem.method}</span></div>
              {receiptItem.notes && <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#8c90a4' }}>ملاحظات:</span><span>{receiptItem.notes}</span></div>}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      <ConfirmModal
        open={!!expenseToDelete}
        type="danger"
        title="تأكيد حذف المصروف"
        message={<span>هل أنت متأكد من حذف المصروف <strong style={{ color: '#fff' }}>"{expenseToDelete?.title}"</strong>؟</span>}
        confirmText="نعم، احذف"
        cancelText="إلغاء"
        onConfirm={handleConfirmDelete}
        onCancel={() => setExpenseToDelete(null)}
      />
    </div>
  );
}
