'use client';
import React, { useState, useMemo } from 'react';
import { useFastQuery } from '../../lib/swr';
import api from '../../lib/axios';
import TopHeader from '../../components/TopHeader';
import ConfirmModal from '../../components/ConfirmModal';
import { AnimatedNumber } from '../../components/AnimatedCharts';
import { XMarkIcon, TrashIcon, BanknotesIcon, PencilSquareIcon } from '@heroicons/react/24/outline';

export default function CoachesPage() {
  const now = new Date();
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingCoach, setEditingCoach] = useState<any>(null);
  const [showPayModal, setShowPayModal] = useState<any>(null);
  const [coachToDelete, setCoachToDelete] = useState<any>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [form, setForm] = useState({
    name: '',
    salary: '',
    specialty: 'قوة وبناء عضلات',
    schedule: 'السبت - الخميس: 8 ص - 4 م',
    phone: '',
  });

  const [payForm, setPayForm] = useState({
    paidAmount: '',
    paymentMethod: 'CASH',
    notes: '',
  });

  const { data: coachData, mutate: mutateCoaches } = useFastQuery('/coaches');
  const { data: salariesData, mutate: mutateSalaries } = useFastQuery(`/coaches/salaries?month=${selectedMonth}`);

  const coaches: any[] = Array.isArray(coachData?.data) ? coachData.data : (Array.isArray(coachData) ? coachData : []);
  const salaries: any[] = Array.isArray(salariesData?.data) ? salariesData.data : [];

  const totalBaseSalaries = useMemo(() => coaches.reduce((s, c) => s + (c.salary || 0), 0), [coaches]);
  const totalPaidThisMonth = useMemo(() => salaries.reduce((s, sal) => s + (sal.paidAmount || 0), 0), [salaries]);
  const totalRemainingThisMonth = Math.max(0, totalBaseSalaries - totalPaidThisMonth);

  const salaryMap = useMemo(() => {
    const map = new Map<string, any>();
    salaries.forEach((sal) => {
      const cId = String(sal.coach?._id || sal.coach);
      map.set(cId, sal);
    });
    return map;
  }, [salaries]);

  const openAdd = () => {
    setEditingCoach(null);
    setForm({ name: '', salary: '', specialty: 'قوة وبناء عضلات', schedule: 'السبت - الخميس: 8 ص - 4 م', phone: '' });
    setShowAddModal(true);
  };

  const openEdit = (coach: any) => {
    setEditingCoach(coach);
    setForm({
      name: coach.name || '',
      salary: String(coach.salary ?? ''),
      specialty: coach.specialty || 'تدريب لياقة وبناء عضلات',
      schedule: coach.schedule || 'السبت - الخميس',
      phone: coach.phone || '',
    });
    setShowAddModal(true);
  };

  const handleSaveCoach = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name) return;
    setIsSubmitting(true);
    try {
      const payload = {
        name: form.name,
        salary: Number(form.salary || 0),
        specialty: form.specialty,
        schedule: form.schedule,
        phone: form.phone,
      };
      if (editingCoach) {
        await api.put(`/coaches/${editingCoach._id}`, payload);
      } else {
        await api.post('/coaches', payload);
      }
      setShowAddModal(false);
      mutateCoaches();
    } catch (err: any) {
      alert(err.response?.data?.message || 'فشل حفظ بيانات الكابتن');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteCoach = async () => {
    if (!coachToDelete) return;
    try {
      await api.delete(`/coaches/${coachToDelete._id}`);
      setCoachToDelete(null);
      mutateCoaches();
    } catch (err: any) {
      alert(err.response?.data?.message || 'فشل حذف الكابتن');
    }
  };

  const openPayModal = (coach: any) => {
    const sal = salaryMap.get(String(coach._id));
    const rem = sal ? sal.remainingAmount : (coach.salary || 0);
    setShowPayModal(coach);
    setPayForm({
      paidAmount: String(Math.max(0, rem)),
      paymentMethod: 'CASH',
      notes: '',
    });
  };

  const handlePaySalary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showPayModal) return;
    setIsSubmitting(true);
    try {
      await api.post('/coaches/salaries', {
        coachId: showPayModal._id,
        month: selectedMonth,
        salaryAmount: showPayModal.salary || 0,
        paidAmount: Number(payForm.paidAmount || 0),
        paymentMethod: payForm.paymentMethod,
        notes: payForm.notes,
      });
      setShowPayModal(null);
      mutateSalaries();
    } catch (err: any) {
      alert(err.response?.data?.message || 'حدث خطأ أثناء صرف الراتب');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#0c0d14', color: '#f3f4f6', direction: 'rtl' }}>
      <TopHeader title="الكباتن" />

      <main style={{ padding: '28px 36px 40px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28, flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div style={{ fontSize: 24, fontWeight: 800, color: '#ffffff' }}>فريق التدريب الذي يصنع الفارق</div>
            <div style={{ fontSize: 13, color: '#8c90a4', marginTop: 4 }}>
              أدر الكباتن، تخصصاتهم، أوقات العمل، وصرف الرواتب الشهرية.
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              style={{
                background: '#151622',
                border: '1px solid rgba(255,255,255,0.08)',
                color: '#fff',
                borderRadius: 8,
                padding: '9px 14px',
                fontSize: 12,
                width: 'auto',
              }}
            />
            <button
              onClick={openAdd}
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
              + إضافة كابتن
            </button>
          </div>
        </div>

        {/* 3 Dynamic KPI Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 16, marginBottom: 24 }}>
          <div className="card-animate-in" style={{ background: '#151622', border: '1px solid rgba(255, 255, 255, 0.06)', borderRadius: 16, padding: '24px 26px', textAlign: 'right' }}>
            <div style={{ fontSize: 12, color: '#8c90a4', fontWeight: 600, marginBottom: 12 }}>كباتن نشطون</div>
            <div style={{ fontSize: 32, fontWeight: 800, color: '#ffffff', lineHeight: 1 }}><AnimatedNumber value={coaches.length} /></div>
            <div style={{ fontSize: 11, color: '#00d4ff', fontWeight: 700, marginTop: 12 }}>مسجلين في النظام</div>
          </div>

          <div className="card-animate-in" style={{ background: '#151622', border: '1px solid rgba(255, 255, 255, 0.06)', borderRadius: 16, padding: '24px 26px', textAlign: 'right', animationDelay: '70ms' }}>
            <div style={{ fontSize: 12, color: '#8c90a4', fontWeight: 600, marginBottom: 12 }}>إجمالي الرواتب الشهرية</div>
            <div style={{ fontSize: 32, fontWeight: 800, color: '#ffffff', lineHeight: 1 }}><AnimatedNumber value={totalBaseSalaries} /></div>
            <div style={{ fontSize: 11, color: '#818cf8', fontWeight: 700, marginTop: 12 }}>ج.م · عن شهر {selectedMonth}</div>
          </div>

          <div className="card-animate-in" style={{ background: '#151622', border: '1px solid rgba(255, 255, 255, 0.06)', borderRadius: 16, padding: '24px 26px', textAlign: 'right', animationDelay: '140ms' }}>
            <div style={{ fontSize: 12, color: '#8c90a4', fontWeight: 600, marginBottom: 12 }}>الرواتب المدفوعة</div>
            <div style={{ fontSize: 32, fontWeight: 800, color: '#ffffff', lineHeight: 1 }}><AnimatedNumber value={totalPaidThisMonth} /></div>
            <div style={{ fontSize: 11, color: '#22c55e', fontWeight: 700, marginTop: 12 }}>
              متبقي للصرف: {totalRemainingThisMonth.toLocaleString()} ج.م
            </div>
          </div>
        </div>

        {/* Coaches Grid */}
        {coaches.length === 0 ? (
          <div style={{
            background: '#151622',
            border: '1px dashed rgba(255,255,255,0.1)',
            borderRadius: 16,
            padding: '60px 20px',
            textAlign: 'center',
            color: '#8c90a4',
            marginBottom: 24,
          }}>
            لا يوجد كباتن مسجلين حتى الآن — اضغط "+ إضافة كابتن" لإضافة أول مدرب.
          </div>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
            gap: 16,
            marginBottom: 24,
          }}>
            {coaches.map((coach, idx) => {
              const sal = salaryMap.get(String(coach._id));
              const paidAmt = sal?.paidAmount || 0;
              const isPaidFull = sal?.status === 'PAID';
              return (
                <div
                  key={coach._id}
                  className="card-animate-in"
                  style={{
                    background: '#151622',
                    border: '1px solid rgba(255, 255, 255, 0.06)',
                    borderRadius: 16,
                    padding: '22px',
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
                          width: 44, height: 44, borderRadius: 12,
                          background: 'linear-gradient(135deg, #2a2c42, #1f2133)',
                          border: '1px solid rgba(99, 102, 241, 0.3)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: 16, fontWeight: 800, color: '#fff',
                        }}>
                          {coach.name?.charAt(0) || 'ك'}
                        </div>
                        <div>
                          <div style={{ fontSize: 16, fontWeight: 800, color: '#ffffff' }}>{coach.name}</div>
                          <div style={{ fontSize: 12, color: '#8c90a4', marginTop: 2 }}>{coach.specialty || 'مدرب لياقة'}</div>
                        </div>
                      </div>

                      <span style={{
                        fontSize: 10,
                        color: isPaidFull ? '#22c55e' : '#f59e0b',
                        fontWeight: 700,
                        background: isPaidFull ? 'rgba(34, 197, 94, 0.12)' : 'rgba(245, 158, 11, 0.12)',
                        padding: '4px 10px',
                        borderRadius: 20,
                      }}>
                        {isPaidFull ? 'تم صرف الراتب' : 'راتب مستحق'}
                      </span>
                    </div>

                    <div style={{
                      background: '#10111a',
                      border: '1px solid rgba(255, 255, 255, 0.04)',
                      borderRadius: 12,
                      padding: '14px 16px',
                      display: 'flex',
                      justifyContent: 'space-around',
                      alignItems: 'center',
                      marginBottom: 14,
                    }}>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: 11, color: '#8c90a4' }}>الراتب الأساسي</div>
                        <div style={{ fontSize: 16, fontWeight: 800, color: '#ffffff', marginTop: 2 }}>
                          {(coach.salary || 0).toLocaleString()} ج.م
                        </div>
                      </div>
                      <div style={{ width: 1, height: 24, background: 'rgba(255,255,255,0.06)' }} />
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: 11, color: '#8c90a4' }}>المدفوع ({selectedMonth})</div>
                        <div style={{ fontSize: 16, fontWeight: 800, color: '#22c55e', marginTop: 2 }}>
                          {paidAmt.toLocaleString()} ج.م
                        </div>
                      </div>
                    </div>

                    <div style={{ fontSize: 11, color: '#8c90a4', textAlign: 'center', marginBottom: 16 }}>
                      {coach.schedule || 'السبت - الخميس'}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      onClick={() => openPayModal(coach)}
                      style={{
                        flex: 2,
                        background: '#6366f1',
                        color: '#ffffff',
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
                      <BanknotesIcon style={{ width: 15, height: 15 }} />
                      صرف راتب
                    </button>
                    <button
                      onClick={() => openEdit(coach)}
                      title="تعديل"
                      style={{
                        background: '#202330',
                        color: '#cbd5e1',
                        borderRadius: 8,
                        padding: '9px 12px',
                      }}
                    >
                      <PencilSquareIcon style={{ width: 15, height: 15 }} />
                    </button>
                    <button
                      onClick={() => setCoachToDelete(coach)}
                      title="حذف"
                      style={{
                        background: 'rgba(239,68,68,0.12)',
                        color: '#f87171',
                        borderRadius: 8,
                        padding: '9px 12px',
                      }}
                    >
                      <TrashIcon style={{ width: 15, height: 15 }} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Salaries Log Table */}
        <div style={{ background: '#151622', border: '1px solid rgba(255, 255, 255, 0.06)', borderRadius: 16, padding: '24px 26px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#ffffff' }}>سجل الرواتب المدفوعة</div>
            <div style={{ fontSize: 12, color: '#8c90a4' }}>شهر {selectedMonth}</div>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'right' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>الكابتن</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>الراتب</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>المدفوع</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>المتبقي</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600, textAlign: 'left' }}>الحالة</th>
                </tr>
              </thead>
              <tbody>
                {salaries.map((sal, idx) => (
                  <tr key={sal._id || idx} style={{ borderBottom: idx < salaries.length - 1 ? '1px solid rgba(255, 255, 255, 0.03)' : 'none' }}>
                    <td style={{ padding: '14px', fontSize: 13, fontWeight: 700, color: '#ffffff' }}>{sal.coach?.name || 'كابتن'}</td>
                    <td style={{ padding: '14px', fontSize: 12, color: '#8c90a4' }}>{(sal.salaryAmount || 0).toLocaleString()} ج.م</td>
                    <td style={{ padding: '14px', fontSize: 12, color: '#22c55e', fontWeight: 700 }}>{(sal.paidAmount || 0).toLocaleString()} ج.م</td>
                    <td style={{ padding: '14px', fontSize: 12, color: '#f59e0b' }}>{(sal.remainingAmount || 0).toLocaleString()} ج.م</td>
                    <td style={{ padding: '14px', textAlign: 'left' }}>
                      <span style={{
                        color: sal.status === 'PAID' ? '#22c55e' : sal.status === 'PARTIAL' ? '#f59e0b' : '#f87171',
                        fontSize: 12,
                        fontWeight: 700,
                      }}>
                        {sal.status === 'PAID' ? 'مدفوع بالكامل' : sal.status === 'PARTIAL' ? 'مدفوع جزئياً' : 'غير مدفوع'}
                      </span>
                    </td>
                  </tr>
                ))}
                {salaries.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: 32, color: '#8c90a4', fontSize: 13 }}>
                      لا توجد مدفوعات رواتب مسجلة لشهر {selectedMonth}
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
              <button onClick={() => setShowAddModal(false)} style={{ background: 'transparent', color: '#8c90a4' }}>
                <XMarkIcon style={{ width: 20, height: 20 }} />
              </button>
            </div>

            <form onSubmit={handleSaveCoach}>
              <div style={{ marginBottom: 14 }}>
                <label style={{ fontSize: 12, color: '#8c90a4', marginBottom: 6, display: 'block' }}>اسم الكابتن *</label>
                <input required placeholder="مثال: كابتن أحمد محمود" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
                <div>
                  <label style={{ fontSize: 12, color: '#8c90a4', marginBottom: 6, display: 'block' }}>الراتب الأساسي (ج.م) *</label>
                  <input required type="number" min="0" placeholder="5000" value={form.salary} onChange={e => setForm({ ...form, salary: e.target.value })} />
                </div>
                <div>
                  <label style={{ fontSize: 12, color: '#8c90a4', marginBottom: 6, display: 'block' }}>التخصص</label>
                  <input placeholder="قوة ولياقة" value={form.specialty} onChange={e => setForm({ ...form, specialty: e.target.value })} />
                </div>
              </div>

              <div style={{ marginBottom: 14 }}>
                <label style={{ fontSize: 12, color: '#8c90a4', marginBottom: 6, display: 'block' }}>مواعيد العمل</label>
                <input placeholder="السبت - الخميس: 8 ص - 4 م" value={form.schedule} onChange={e => setForm({ ...form, schedule: e.target.value })} />
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 22 }}>
                <button type="submit" disabled={isSubmitting} style={{ flex: 1, background: '#6366f1', color: '#fff', borderRadius: 8, padding: '12px', fontWeight: 700 }}>
                  {isSubmitting ? 'جاري الحفظ...' : editingCoach ? 'حفظ التعديلات' : 'إضافة الكابتن'}
                </button>
                <button type="button" onClick={() => setShowAddModal(false)} style={{ background: '#202330', color: '#8c90a4', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8, padding: '12px 20px' }}>
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pay Salary Modal */}
      {showPayModal && (
        <div className="modal-overlay" onClick={() => setShowPayModal(null)}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: 440, padding: '24px 28px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#fff' }}>صرف راتب: {showPayModal.name}</h3>
              <button onClick={() => setShowPayModal(null)} style={{ background: 'transparent', color: '#8c90a4' }}>
                <XMarkIcon style={{ width: 20, height: 20 }} />
              </button>
            </div>
            <form onSubmit={handlePaySalary}>
              <div style={{ marginBottom: 14 }}>
                <label style={{ fontSize: 12, color: '#8c90a4', marginBottom: 6, display: 'block' }}>المبلغ المدفوع (ج.م) *</label>
                <input required type="number" min="1" value={payForm.paidAmount} onChange={e => setPayForm({ ...payForm, paidAmount: e.target.value })} />
              </div>
              <div style={{ marginBottom: 14 }}>
                <label style={{ fontSize: 12, color: '#8c90a4', marginBottom: 6, display: 'block' }}>طريقة الدفع</label>
                <select value={payForm.paymentMethod} onChange={e => setPayForm({ ...payForm, paymentMethod: e.target.value })}>
                  <option value="CASH">نقدي</option>
                  <option value="BANK_TRANSFER">تحويل بنكي</option>
                  <option value="CARD">بطاقة</option>
                </select>
              </div>
              <button type="submit" disabled={isSubmitting} style={{ width: '100%', background: '#6366f1', color: '#fff', borderRadius: 8, padding: '12px', fontWeight: 700, marginTop: 10 }}>
                {isSubmitting ? 'جاري التنفيذ...' : 'تأكيد صرف الراتب'}
              </button>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={!!coachToDelete}
        type="danger"
        title="تأكيد إيقاف الكابتن"
        message={<span>هل أنت متأكد من حذف الكابتن <strong style={{ color: '#fff' }}>"{coachToDelete?.name}"</strong>؟</span>}
        confirmText="نعم، احذف"
        cancelText="إلغاء"
        onConfirm={handleDeleteCoach}
        onCancel={() => setCoachToDelete(null)}
      />
    </div>
  );
}
