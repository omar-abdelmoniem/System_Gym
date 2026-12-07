'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { QRCodeCanvas } from 'qrcode.react';
import api from '../../../../lib/axios';
import BrandLogo from '../../../../components/BrandLogo';

const PublicMemberQR = () => {
  const params = useParams();
  const token = params?.token;
  const [member, setMember] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchMemberQR = () => {
    if (!token) return;
    setLoading(true);
    api.get(`/members/public/qr/${token}`)
      .then((res) => {
        setMember(res.data);
        setError('');
      })
      .catch((err) => {
        setError(err.response?.data?.message || 'كود الـ QR غير صالح أو العضو غير نشط');
      })
      .finally(() => {
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchMemberQR();
  }, [token]);

  if (loading) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #090a11 0%, #121324 50%, #0b0c16 100%)',
        color: '#fff',
        fontFamily: 'Cairo, sans-serif'
      }}>
        <div style={{
          width: '48px',
          height: '48px',
          border: '4px solid rgba(99,102,241,0.2)',
          borderTop: '4px solid #6366f1',
          borderRadius: '50%',
          animation: 'spin 0.8s linear infinite',
          marginBottom: '16px'
        }} />
        <p style={{ fontSize: '15px', color: 'var(--text-muted)' }}>جاري تحميل كود الـ QR...</p>
        <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (error) {
    const errorTitle = error.includes('معطل')
      ? 'كود الـ QR معطل'
      : error.includes('غير نشط')
      ? 'حساب العضو غير نشط'
      : error.includes('غير موجود')
      ? 'العضو غير موجود'
      : 'تعذر عرض كود الـ QR';

    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #090a11 0%, #121324 50%, #0b0c16 100%)',
        color: '#fff',
        fontFamily: 'Cairo, sans-serif',
        padding: '20px',
        textAlign: 'center'
      }}>
        <div style={{
          background: 'rgba(239, 68, 68, 0.1)',
          border: '1px solid rgba(239, 68, 68, 0.3)',
          borderRadius: '24px',
          padding: '36px 28px',
          maxWidth: '360px',
          width: '100%'
        }}>
          <div style={{ fontSize: '54px', marginBottom: '16px' }}>⚠️</div>
          <h2 style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '10px', color: '#ef4444' }}>{errorTitle}</h2>
          <p style={{ color: '#a1a1aa', fontSize: '14px', lineHeight: '1.6' }}>{error}</p>
        </div>
      </div>
    );
  }

  const getStatusInfo = () => {
    const status = member?.membershipStatus;
    if (status === 'Active') {
      return {
        text: 'نشط / Active ✅',
        color: '#22c55e',
        bg: 'rgba(34, 197, 94, 0.15)',
        border: '1px solid rgba(34, 197, 94, 0.3)'
      };
    } else if (status === 'Frozen') {
      return {
        text: 'مجمد / Frozen ❄️',
        color: '#f59e0b',
        bg: 'rgba(245, 158, 11, 0.15)',
        border: '1px solid rgba(245, 158, 11, 0.3)'
      };
    } else {
      return {
        text: 'منتهي / Expired ❌',
        color: '#ef4444',
        bg: 'rgba(239, 68, 68, 0.15)',
        border: '1px solid rgba(239, 68, 68, 0.3)'
      };
    }
  };

  const statusInfo = getStatusInfo();

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #090a11 0%, #121324 50%, #0b0c16 100%)',
      color: '#fff',
      fontFamily: 'Cairo, sans-serif',
      padding: '20px',
      position: 'relative',
      overflow: 'hidden'
    }}>
      {/* Background Orbs */}
      <div style={{
        position: 'absolute',
        width: '350px',
        height: '350px',
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(255, 255, 255, 0.09) 0%, rgba(99,102,241,0) 70%)',
        top: '-80px',
        right: '-80px',
        pointerEvents: 'none'
      }} />
      <div style={{
        position: 'absolute',
        width: '300px',
        height: '300px',
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(0,212,255,0.14) 0%, rgba(0,212,255,0) 70%)',
        bottom: '-60px',
        left: '-60px',
        pointerEvents: 'none'
      }} />

      {/* Main Glassmorphism Card */}
      <div style={{
        background: 'linear-gradient(145deg, rgba(25,27,42,0.94) 0%, rgba(15,16,26,0.96) 100%)',
        border: '1px solid rgba(255, 255, 255, 0.09)',
        borderRadius: '24px',
        padding: '32px 20px',
        width: '100%',
        maxWidth: '380px',
        textAlign: 'center',
        backdropFilter: 'blur(20px)',
        boxShadow: '0 30px 90px rgba(0,0,0,0.8), 0 0 50px rgba(255, 255, 255, 0.09)',
        position: 'relative',
        zIndex: 1
      }}>
        {/* Header Logo & Name */}
        <div style={{ marginBottom: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '8px', filter: 'drop-shadow(0 6px 16px rgba(99,102,241,0.4))' }}>
            <BrandLogo size={54} />
          </div>
          <div style={{ fontSize: '12px', fontWeight: '800', color: 'var(--accent-purple)', letterSpacing: '1px', marginBottom: '10px' }}>
            Gym Management System
          </div>
          <h2 style={{ fontSize: '24px', fontWeight: '900', margin: '0 0 6px 0', letterSpacing: '0.5px' }}>{member.name}</h2>

          <div style={{
            display: 'inline-block',
            padding: '6px 16px',
            borderRadius: '20px',
            fontSize: '13px',
            fontWeight: '800',
            color: statusInfo.color,
            background: statusInfo.bg,
            border: statusInfo.border
          }}>
            {statusInfo.text}
          </div>
        </div>

        {/* QR Frame or Locked State */}
        {member.membershipStatus === 'Active' && member.isQrActive !== false ? (
          <>
            <div style={{
              position: 'relative',
              display: 'inline-block',
              padding: '16px',
              background: '#ffffff',
              borderRadius: '20px',
              marginBottom: '16px',
              boxShadow: '0 12px 35px rgba(0,0,0,0.55)',
              overflow: 'hidden'
            }}>
              {/* Corner highlights */}
              <span style={{ position: 'absolute', top: 0, right: 0, width: '22px', height: '22px', borderTop: '4px solid #6366f1', borderRight: '4px solid #6366f1', borderRadius: '0 12px 0 0' }} />
              <span style={{ position: 'absolute', top: 0, left: 0, width: '22px', height: '22px', borderTop: '4px solid #6366f1', borderLeft: '4px solid #6366f1', borderRadius: '12px 0 0 0' }} />
              <span style={{ position: 'absolute', bottom: 0, right: 0, width: '22px', height: '22px', borderBottom: '4px solid #00d4ff', borderRight: '4px solid #00d4ff', borderRadius: '0 0 12px 0' }} />
              <span style={{ position: 'absolute', bottom: 0, left: 0, width: '22px', height: '22px', borderBottom: '4px solid #00d4ff', borderLeft: '4px solid #00d4ff', borderRadius: '0 0 0 12px' }} />

              <QRCodeCanvas
                value={member.qrToken}
                size={280}
                level="H"
                includeMargin={false}
                bgColor="#ffffff"
                fgColor="#000000"
              />
            </div>

            {/* Token string */}
            <p style={{
              fontSize: '11px',
              color: 'var(--text-muted)',
              letterSpacing: '1px',
              fontFamily: 'monospace',
              marginBottom: '16px',
              wordBreak: 'break-all'
            }}>
              {member.qrToken}
            </p>
          </>
        ) : (
          <div style={{
            background: 'rgba(239, 68, 68, 0.08)',
            border: '2px dashed rgba(239, 68, 68, 0.4)',
            borderRadius: '20px',
            padding: '36px 20px',
            marginBottom: '20px',
            marginTop: '10px'
          }}>
            <div style={{ fontSize: '56px', marginBottom: '14px' }}>🔒</div>
            <h3 style={{ fontSize: '18px', fontWeight: 'bold', color: '#ef4444', marginBottom: '8px' }}>
              كود الدخول مغلق
            </h3>
            <p style={{ fontSize: '13px', color: '#d4d4d8', lineHeight: '1.6', margin: 0 }}>
              {member.membershipStatus === 'Frozen'
                ? 'الاشتراك مجمد حالياً. يرجى مراجعة إدارة الجيم لإلغاء التجميد.'
                : 'انتهت صلاحية اشتراكك. يرجى التوجه لمكتب الاستقبال لتجديد الاشتراك لتفعيل كود الـ QR فوراً.'}
            </p>
          </div>
        )}

        {/* Session / Expiry info */}
        {member.sessionInfo ? (
          <div style={{
            fontSize: '13px',
            color: 'var(--text-muted)',
            marginBottom: '20px',
            background: 'rgba(59, 130, 246, 0.1)',
            padding: '12px',
            borderRadius: '12px',
            border: '1px solid rgba(59, 130, 246, 0.25)'
          }}>
            <div style={{ fontSize: '12px', color: '#93c5fd', marginBottom: '4px' }}>رصيد الحصص:</div>
            <div style={{ fontSize: '18px', fontWeight: '900', color: '#60a5fa' }}>
              {member.sessionInfo.sessionsRemaining} حصة متبقية
            </div>
            <div style={{ fontSize: '12px', color: '#a1a1aa', marginTop: '2px' }}>
              (تم استهلاك {member.sessionInfo.sessionsUsed} من {member.sessionInfo.sessionsLimit} حصة)
            </div>
          </div>
        ) : member.endDate && (
          <div style={{
            fontSize: '13px',
            color: 'var(--text-muted)',
            marginBottom: '20px',
            background: 'rgba(255,255,255,0.03)',
            padding: '10px',
            borderRadius: '12px',
            border: '1px solid var(--border-color)'
          }}>
            تاريخ انتهاء الاشتراك:<br />
            <strong style={{ color: 'var(--text-heading)', fontSize: '14px' }}>
              {new Date(member.endDate).toLocaleDateString('ar-EG', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric'
              })}
            </strong>
          </div>
        )}

        {/* Refresh button */}
        <button
          onClick={fetchMemberQR}
          style={{
            width: '100%',
            background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
            color: '#fff',
            border: 'none',
            borderRadius: '12px',
            padding: '13px',
            fontSize: '14px',
            fontWeight: '800',
            fontFamily: 'Cairo, sans-serif',
            cursor: 'pointer',
            marginBottom: '16px',
            boxShadow: '0 8px 24px rgba(255, 255, 255, 0.24)',
            transition: 'all 0.2s'
          }}
        >
          🔄 تحديث الكود / Refresh QR
        </button>

        {/* Usage Instructions Box */}
        <div style={{
          background: 'rgba(255, 255, 255, 0.04)',
          border: '1px dashed rgba(255, 255, 255, 0.24)',
          borderRadius: '12px',
          padding: '12px 16px',
          fontSize: '12px',
          color: 'var(--text-secondary)',
          lineHeight: '1.8',
          textAlign: 'right'
        }}>
          💡 <strong>تعليمات الاستخدام:</strong><br />
          ١- ارفع إضاءة الشاشة لأقصى درجة<br />
          ٢- وجّه الـ QR نحو جهاز السكانر<br />
          ٣- ابعد الموبايل مسافة ١٠-٢٠ سم عن الجهاز
        </div>
      </div>
    </div>
  );
};

export default PublicMemberQR;
