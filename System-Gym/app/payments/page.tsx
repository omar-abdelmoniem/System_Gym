'use client';
import React, { useState } from 'react';
import { useFastQuery } from '../../lib/swr';
import api from '../../lib/axios';
import TopHeader from '../../components/TopHeader';
import ConfirmModal from '../../components/ConfirmModal';
import {
  AnimatedNumber,
  AnimatedGroupedBarChart,
  AnimatedProgressBar,
} from '../../components/AnimatedCharts';
import { XMarkIcon } from '@heroicons/react/24/outline';

const CATEGORY_LABELS: Record<string, string> = {
  subscription: 'اشتراك جديد',
  renewal: 'تجديد اشتراك',
  single_visit: 'حصة فردية',
  store: 'مبيعات المتجر',
  sales: 'مبيعات المتجر',
  coach_salary: 'رواتب الكباتن',
  rent: 'إيجار',
  maintenance: 'صيانة',
  salaries: 'رواتب',
  electricity: 'كهرباء',
  water: 'مياه',
  marketing: 'تسويق',
  other: 'أخرى',
};

const METHOD_LABELS: Record<string, string> = {
  CASH: 'نقدي',
  CARD: 'بطاقة بنكية',
  BANK_TRANSFER: 'تحويل بنكي',
  ONLINE: 'محفظة إلكترونية',
  OTHER: 'أخرى',
};

export default function PaymentsPage() {
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showAllModal, setShowAllModal] = useState(false);
  const [payForm, setPayForm] = useState({
    memberId: '',
    amount: '',
    paidAmount: '',
    paymentMethod: 'CASH',
    notes: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: payData, mutate: mutatePay } = useFastQuery('/payments/dashboard');
  const { data: allTxRes, mutate: mutateTx } = useFastQuery('/transactions');
  const { data: membersData } = useFastQuery('/members');

  const members: any[] = Array.isArray(membersData) ? membersData : [];
  const d = payData?.data || {};
  const allTransactions: any[] = Array.isArray(allTxRes?.data) ? allTxRes.data : [];

  const monthRev = d.thisMonthRevenue ?? 0;
  const monthExp = d.thisMonthExpenses ?? 0;
  const netProfit = d.monthNetProfit ?? 0;
  const treasuryBalance = d.treasuryBalance ?? 0;
  const expPctOfRev = monthRev > 0 ? ((monthExp / monthRev) * 100).toFixed(1) : '0.0';
  const marginPct = monthRev > 0 ? ((netProfit / monthRev) * 100).toFixed(1) : '0.0';

  const cashAmt = d.methodBreakdown?.cash ?? 0;
  const cardAmt = d.methodBreakdown?.card ?? 0;
  const walletAmt = d.methodBreakdown?.wallet ?? 0;
  const totalMethodAmt = Math.max(1, cashAmt + cardAmt + walletAmt);

  const periodComparison = Array.isArray(d.periodComparison) ? d.periodComparison : [];
  const recentTx: any[] = Array.isArray(d.recentTransactions) ? d.recentTransactions : [];

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payForm.memberId || !payForm.paidAmount) return;
    setIsSubmitting(true);
    try {
      await api.post('/payments', {
        memberId: payForm.memberId,
        amount: Number(payForm.amount || payForm.paidAmount),
        paidAmount: Number(payForm.paidAmount),
        paymentMethod: payForm.paymentMethod,
        notes: payForm.notes,
      });
      setShowPaymentModal(false);
      setPayForm({ memberId: '', amount: '', paidAmount: '', paymentMethod: 'CASH', notes: '' });
      mutatePay();
      mutateTx();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'حدث خطأ أثناء تسجيل الدفعة');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExportReport = () => {
    const list = allTransactions.length > 0 ? allTransactions : recentTx;
    if (list.length === 0) return;
    const rows = list.map((t: any) => ({
      البيان: t.memberId?.name || t.coachId?.name || t.description || 'عملية مالية',
      النوع: CATEGORY_LABELS[t.category] || t.category,
      طريقة_الدفع: METHOD_LABELS[t.paymentMethod] || t.paymentMethod || 'نقدي',
      المبلغ: t.type === 'income' ? t.amount : -t.amount,
      التاريخ: new Date(t.date || t.createdAt).toLocaleString('ar-EG'),
    }));
    const csv = [Object.keys(rows[0]).join(','), ...rows.map(r => Object.values(r).join(','))].join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'financial-transactions.csv';
    a.click();
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-dark)', color: 'var(--text-main)', direction: 'rtl' }}>
      <TopHeader title="المالية" />

      <main style={{ padding: '28px 36px 40px' }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28, flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-heading)' }}>صورة مالية أوضح، قرارات أذكى</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
              تابع التحصيل والمدفوعات وأرصدة الخزينة لحظة بلحظة.
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              onClick={() => setShowPaymentModal(true)}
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
              + تسجيل دفعة
            </button>
            <button
              onClick={handleExportReport}
              style={{
                background: '#202330',
                color: '#ffffff',
                border: '1px solid var(--border-color)',
                borderRadius: 8,
                padding: '10px 20px',
                fontWeight: 600,
                fontSize: 13,
              }}
            >
              تصدير التقرير ↓
            </button>
          </div>
        </div>

        {/* 4 KPI Cards */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: 16,
          marginBottom: 24,
        }}>
          <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: '22px 24px', textAlign: 'right' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 12 }}>إجمالي الإيرادات</div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--btn-primary-text)', lineHeight: 1 }}><AnimatedNumber value={monthRev} /></div>
              <span style={{ width: 3, height: 26, background: 'var(--btn-primary-bg)', borderRadius: 2 }} />
            </div>
            <div style={{ fontSize: 11, color: '#22c55e', fontWeight: 700, marginTop: 12 }}>
              ج.م · خلال {d.currentMonthLabel || 'الشهر الحالي'}
            </div>
          </div>

          <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: '22px 24px', textAlign: 'right', animationDelay: '70ms' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 12 }}>إجمالي المصروفات</div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--btn-primary-text)', lineHeight: 1 }}><AnimatedNumber value={monthExp} /></div>
              <span style={{ width: 3, height: 26, background: 'var(--btn-primary-bg)', borderRadius: 2 }} />
            </div>
            <div style={{ fontSize: 11, color: '#f59e0b', fontWeight: 700, marginTop: 12 }}>
              ج.م · {expPctOfRev}% من الإيرادات
            </div>
          </div>

          <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: '22px 24px', textAlign: 'right', animationDelay: '140ms' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 12 }}>صافي الربح</div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: netProfit >= 0 ? 'var(--btn-primary-text)' : '#f87171', lineHeight: 1 }}>
                <AnimatedNumber value={netProfit} />
              </div>
              <span style={{ width: 3, height: 26, background: 'var(--btn-primary-bg)', borderRadius: 2 }} />
            </div>
            <div style={{ fontSize: 11, color: netProfit >= 0 ? '#22c55e' : '#f87171', fontWeight: 700, marginTop: 12 }}>
              ج.م · هامش الربح {marginPct}%
            </div>
          </div>

          <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: '22px 24px', textAlign: 'right', animationDelay: '210ms' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 12 }}>رصيد الخزينة</div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-heading)', lineHeight: 1 }}>
                <AnimatedNumber value={treasuryBalance} />
              </div>
              <span style={{ width: 3, height: 26, background: '#00d4ff', borderRadius: 2 }} />
            </div>
            <div style={{ fontSize: 11, color: '#00d4ff', fontWeight: 700, marginTop: 12 }}>
              متبقي للتحصيل: {(d.outstandingAmount ?? 0).toLocaleString()} ج.م
            </div>
          </div>
        </div>

        {/* Middle Row: Animated Comparison Chart + Payment Methods */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 2.1fr) minmax(260px, 1fr)',
          gap: 16,
          marginBottom: 24,
        }}>
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 16,
            padding: '24px 28px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 10 }}>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-heading)' }}>الإيرادات مقابل المصروفات</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{d.currentMonthLabel || 'الشهر الحالي'} •</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-muted)' }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--btn-primary-bg)', display: 'inline-block' }} />
                  border: '1px solid var(--btn-primary-border)',
                  الإيرادات
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-muted)' }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#00d4ff', display: 'inline-block' }} />
                  المصروفات
                </div>
              </div>
            </div>

            <AnimatedGroupedBarChart data={periodComparison} animKey={d.currentMonthLabel || 'pay'} />
          </div>

          {/* Collection Methods */}
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 16,
            padding: '24px 22px',
            textAlign: 'right',
          }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-heading)', marginBottom: 24 }}>طرق التحصيل</div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-heading)' }}>نقدي</span>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{cashAmt.toLocaleString()} ج.م</span>
                </div>
                <AnimatedProgressBar pct={Math.round((cashAmt / totalMethodAmt) * 100)} color="var(--accent-purple)" delayMs={50} />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-heading)' }}>بطاقات بنكية</span>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{cardAmt.toLocaleString()} ج.م</span>
                </div>
                <AnimatedProgressBar pct={Math.round((cardAmt / totalMethodAmt) * 100)} color="#00d4ff" delayMs={150} />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-heading)' }}>محافظ وتحويلات</span>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{walletAmt.toLocaleString()} ج.م</span>
                </div>
                <AnimatedProgressBar pct={Math.round((walletAmt / totalMethodAmt) * 100)} color="#22c55e" delayMs={250} />
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Table: Live Recent Financial Transactions */}
        <div style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: 16,
          padding: '24px 26px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#ffffff' }}>آخر المعاملات المالية</div>
            <button
              onClick={() => setShowAllModal(true)}
              style={{ background: 'transparent', color: 'var(--text-muted)', fontSize: 12, fontWeight: 600 }}
            >
              كل المعاملات ({allTransactions.length}) ←
            </button>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'right' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>العملية / العضو</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>النوع</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>طريقة الدفع</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>المبلغ</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600, textAlign: 'left' }}>الوقت</th>
                </tr>
              </thead>
              <tbody>
                {recentTx.map((tx: any, idx: number) => {
                  const isPositive = tx.type === 'income';
                  const title = tx.memberId?.name || tx.coachId?.name || tx.description || 'معاملة مالية';
                  return (
                    <tr
                      key={tx._id || idx}
                      style={{ borderBottom: idx < recentTx.length - 1 ? '1px solid rgba(255, 255, 255, 0.03)' : 'none' }}
                    >
                      <td style={{ padding: '16px 14px', fontSize: 13, fontWeight: 700, color: 'var(--text-heading)' }}>{title}</td>
                      <td style={{ padding: '16px 14px', fontSize: 12, color: 'var(--text-muted)' }}>
                        {CATEGORY_LABELS[tx.category] || tx.category}
                      </td>
                      <td style={{ padding: '16px 14px', fontSize: 12, color: 'var(--text-muted)' }}>
                        {METHOD_LABELS[tx.paymentMethod] || tx.paymentMethod || 'نقدي'}
                      </td>
                      <td style={{ padding: '16px 14px', fontSize: 13, fontWeight: 700, color: isPositive ? '#22c55e' : '#f43f5e' }}>
                        {isPositive ? '+ ' : '- '}{(tx.amount || 0).toLocaleString()} ج.م
                      </td>
                      <td style={{ padding: '16px 14px', fontSize: 12, color: 'var(--text-muted)', textAlign: 'left' }}>
                        {new Date(tx.date || tx.createdAt).toLocaleString('ar-EG', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </td>
                    </tr>
                  );
                })}
                {recentTx.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)', fontSize: 13 }}>
                      لا توجد معاملات مالية مسجلة حتى الآن
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Record Payment Modal */}
      {showPaymentModal && (
        <div className="modal-overlay" onClick={() => setShowPaymentModal(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: 500, padding: '24px 28px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#fff' }}>تسجيل دفعة جديدة</h3>
              <button onClick={() => setShowPaymentModal(false)} style={{ background: 'transparent', color: 'var(--text-muted)' }}>
                <XMarkIcon style={{ width: 20, height: 20 }} />
              </button>
            </div>

            <form onSubmit={handlePaymentSubmit}>
              <div style={{ marginBottom: 14 }}>
                <label style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6, display: 'block' }}>العضو *</label>
                <select
                  required
                  value={payForm.memberId}
                  onChange={e => setPayForm({ ...payForm, memberId: e.target.value })}
                  style={{ background: 'var(--bg-input)', border: '1px solid var(--border-color)', borderRadius: 8, padding: '10px 14px', color: 'var(--text-heading)', fontSize: 13 }}
                >
                  <option value="">-- اختر عضو --</option>
                  {members.map(m => (
                    <option key={m._id} value={m._id}>{m.name} ({m.phone})</option>
                  ))}
                </select>
              </div>

              <div style={{ marginBottom: 14 }}>
                <label style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6, display: 'block' }}>المبلغ المدفوع (ج.م) *</label>
                <input
                  required
                  type="number"
                  min="1"
                  placeholder="مثال: 500"
                  value={payForm.paidAmount}
                  onChange={e => setPayForm({ ...payForm, paidAmount: e.target.value })}
                  style={{ background: 'var(--bg-input)', border: '1px solid var(--border-color)', borderRadius: 8, padding: '10px 14px', color: 'var(--text-heading)', fontSize: 13 }}
                />
              </div>

              <div style={{ marginBottom: 14 }}>
                <label style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6, display: 'block' }}>طريقة الدفع</label>
                <select
                  value={payForm.paymentMethod}
                  onChange={e => setPayForm({ ...payForm, paymentMethod: e.target.value })}
                  style={{ background: 'var(--bg-input)', border: '1px solid var(--border-color)', borderRadius: 8, padding: '10px 14px', color: 'var(--text-heading)', fontSize: 13 }}
                >
                  <option value="CASH">نقدي</option>
                  <option value="CARD">بطاقة بنكية / فيزا</option>
                  <option value="BANK_TRANSFER">تحويل بنكي</option>
                  <option value="ONLINE">محفظة إلكترونية</option>
                </select>
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 22 }}>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  style={{ flex: 1, background: 'var(--btn-primary-bg)', color: 'var(--btn-primary-text)', borderRadius: 8, padding: '12px', fontWeight: 700 }}
                >
                  {isSubmitting ? 'جاري الحفظ...' : 'تأكيد وحفظ الدفعة'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  style={{ background: '#202330', color: 'var(--text-muted)', border: '1px solid var(--border-color)', borderRadius: 8, padding: '12px 20px' }}
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* All Transactions Modal */}
      {showAllModal && (
        <div className="modal-overlay" onClick={() => setShowAllModal(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: 680, padding: '24px 28px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#fff' }}>جميع المعاملات ({allTransactions.length})</h3>
              <button onClick={() => setShowAllModal(false)} style={{ background: 'transparent', color: 'var(--text-muted)' }}>
                <XMarkIcon style={{ width: 20, height: 20 }} />
              </button>
            </div>
            <div style={{ maxHeight: '65vh', overflowY: 'auto' }}>
              {allTransactions.map((tx: any) => (
                <div key={tx._id} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--border-color)', fontSize: 13 }}>
                  <div>
                    <div style={{ fontWeight: 700, color: 'var(--text-heading)' }}>{tx.memberId?.name || tx.coachId?.name || tx.description || 'معاملة'}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{CATEGORY_LABELS[tx.category] || tx.category} · {new Date(tx.date || tx.createdAt).toLocaleString('ar-EG')}</div>
                  </div>
                  <div style={{ fontWeight: 800, color: tx.type === 'income' ? '#22c55e' : '#f43f5e' }}>
                    {tx.type === 'income' ? '+' : '-'}{(tx.amount || 0).toLocaleString()} ج.م
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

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
