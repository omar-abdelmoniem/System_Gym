"use client";
import React, { useState, useEffect, useRef } from 'react';
import api from '../lib/axios';
import { useAuth } from '../context/AuthContext';
import {
  XMarkIcon,
  CheckCircleIcon,
  PrinterIcon,
  SparklesIcon,
  CurrencyDollarIcon,
  UserIcon,
  PhoneIcon,
  BanknotesIcon,
  BoltIcon,
} from '@heroicons/react/24/outline';

interface SingleVisitModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: (newVisit?: any) => void;
  defaultAmount?: number;
}

export default function SingleVisitModal({
  open,
  onClose,
  onSuccess,
  defaultAmount = 50,
}: SingleVisitModalProps) {
  const { cashier } = useAuth();
  const nameInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [sessionName, setSessionName] = useState('حديد');
  const [phone, setPhone] = useState('');
  const [amount, setAmount] = useState<number | string>(defaultAmount);
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'CARD' | 'BANK_TRANSFER' | 'ONLINE' | 'OTHER'>('CASH');
  const [notes, setNotes] = useState('');
  const [adminShift, setAdminShift] = useState<'GIRLS' | 'BOYS'>('BOYS');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successData, setSuccessData] = useState<any>(null);

  const quickSessions = ['حديد', 'كارديو', 'كلاسات', 'فتنس', 'زومبا', 'شامل', 'حصة عامة'];

  useEffect(() => {
    if (open) {
      setName('');
      setSessionName('حديد');
      setPhone('');
      setAmount(defaultAmount);
      setPaymentMethod('CASH');
      setNotes('');
      setErrorMsg('');
      setSuccessData(null);
      if (cashier?.role === 'admin') {
        setAdminShift('BOYS');
      }
      setTimeout(() => {
        nameInputRef.current?.focus();
      }, 100);
    }
  }, [open, defaultAmount, cashier]);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  if (!open) return null;

  const currentShift = cashier?.role === 'admin' ? adminShift : (cashier?.shiftType || 'BOYS');
  const isGirls = currentShift === 'GIRLS';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!name.trim() || name.trim().length < 2) {
      setErrorMsg('الاسم مطلوب ويجب أن يكون حرفين على الأقل');
      return;
    }

    const numAmount = Number(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setErrorMsg('المبلغ يجب أن يكون رقماً أكبر من صفر');
      return;
    }

    if (phone.trim() !== '') {
      const phoneRegex = /^01[0125]\d{8}$/;
      if (!phoneRegex.test(phone.trim())) {
        setErrorMsg('رقم الموبايل غير صحيح (11 رقم يبدأ بـ 01)');
        return;
      }
    }

    setLoading(true);
    try {
      const payload: any = {
        name: name.trim(),
        sessionName: sessionName.trim() || 'حصة عامة',
        phone: phone.trim(),
        amount: numAmount,
        paymentMethod,
        notes: notes.trim(),
      };

      if (cashier?.role === 'admin') {
        payload.shiftType = adminShift;
      }

      const { data } = await api.post('/single-visits', payload);
      setSuccessData(data.data);
      if (onSuccess) {
        onSuccess(data.data);
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'حدث خطأ أثناء تسجيل الحصة الفردية');
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    height: '44px',
    padding: '0 14px',
    borderRadius: '10px',
    background: 'var(--bg-subtle)',
    border: '1px solid var(--border-color)',
    color: 'var(--text-main)',
    fontSize: '14px',
    fontFamily: 'Cairo, sans-serif',
    outline: 'none',
    boxSizing: 'border-box',
  };

  const labelStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '12.5px',
    fontWeight: 700,
    color: '#9ca3af',
    marginBottom: '7px',
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(6, 7, 12, 0.78)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        direction: 'rtl',
        animation: 'overlayFadeIn 0.2s ease-out forwards',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: 'var(--bg-card)',
          border: '1px solid rgba(255, 255, 255, 0.09)',
          borderRadius: '20px',
          width: '100%',
          maxWidth: '470px',
          maxHeight: '92vh',
          overflowY: 'auto',
          boxShadow: '0 32px 80px rgba(0, 0, 0, 0.78), 0 0 40px rgba(99, 102, 241, 0.1)',
          position: 'relative',
          animation: 'modalSlideIn 0.25s cubic-bezier(0.34, 1.56, 0.64, 1) forwards',
        }}
      >
        {/* Top Accent Strip */}
        <div
          style={{
            height: '3px',
            background: 'linear-gradient(90deg, #27272a 0%, #ffffff 50%, #27272a 100%)',
          }}
        />

        {/* Header */}
        <div
          style={{
            padding: '18px 22px',
            borderBottom: '1px solid var(--border-color)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'rgba(255, 255, 255, 0.015)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: successData
                  ? 'linear-gradient(135deg, #22c55e, #16a34a)'
                  : 'var(--btn-primary-bg)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: successData ? '#fff' : 'var(--btn-primary-text)',
                flexShrink: 0,
                boxShadow: successData
                  ? '0 6px 18px rgba(34, 197, 94, 0.35)'
                  : '0 6px 18px rgba(255, 255, 255, 0.24)',
              }}
            >
              {successData ? (
                <CheckCircleIcon style={{ width: '22px', height: '22px' }} />
              ) : (
                <BoltIcon style={{ width: '21px', height: '21px' }} />
              )}
            </div>
            <div style={{ textAlign: 'right' }}>
              <h3 style={{ margin: 0, fontSize: '16.5px', fontWeight: 800, color: 'var(--text-heading)', lineHeight: 1.3 }}>
                {successData ? 'إيصال الحصة الفردية' : 'تسجيل حصة فردية / Day Pass'}
              </h3>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                {successData ? 'تم تسجيل الدخول والدفع بنجاح' : 'دخول سريع بدون اشتراك أو QR كود'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            style={{
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              width: '32px',
              height: '32px',
              borderRadius: '9px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <XMarkIcon style={{ width: '18px', height: '18px' }} />
          </button>
        </div>

        {/* Content */}
        <div style={{ padding: '20px 22px 22px' }}>
          {errorMsg && (
            <div
              style={{
                padding: '11px 14px',
                background: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.28)',
                color: '#f87171',
                borderRadius: '10px',
                marginBottom: '16px',
                fontSize: '12.5px',
                fontWeight: 700,
                textAlign: 'right',
              }}
            >
              ⚠️ {errorMsg}
            </div>
          )}

          {!successData ? (
            <form onSubmit={handleSubmit}>
              {/* Shift Selector / Display */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  padding: '10px 14px',
                  background: isGirls ? 'rgba(236, 72, 153, 0.08)' : 'rgba(255, 255, 255, 0.04)',
                  border: `1px solid ${isGirls ? 'rgba(236, 72, 153, 0.25)' : 'rgba(255, 255, 255, 0.09)'}`,
                  borderRadius: '12px',
                  marginBottom: '18px',
                }}
              >
                <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#9ca3af', whiteSpace: 'nowrap' }}>
                  الشفت الحالي
                </span>

                {cashier?.role === 'admin' ? (
                  <div
                    style={{
                      display: 'flex',
                      background: 'var(--bg-subtle)',
                      borderRadius: '9px',
                      padding: '3px',
                      border: '1px solid var(--border-color)',
                      gap: '4px',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setAdminShift('BOYS')}
                      style={{
                        padding: '5px 12px',
                        borderRadius: '7px',
                        fontSize: '12px',
                        fontWeight: 700,
                        background: adminShift === 'BOYS' ? '#2563eb' : 'transparent',
                        color: adminShift === 'BOYS' ? '#ffffff' : 'var(--text-muted)',
                        border: 'none',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      🏋️‍♂️ الشباب · BOYS
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdminShift('GIRLS')}
                      style={{
                        padding: '5px 12px',
                        borderRadius: '7px',
                        fontSize: '12px',
                        fontWeight: 700,
                        background: adminShift === 'GIRLS' ? '#db2777' : 'transparent',
                        color: adminShift === 'GIRLS' ? '#ffffff' : 'var(--text-muted)',
                        border: 'none',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      🌸 البنات · GIRLS
                    </button>
                  </div>
                ) : (
                  <span
                    style={{
                      fontWeight: 800,
                      fontSize: '12.5px',
                      padding: '4px 12px',
                      borderRadius: '8px',
                      background: isGirls ? 'rgba(236, 72, 153, 0.16)' : 'rgba(59, 130, 246, 0.16)',
                      color: isGirls ? '#f472b6' : '#60a5fa',
                    }}
                  >
                    {isGirls ? '🌸 شفت البنات' : '🏋️‍♂️ شفت الشباب'}
                  </span>
                )}
              </div>

              {/* Name Field */}
              <div style={{ marginBottom: '15px' }}>
                <label style={labelStyle}>
                  <UserIcon style={{ width: '15px', height: '15px', color: 'var(--accent-purple)', flexShrink: 0 }} />
                  <span>الاسم</span>
                  <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  ref={nameInputRef}
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="أدخل اسم اللاعب أو الزائر"
                  required
                  style={inputStyle}
                />
              </div>

              {/* Session / Class Name Field */}
              <div style={{ marginBottom: '15px' }}>
                <label style={labelStyle}>
                  <SparklesIcon style={{ width: '15px', height: '15px', color: 'var(--accent-purple)', flexShrink: 0 }} />
                  <span>اسم / نوع الحصة</span>
                </label>
                <input
                  type="text"
                  value={sessionName}
                  onChange={(e) => setSessionName(e.target.value)}
                  placeholder="مثال: حديد، كارديو، كلاسات، زومبا..."
                  style={{ ...inputStyle, marginBottom: '9px' }}
                />
                {/* Quick selection pills */}
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {quickSessions.map((qs) => {
                    const active = sessionName === qs;
                    return (
                      <button
                        key={qs}
                        type="button"
                        onClick={() => setSessionName(qs)}
                        style={{
                          padding: '5px 11px',
                          borderRadius: '8px',
                          border: `1px solid ${active ? 'var(--primary)' : 'var(--border-color)'}`,
                          background: active ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255,255,255,0.03)',
                          color: active ? 'var(--text-secondary)' : 'var(--text-muted)',
                          fontSize: '11.5px',
                          fontWeight: active ? 800 : 600,
                          cursor: 'pointer',
                        }}
                      >
                        {qs}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Phone Field */}
              <div style={{ marginBottom: '15px' }}>
                <label style={labelStyle}>
                  <PhoneIcon style={{ width: '15px', height: '15px', color: 'var(--accent-purple)', flexShrink: 0 }} />
                  <span>رقم الموبايل</span>
                  <span style={{ fontSize: '11px', fontWeight: 500, color: '#6b7280' }}>(اختياري)</span>
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="010xxxxxxxx"
                  style={{ ...inputStyle, direction: 'ltr', textAlign: 'right' }}
                />
              </div>

              {/* Amount and Payment Method in one aligned row */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '18px' }}>
                <div>
                  <label style={labelStyle}>
                    <CurrencyDollarIcon style={{ width: '15px', height: '15px', color: 'var(--accent-purple)', flexShrink: 0 }} />
                    <span>المبلغ (ج.م)</span>
                    <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    min="1"
                    required
                    style={{
                      ...inputStyle,
                      fontSize: '15px',
                      fontWeight: 800,
                      color: '#4ade80',
                    }}
                  />
                </div>

                <div>
                  <label style={labelStyle}>
                    <BanknotesIcon style={{ width: '15px', height: '15px', color: 'var(--accent-purple)', flexShrink: 0 }} />
                    <span>طريقة الدفع</span>
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as any)}
                    style={{ ...inputStyle, padding: '0 10px', cursor: 'pointer' }}
                  >
                    <option value="CASH">💵 كاش (Cash)</option>
                    <option value="CARD">💳 بطاقة (Card)</option>
                    <option value="ONLINE">🌐 تحويل / أونلاين</option>
                    <option value="OTHER">أخرى</option>
                  </select>
                </div>
              </div>

              {/* Submit Buttons */}
              <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
                <button
                  type="submit"
                  disabled={loading}
                  style={{
                    flex: 2,
                    height: '46px',
                    borderRadius: '12px',
                    background: 'var(--btn-primary-bg)',
                    border: '1px solid var(--btn-primary-border)',
                    color: 'var(--btn-primary-text)',
                    fontWeight: 800,
                    fontSize: '14px',
                    cursor: loading ? 'not-allowed' : 'pointer',
                    boxShadow: '0 6px 20px rgba(255, 255, 255, 0.24)',
                    opacity: loading ? 0.7 : 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '7px',
                  }}
                >
                  <BoltIcon style={{ width: '17px', height: '17px' }} />
                  <span>{loading ? 'جاري التسجيل...' : 'تأكيد الدفع والتسجيل'}</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  style={{
                    flex: 1,
                    height: '46px',
                    borderRadius: '12px',
                    background: 'rgba(255, 255, 255, 0.04)',
                    border: '1px solid var(--border-color)',
                    color: '#9ca3af',
                    fontSize: '13.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  إلغاء
                </button>
              </div>
            </form>
          ) : (
            /* Receipt / Success View */
            <div>
              <div
                style={{
                  textAlign: 'center',
                  padding: '8px 0 18px',
                  borderBottom: '1px dashed rgba(255, 255, 255, 0.12)',
                }}
              >
                <CheckCircleIcon style={{ width: '54px', height: '54px', color: '#22c55e', margin: '0 auto 8px' }} />
                <h4 style={{ margin: 0, fontSize: '17px', color: 'var(--text-heading)', fontWeight: 800 }}>
                  تم تسجيل الحصة الفردية بنجاح!
                </h4>
                <div style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginTop: '4px' }}>
                  سُجّلت كعملية دخل وحضور مباشر في شفت {successData.shiftType === 'GIRLS' ? 'البنات' : 'الشباب'}
                </div>
              </div>

              {/* Printable Receipt Card */}
              <div
                id="single-visit-receipt"
                style={{
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '14px',
                  padding: '16px 18px',
                  margin: '16px 0',
                  fontSize: '13px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ color: 'var(--text-muted)' }}>العميل / الزائر:</span>
                  <strong style={{ color: 'var(--text-heading)', fontSize: '14px' }}>{successData.name}</strong>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ color: 'var(--text-muted)' }}>نوع / اسم الحصة:</span>
                  <strong style={{ color: 'var(--accent-purple)', fontSize: '13.5px' }}>{successData.sessionName || 'حصة عامة'}</strong>
                </div>

                {successData.phone && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: 'var(--text-muted)' }}>الموبايل:</span>
                    <span style={{ color: 'var(--text-heading)', direction: 'ltr' }}>{successData.phone}</span>
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ color: 'var(--text-muted)' }}>المبلغ المدفوع:</span>
                  <strong style={{ color: '#4ade80', fontSize: '16px' }}>{successData.amount} ج.م</strong>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ color: 'var(--text-muted)' }}>طريقة الدفع:</span>
                  <span style={{ color: 'var(--text-heading)' }}>
                    {successData.paymentMethod === 'CASH'
                      ? 'كاش (Cash)'
                      : successData.paymentMethod === 'CARD'
                      ? 'بطاقة (Card)'
                      : successData.paymentMethod}
                  </span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ color: 'var(--text-muted)' }}>الشفت:</span>
                  <span style={{ color: successData.shiftType === 'GIRLS' ? '#f472b6' : '#60a5fa', fontWeight: 700 }}>
                    {successData.shiftType === 'GIRLS' ? '🌸 بنات' : '🏋️‍♂️ شباب'}
                  </span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ color: 'var(--text-muted)' }}>التوقيت:</span>
                  <span style={{ color: 'var(--text-heading)' }}>
                    {new Date(successData.visitedAt || successData.createdAt).toLocaleTimeString('ar-EG', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ color: 'var(--text-muted)' }}>الكاشير:</span>
                  <span style={{ color: 'var(--text-heading)' }}>
                    {successData.createdBy?.name || cashier?.name || 'الكاشير'}
                  </span>
                </div>
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  onClick={handlePrint}
                  style={{
                    flex: 1,
                    height: '44px',
                    borderRadius: '10px',
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-heading)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    fontSize: '13px',
                    cursor: 'pointer',
                  }}
                >
                  <PrinterIcon style={{ width: '18px', height: '18px' }} />
                  طباعة الإيصال
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  style={{
                    flex: 1,
                    height: '44px',
                    borderRadius: '10px',
                    background: 'var(--btn-primary-bg)',
                    border: 'none',
                    color: 'var(--btn-primary-text)',
                    fontWeight: 800,
                    fontSize: '14px',
                    cursor: 'pointer',
                    boxShadow: '0 4px 16px rgba(99, 102, 241, 0.3)',
                  }}
                >
                  تم الانتهاء
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
