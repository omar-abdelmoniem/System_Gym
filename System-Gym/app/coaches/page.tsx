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
  X,
  Banknote,
  Pencil,
  Trash2,
  Dumbbell,
} from 'lucide-react';

export default function CoachesPage() {
  const { lang, dir, isAr, pick } = useLanguage();
  const currency = formatCurrencyLabel(lang);
  const now = new Date();
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingCoach, setEditingCoach] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [salaryCoach, setSalaryCoach] = useState<any>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: '',
    salary: '',
    specialty: '',
    schedule: '',
    phone: '',
  });

  const [salaryForm, setSalaryForm] = useState({
    paidAmount: '',
    paymentMethod: 'CASH',
    notes: '',
  });

  const { data: coachRes, mutate: mutateCoaches } = useFastQuery('/coaches');
  const { data: salariesRes, mutate: mutateSalaries } = useFastQuery(`/coaches/salaries?month=${selectedMonth}`);

  const coaches: any[] = coachRes?.data || (Array.isArray(coachRes) ? coachRes : []);
  const salaries: any[] = Array.isArray(salariesRes?.data) ? salariesRes.data : [];

  const totalBaseSalaries = useMemo(() => coaches.reduce((s, c) => s + (c.salary || 0), 0), [coaches]);
  const totalPaidThisMonth = useMemo(() => salaries.reduce((s, r) => s + (r.paidAmount || 0), 0), [salaries]);
  const remainingThisMonth = Math.max(0, totalBaseSalaries - totalPaidThisMonth);

  const salaryByCoachId = useMemo(() => {
    const map = new Map<string, any>();
    salaries.forEach((s: any) => {
      const id = String(s.coach?._id || s.coach);
      map.set(id, s);
    });
    return map;
  }, [salaries]);

  const openAddModal = () => {
    setEditingCoach(null);
    setForm({ name: '', salary: '', specialty: '', schedule: 'السبت - الخميس', phone: '' });
    setShowAddModal(true);
  };

  const openEditModal = (c: any) => {
    setEditingCoach(c);
    setForm({
      name: c.name || '',
      salary: String(c.salary ?? ''),
      specialty: c.specialty || '',
      schedule: c.schedule || '',
      phone: c.phone || '',
    });
    setShowAddModal(true);
  };

  const handleSaveCoach = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name) return;
    setIsSubmitting(true);
    try {
      const payload = {
        name: form.name.trim(),
        salary: Number(form.salary || 0),
        specialty: form.specialty.trim() || 'تدريب لياقة وبناء عضلات',
        schedule: form.schedule.trim() || 'السبت - الخميس',
        phone: form.phone.trim(),
      };
      if (editingCoach) {
        await api.put(`/coaches/${editingCoach._id}`, payload);
      } else {
        await api.post('/coaches', payload);
      }
      setShowAddModal(false);
      mutateCoaches();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'فشل حفظ بيانات الكابتن');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteCoach = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/coaches/${deleteTarget._id}`);
      setDeleteTarget(null);
      mutateCoaches();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'فشل حذف الكابتن');
    }
  };

  const openSalaryModal = (coach: any) => {
    const rec = salaryByCoachId.get(String(coach._id));
    const defaultRemaining = rec ? rec.remainingAmount : coach.salary;
    setSalaryCoach(coach);
    setSalaryForm({
      paidAmount: String(Math.max(0, defaultRemaining || 0)),
      paymentMethod: 'CASH',
      notes: '',
    });
  };

  const handlePaySalary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!salaryCoach) return;
    setIsSubmitting(true);
    try {
      await api.post('/coaches/salaries', {
        coachId: salaryCoach._id,
        month: selectedMonth,
        salaryAmount: Number(salaryCoach.salary || 0),
        paidAmount: Number(salaryForm.paidAmount || 0),
        paymentMethod: salaryForm.paymentMethod,
        notes: salaryForm.notes,
      });
      setSalaryCoach(null);
      mutateSalaries();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'فشل صرف الراتب');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-dark)', color: 'var(--text-main)', direction: dir }}>
      <TopHeader title={pick('الكباتن', 'Coaches')} />

      <main style={{ padding: '28px 36px 40px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28, flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-heading)' }}>{pick('طاقم التدريب والرواتب', 'Coaches & Payroll')}</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
              {pick('أدر الكباتن والتخصصات والرواتب الشهرية وأوقات العمل.', 'Manage coaches, specialties, schedules, and monthly salaries.')}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: 8,
                padding: '9px 14px',
                color: 'var(--text-heading)',
                fontSize: 12,
                width: 'auto',
              }}
            />
            <button
              onClick={openAddModal}
              style={{
                background: 'var(--btn-primary-bg)',
                border: '1px solid var(--btn-primary-border)',
                color: 'var(--btn-primary-text)',
                borderRadius: 8,
                padding: '10px 22px',
                fontWeight: 700,
                fontSize: 13,
              }}
            >
              {pick('+ إضافة كابتن', '+ Add Coach')}
            </button>
          </div>
        </div>

        {/* 3 Dynamic KPI Cards */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 16,
          marginBottom: 24,
        }}>
          <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: '22px 24px', textAlign: isAr ? 'right' : 'left' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 12 }}>{pick('كباتن نشطون', 'Active Coaches')}</div>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-heading)', lineHeight: 1 }}>
                <AnimatedNumber value={coaches.length} />
              </div>
              <AnimatedStatEqualizer color="#4ade80" bars={5} height={24} />
            </div>
            <div style={{ fontSize: 11, color: '#4ade80', fontWeight: 700, marginTop: 12 }}>{pick('مسجلون في النظام', 'registered in system')}</div>
          </div>

          <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: '22px 24px', textAlign: isAr ? 'right' : 'left', animationDelay: '70ms' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 12 }}>{pick('إجمالي الرواتب الشهرية', 'Monthly Payroll')}</div>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-heading)', lineHeight: 1 }}>
                <AnimatedNumber value={totalBaseSalaries} />
              </div>
              <AnimatedStatEqualizer color="#a3e635" bars={5} height={24} />
            </div>
            <div style={{ fontSize: 11, color: '#a3e635', fontWeight: 700, marginTop: 12 }}>{currency} · {pick('التزام شهري', 'monthly commitment')}</div>
          </div>

          <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: '22px 24px', textAlign: isAr ? 'right' : 'left', animationDelay: '140ms' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 12 }}>{pick('المنصرف هذا الشهر', 'Paid This Month')}</div>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-heading)', lineHeight: 1 }}>
                <AnimatedNumber value={totalPaidThisMonth} />
              </div>
              <AnimatedStatEqualizer color={remainingThisMonth === 0 ? '#a3e635' : '#f59e0b'} bars={5} height={24} />
            </div>
            <div style={{ fontSize: 11, color: remainingThisMonth === 0 ? '#a3e635' : '#f59e0b', fontWeight: 700, marginTop: 12 }}>
              {pick('متبقي:', 'Remaining:')} {remainingThisMonth.toLocaleString()} {currency}
            </div>
          </div>
        </div>

        {/* Coaches Grid */}
        {coaches.length === 0 ? (
          <div style={{
            background: 'var(--bg-card)',
            border: '1px dashed rgba(255,255,255,0.1)',
            borderRadius: 16,
            padding: '50px 20px',
            textAlign: 'center',
            color: 'var(--text-muted)',
            marginBottom: 24,
          }}>
            <Dumbbell size={42} style={{ margin: '0 auto 10px', opacity: 0.4 }} />
            <div>{pick('لا يوجد كباتن مسجلين حالياً، اضغط "+ إضافة كابتن" للبدء', 'No coaches registered yet. Click "+ Add Coach" to start.')}</div>
          </div>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
            gap: 16,
            marginBottom: 24,
          }}>
            {coaches.map((c, idx) => {
              const salaryRec = salaryByCoachId.get(String(c._id));
              const paidAmt = salaryRec?.paidAmount ?? 0;
              const isPaidFull = salaryRec?.status === 'PAID' || (c.salary > 0 && paidAmt >= c.salary);
              return (
                <div
                  key={c._id}
                  className="card-animate-in"
                  style={{
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 16,
                    padding: 22,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    animationDelay: `${idx * 60}ms`,
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 18 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{
                          width: 44,
                          height: 44,
                          borderRadius: 12,
                          background: 'linear-gradient(135deg, rgba(163, 230, 53, 0.2), #111920)',
                          border: '1px solid rgba(163, 230, 53, 0.3)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 16,
                          fontWeight: 800,
                          color: 'var(--text-heading)',
                        }}>
                          {c.name?.charAt(0) || (isAr ? 'ك' : 'C')}
                        </div>
                        <div>
                          <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-heading)' }}>{c.name}</div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{c.specialty || pick('تدريب لياقة وبناء عضلات', 'Strength & Conditioning')}</div>
                        </div>
                      </div>

                      <span style={{
                        fontSize: 10,
                        color: isPaidFull ? '#a3e635' : '#f59e0b',
                        fontWeight: 700,
                        background: isPaidFull ? 'rgba(163, 230, 53, 0.12)' : 'rgba(245, 158, 11, 0.12)',
                        padding: '4px 10px',
                        borderRadius: 20,
                      }}>
                        {isPaidFull ? pick('تم صرف الراتب', 'Paid') : pick('راتب مستحق', 'Due')}
                      </span>
                    </div>

                    <div style={{
                      background: 'var(--bg-input)',
                      border: '1px solid var(--border-color)',
                      borderRadius: 12,
                      padding: '14px 16px',
                      display: 'flex',
                      justifyContent: 'space-around',
                      alignItems: 'center',
                      marginBottom: 14,
                    }}>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{pick('الراتب الأساسي', 'Base Salary')}</div>
                        <div className="tabular-nums" style={{ fontSize: 17, fontWeight: 800, color: 'var(--text-heading)', marginTop: 2 }}>{(c.salary || 0).toLocaleString()} {currency}</div>
                      </div>
                      <div style={{ width: 1, height: 24, background: 'rgba(255,255,255,0.06)' }} />
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{pick('المدفوع', 'Paid')} ({selectedMonth})</div>
                        <div className="tabular-nums" style={{ fontSize: 17, fontWeight: 800, color: '#a3e635', marginTop: 2 }}>{paidAmt.toLocaleString()} {currency}</div>
                      </div>
                    </div>

                    <div style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'center', marginBottom: 16 }}>
                      {c.schedule || pick('السبت - الخميس', 'Sat - Thu')} {c.phone ? `· ${c.phone}` : ''}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      onClick={() => openSalaryModal(c)}
                      style={{
                        flex: 2,
                        background: 'var(--btn-primary-bg)',
                        border: '1px solid var(--btn-primary-border)',
                        color: 'var(--btn-primary-text)',
                        borderRadius: 8,
                        padding: '9px 0',
                        fontSize: 12,
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 5,
                      }}
                    >
                      <Banknote size={15} />
                      {pick('صرف راتب', 'Pay Salary')}
                    </button>
                    <button
                      onClick={() => openEditModal(c)}
                      title={pick('تعديل', 'Edit')}
                      style={{
                        background: 'var(--secondary)',
                        color: 'var(--text-secondary)',
                        borderRadius: 8,
                        padding: '9px 12px',
                      }}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(c)}
                      title={pick('حذف', 'Delete')}
                      style={{
                        background: 'rgba(239,68,68,0.12)',
                        color: '#f87171',
                        borderRadius: 8,
                        padding: '9px 12px',
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Salaries Table */}
        <div style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: 16,
          padding: '24px 26px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-heading)' }}>{pick('سجل رواتب الكباتن', 'Salary History')}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{pick('شهر:', 'Month:')} {selectedMonth}</div>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: isAr ? 'right' : 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>{pick('الكابتن', 'Coach')}</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>{pick('الراتب', 'Salary')}</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>{pick('المدفوع', 'Paid')}</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>{pick('المتبقي', 'Remaining')}</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600, textAlign: isAr ? 'left' : 'right' }}>{pick('الحالة', 'Status')}</th>
                </tr>
              </thead>
              <tbody>
                {salaries.map((s: any, idx: number) => (
                  <tr key={s._id || idx} style={{ borderBottom: idx < salaries.length - 1 ? '1px solid rgba(255, 255, 255, 0.03)' : 'none' }}>
                    <td style={{ padding: '14px', fontSize: 13, fontWeight: 700, color: 'var(--text-heading)' }}>{s.coach?.name || pick('كابتن', 'Coach')}</td>
                    <td className="tabular-nums" style={{ padding: '14px', fontSize: 12, color: 'var(--text-muted)' }}>{(s.salaryAmount || 0).toLocaleString()} {currency}</td>
                    <td className="tabular-nums" style={{ padding: '14px', fontSize: 12, color: '#a3e635', fontWeight: 700 }}>{(s.paidAmount || 0).toLocaleString()} {currency}</td>
                    <td className="tabular-nums" style={{ padding: '14px', fontSize: 12, color: '#f59e0b' }}>{(s.remainingAmount || 0).toLocaleString()} {currency}</td>
                    <td style={{ padding: '14px', textAlign: isAr ? 'left' : 'right' }}>
                      <span style={{
                        color: s.status === 'PAID' ? '#a3e635' : s.status === 'PARTIAL' ? '#f59e0b' : '#f87171',
                        fontSize: 12,
                        fontWeight: 700,
                      }}>
                        {s.status === 'PAID' ? translateApiText('مدفوع بالكامل', lang) : s.status === 'PARTIAL' ? translateApiText('مدفوع جزئياً', lang) : translateApiText('غير مدفوع', lang)}
                      </span>
                    </td>
                  </tr>
                ))}
                {salaries.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)', fontSize: 13 }}>
                      {pick(`لم يتم صرف رواتب مسجلة لشهر ${selectedMonth} بعد`, `No salaries paid for ${selectedMonth} yet`)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Add / Edit Coach Modal */}
      {showAddModal && (
        <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: 480, padding: '24px 28px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#fff' }}>
                {editingCoach ? 'تعديل بيانات الكابتن' : 'إضافة كابتن جديد'}
              </h3>
              <button onClick={() => setShowAddModal(false)} style={{ background: 'transparent', color: 'var(--text-muted)' }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveCoach}>
              <div style={{ marginBottom: 14 }}>
                <label>اسم الكابتن *</label>
                <input required placeholder="مثال: كابتن أحمد محمود" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
              </div>
              <div style={{ marginBottom: 14 }}>
                <label>الراتب الأساسي (ج.م) *</label>
                <input required type="number" min="0" placeholder="مثال: 5000" value={form.salary} onChange={e => setForm({ ...form, salary: e.target.value })} />
              </div>
              <div style={{ marginBottom: 14 }}>
                <label>التخصص</label>
                <input placeholder="مثال: قوة وبناء عضلات" value={form.specialty} onChange={e => setForm({ ...form, specialty: e.target.value })} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
                <div>
                  <label>أيام العمل</label>
                  <input placeholder="السبت - الخميس" value={form.schedule} onChange={e => setForm({ ...form, schedule: e.target.value })} />
                </div>
                <div>
                  <label>رقم الهاتف</label>
                  <input placeholder="010..." value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10 }}>
                <button type="submit" disabled={isSubmitting} style={{ flex: 1, background: 'var(--btn-primary-bg)', color: 'var(--btn-primary-text)', borderRadius: 8, padding: '12px', fontWeight: 700 }}>
                  {isSubmitting ? 'جاري الحفظ...' : editingCoach ? 'حفظ التعديلات' : 'إضافة الكابتن'}
                </button>
                <button type="button" onClick={() => setShowAddModal(false)} style={{ background: 'var(--secondary)', color: 'var(--text-muted)', border: '1px solid var(--border-color)', borderRadius: 8, padding: '12px 20px' }}>
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pay Salary Modal */}
      {salaryCoach && (
        <div className="modal-overlay" onClick={() => setSalaryCoach(null)}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: 440, padding: '24px 28px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#fff' }}>صرف راتب: {salaryCoach.name}</h3>
              <button onClick={() => setSalaryCoach(null)} style={{ background: 'transparent', color: 'var(--text-muted)' }}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handlePaySalary}>
              <div style={{ marginBottom: 14 }}>
                <label>الشهر</label>
                <input value={selectedMonth} disabled />
              </div>
              <div style={{ marginBottom: 14 }}>
                <label>المبلغ المصروف الآن (ج.م) *</label>
                <input
                  required
                  type="number"
                  min="1"
                  value={salaryForm.paidAmount}
                  onChange={e => setSalaryForm({ ...salaryForm, paidAmount: e.target.value })}
                />
              </div>
              <div style={{ marginBottom: 14 }}>
                <label>طريقة الدفع</label>
                <select value={salaryForm.paymentMethod} onChange={e => setSalaryForm({ ...salaryForm, paymentMethod: e.target.value })}>
                  <option value="CASH">نقدي</option>
                  <option value="BANK_TRANSFER">تحويل بنكي</option>
                  <option value="CARD">بطاقة</option>
                </select>
              </div>
              <div style={{ marginBottom: 16 }}>
                <label>ملاحظات</label>
                <input value={salaryForm.notes} onChange={e => setSalaryForm({ ...salaryForm, notes: e.target.value })} placeholder="اختياري..." />
              </div>
              <button
                type="submit"
                disabled={isSubmitting}
                style={{
                  width: '100%',
                  background: 'var(--btn-primary-bg)',
                  border: '1px solid var(--btn-primary-border)',
                  color: 'var(--btn-primary-text)',
                  borderRadius: 8,
                  padding: 12,
                  fontWeight: 700,
                }}
              >
                {isSubmitting ? 'جاري التسجيل...' : 'تأكيد صرف الراتب'}
              </button>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={!!deleteTarget}
        type="danger"
        title="تأكيد حذف الكابتن"
        message={`هل أنت متأكد من إيقاف/حذف الكابتن "${deleteTarget?.name}"؟`}
        confirmText="نعم، احذف"
        cancelText="إلغاء"
        onConfirm={handleDeleteCoach}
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
