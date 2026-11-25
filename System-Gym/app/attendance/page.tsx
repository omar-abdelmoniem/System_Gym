'use client';
import React, { useState, useMemo } from 'react';
import { useFastQuery } from '../../lib/swr';
import api from '../../lib/axios';
import { cleanScanCode, getLocalDateString } from '../../lib/qrUtils';
import CameraQRScanner from '../../components/CameraQRScanner';
import TopHeader from '../../components/TopHeader';
import { AnimatedNumber } from '../../components/AnimatedCharts';
import {
  MagnifyingGlassIcon,
  QrCodeIcon,
  CameraIcon,
  ArrowRightOnRectangleIcon,
} from '@heroicons/react/24/outline';

export default function AttendancePage() {
  const today = getLocalDateString();

  const [search, setSearch] = useState('');
  const [memberCodeInput, setMemberCodeInput] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [showCamera, setShowCamera] = useState(false);
  const [checkInSuccess, setCheckInSuccess] = useState<any>(null);
  const [checkInError, setCheckInError] = useState('');

  const { data: recData, mutate: mutateRec } = useFastQuery(`/attendance?date=${today}`);
  const { data: attStatsData, mutate: mutateStats } = useFastQuery('/attendance/stats');
  const { data: memData } = useFastQuery('/members');

  const rawRecords: any[] = Array.isArray(recData) ? recData : [];
  const members: any[] = Array.isArray(memData) ? memData : [];
  const stats = attStatsData?.stats || {};

  const todayCount = stats.today ?? rawRecords.length;
  const activeNowCount = stats.activeNow ?? rawRecords.filter((r: any) => !r.checkOutTime).length;
  const avgDuration = stats.avgDurationMinutes ?? 0;
  const growthPct = stats.growthPct ?? 0;
  const capacityPct = Math.min(100, Math.round((activeNowCount / 120) * 100));

  const displayRecords = useMemo(() => {
    return rawRecords.map((r: any, idx: number) => ({
      _id: r._id || `rec-${idx}`,
      memberId: r.member?._id,
      name: r.member?.name || 'عضو غير معروف',
      checkInTime: r.checkInTime ? new Date(r.checkInTime).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) : '—',
      checkOutTime: r.checkOutTime ? new Date(r.checkOutTime).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) : '—',
      status: r.checkOutTime ? 'left' : 'inside',
    }));
  }, [rawRecords]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return displayRecords;
    return displayRecords.filter(r => r.name.toLowerCase().includes(q));
  }, [displayRecords, search]);

  const handleCheckInByCode = async (code: string) => {
    if (!code.trim()) return;
    setCheckInError('');
    try {
      const clean = cleanScanCode(code);
      const res = await api.post('/attendance/scan', { qrToken: clean });
      const data = res.data;
      setCheckInSuccess({
        name: data.member?.name || 'عضو مسجل',
        plan: data.sessionInfo ? `باقة حصص (${data.sessionInfo.sessionsRemaining} متبقية)` : 'اشتراك نشط',
        time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
      });
      mutateRec();
      mutateStats();
      setMemberCodeInput('');
    } catch (err: any) {
      setCheckInSuccess(null);
      setCheckInError(err.response?.data?.message || 'كود غير صالح أو اشتراك منتهي');
    }
  };

  const handleManualMemberCheckIn = async () => {
    if (!selectedMemberId) return;
    setCheckInError('');
    try {
      const res = await api.post('/attendance/check-in', { memberId: selectedMemberId });
      const mem = members.find(m => m._id === selectedMemberId);
      setCheckInSuccess({
        name: mem?.name || 'عضو مسجل',
        plan: res.data?.sessionInfo ? `متبقي ${res.data.sessionInfo.sessionsRemaining} حصة` : 'تم تسجيل الحضور يدوياً',
        time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
      });
      setSelectedMemberId('');
      mutateRec();
      mutateStats();
    } catch (err: any) {
      setCheckInSuccess(null);
      setCheckInError(err.response?.data?.message || 'فشل تسجيل الحضور');
    }
  };

  const handleCheckOut = async (memberId: string) => {
    if (!memberId) return;
    try {
      await api.post('/attendance/check-out', { memberId });
      mutateRec();
      mutateStats();
    } catch (err: any) {
      alert(err.response?.data?.message || 'تعذر تسجيل الخروج');
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#0c0d14', color: '#f3f4f6', direction: 'rtl' }}>
      <TopHeader title="الحضور / QR" />

      <main style={{ padding: '28px 36px 40px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28, flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div style={{ fontSize: 24, fontWeight: 800, color: '#ffffff' }}>كل دخول، محسوب</div>
            <div style={{ fontSize: 13, color: '#8c90a4', marginTop: 4 }}>
              سجّل حضور الأعضاء عبر QR أو ابحث بالاسم أو سجل يدوياً.
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button
              onClick={() => setShowCamera(true)}
              style={{
                background: '#6366f1',
                color: '#ffffff',
                borderRadius: 8,
                padding: '10px 20px',
                fontWeight: 700,
                fontSize: 13,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                boxShadow: '0 4px 14px rgba(99, 102, 241, 0.35)',
              }}
            >
              <CameraIcon style={{ width: 16, height: 16 }} />
              فتح الكاميرا للمسح
            </button>
            <button
              onClick={() => {
                const el = document.getElementById('live-attendance-card');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
              style={{
                background: '#202330',
                color: '#ffffff',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: 8,
                padding: '10px 20px',
                fontWeight: 600,
                fontSize: 13,
              }}
            >
              سجل الحضور ↓
            </button>
          </div>
        </div>

        {/* 3 Dynamic KPI Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 16, marginBottom: 24 }}>
          <div className="card-animate-in" style={{ background: '#151622', border: '1px solid rgba(255, 255, 255, 0.06)', borderRadius: 16, padding: '24px 26px', textAlign: 'right' }}>
            <div style={{ fontSize: 12, color: '#8c90a4', fontWeight: 600, marginBottom: 12 }}>حضور اليوم</div>
            <div style={{ fontSize: 32, fontWeight: 800, color: '#ffffff', lineHeight: 1 }}><AnimatedNumber value={todayCount} /></div>
            <div style={{ fontSize: 11, color: growthPct >= 0 ? '#22c55e' : '#f87171', fontWeight: 700, marginTop: 12 }}>
              {growthPct >= 0 ? '↑' : '↓'} {Math.abs(growthPct)}% عن نفس اليوم الأسبوع الماضي
            </div>
          </div>

          <div className="card-animate-in" style={{ background: '#151622', border: '1px solid rgba(255, 255, 255, 0.06)', borderRadius: 16, padding: '24px 26px', textAlign: 'right', animationDelay: '70ms' }}>
            <div style={{ fontSize: 12, color: '#8c90a4', fontWeight: 600, marginBottom: 12 }}>داخل الجيم الآن</div>
            <div style={{ fontSize: 32, fontWeight: 800, color: '#ffffff', lineHeight: 1 }}><AnimatedNumber value={activeNowCount} /></div>
            <div style={{ fontSize: 11, color: '#00d4ff', fontWeight: 700, marginTop: 12 }}>
              السعة الحالية {capacityPct}% من 120
            </div>
          </div>

          <div className="card-animate-in" style={{ background: '#151622', border: '1px solid rgba(255, 255, 255, 0.06)', borderRadius: 16, padding: '24px 26px', textAlign: 'right', animationDelay: '140ms' }}>
            <div style={{ fontSize: 12, color: '#8c90a4', fontWeight: 600, marginBottom: 12 }}>متوسط وقت التمرين</div>
            <div style={{ fontSize: 32, fontWeight: 800, color: '#ffffff', lineHeight: 1 }}><AnimatedNumber value={avgDuration} /></div>
            <div style={{ fontSize: 11, color: '#00d4ff', fontWeight: 700, marginTop: 12 }}>
              {avgDuration > 0 ? 'دقيقة لكل زيارة مكتملة' : 'يُحسب عند تسجيل الخروج'}
            </div>
          </div>
        </div>

        {/* Two Columns: Live Log + Quick Scanner */}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.7fr) minmax(280px, 1fr)', gap: 16 }}>
          {/* Right Column: Live Log */}
          <div
            id="live-attendance-card"
            style={{
              background: '#151622',
              border: '1px solid rgba(255, 255, 255, 0.06)',
              borderRadius: 16,
              padding: '24px 26px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
                <div style={{ fontSize: 16, fontWeight: 800, color: '#ffffff' }}>سجل الحضور المباشر ({filteredRecords.length})</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#22c55e', fontWeight: 700 }}>
                  <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#22c55e', boxShadow: '0 0 6px #22c55e' }} />
                  مباشر
                </div>
              </div>

              <div style={{ position: 'relative', marginBottom: 18 }}>
                <input
                  type="text"
                  placeholder="بحث عن عضو..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  style={{
                    width: '100%',
                    background: '#10111a',
                    border: '1px solid rgba(255, 255, 255, 0.06)',
                    borderRadius: 8,
                    padding: '8px 36px 8px 12px',
                    fontSize: 12,
                    color: '#ffffff',
                  }}
                />
                <MagnifyingGlassIcon style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', width: 15, height: 15, color: '#55586d' }} />
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'right' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                      <th style={{ padding: '8px 12px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>العضو</th>
                      <th style={{ padding: '8px 12px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>وقت الدخول</th>
                      <th style={{ padding: '8px 12px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>وقت الخروج</th>
                      <th style={{ padding: '8px 12px', fontSize: 11, color: '#60637a', fontWeight: 600, textAlign: 'left' }}>الحالة / إجراء</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRecords.map((r, idx) => (
                      <tr
                        key={r._id || idx}
                        style={{ borderBottom: idx < filteredRecords.length - 1 ? '1px solid rgba(255, 255, 255, 0.03)' : 'none' }}
                      >
                        <td style={{ padding: '13px 12px', fontSize: 13, fontWeight: 700, color: '#ffffff' }}>{r.name}</td>
                        <td style={{ padding: '13px 12px', fontSize: 12, color: '#8c90a4' }}>{r.checkInTime}</td>
                        <td style={{ padding: '13px 12px', fontSize: 12, color: '#8c90a4' }}>{r.checkOutTime}</td>
                        <td style={{ padding: '13px 12px', textAlign: 'left' }}>
                          {r.status === 'inside' ? (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                              <span style={{ color: '#22c55e', fontSize: 12, fontWeight: 700 }}>داخل الجيم</span>
                              {r.memberId && (
                                <button
                                  onClick={() => handleCheckOut(r.memberId)}
                                  title="تسجيل خروج"
                                  style={{
                                    background: 'rgba(255,255,255,0.06)',
                                    color: '#cbd5e1',
                                    fontSize: 11,
                                    padding: '3px 9px',
                                    borderRadius: 6,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 4,
                                  }}
                                >
                                  <ArrowRightOnRectangleIcon style={{ width: 13, height: 13 }} />
                                  خروج
                                </button>
                              )}
                            </div>
                          ) : (
                            <span style={{ color: '#60637a', fontSize: 12, fontWeight: 700 }}>غادر</span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {filteredRecords.length === 0 && (
                      <tr>
                        <td colSpan={4} style={{ textAlign: 'center', padding: 36, color: '#8c90a4', fontSize: 13 }}>
                          لا توجد تسجيلات حضور اليوم حتى الآن
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Left Column: Quick Scanner & Manual Check-in */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{
              background: '#151622',
              border: '1px solid rgba(255, 255, 255, 0.06)',
              borderRadius: 16,
              padding: '24px 22px',
              textAlign: 'center',
            }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#ffffff', marginBottom: 4 }}>تسجيل دخول سريع</div>
              <div style={{ fontSize: 12, color: '#8c90a4', marginBottom: 18 }}>اضغط على الإطار لفتح الكاميرا أو أدخل الكود</div>

              <div
                onClick={() => setShowCamera(true)}
                style={{
                  position: 'relative',
                  width: '100%',
                  height: 160,
                  background: '#0d0e15',
                  borderRadius: 12,
                  border: '1px solid rgba(255, 255, 255, 0.04)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 16,
                  overflow: 'hidden',
                  cursor: 'pointer',
                }}
              >
                <div style={{ position: 'absolute', top: 14, right: 14, width: 20, height: 20, borderTop: '2px solid #818cf8', borderRight: '2px solid #818cf8' }} />
                <div style={{ position: 'absolute', top: 14, left: 14, width: 20, height: 20, borderTop: '2px solid #818cf8', borderLeft: '2px solid #818cf8' }} />
                <div style={{ position: 'absolute', bottom: 14, right: 14, width: 20, height: 20, borderBottom: '2px solid #818cf8', borderRight: '2px solid #818cf8' }} />
                <div style={{ position: 'absolute', bottom: 14, left: 14, width: 20, height: 20, borderBottom: '2px solid #818cf8', borderLeft: '2px solid #818cf8' }} />
                <QrCodeIcon style={{ width: 52, height: 52, color: '#4f46e5', opacity: 0.7 }} />
              </div>

              <div style={{ marginBottom: 12 }}>
                <input
                  type="text"
                  placeholder="ادخل كود الـ QR واضغط Enter..."
                  value={memberCodeInput}
                  onChange={e => setMemberCodeInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') handleCheckInByCode(memberCodeInput);
                  }}
                  style={{
                    background: '#10111a',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    borderRadius: 8,
                    padding: '10px 14px',
                    fontSize: 12,
                    color: '#fff',
                    textAlign: 'center',
                  }}
                />
              </div>

              <button
                onClick={() => handleCheckInByCode(memberCodeInput)}
                disabled={!memberCodeInput.trim()}
                style={{
                  width: '100%',
                  background: '#202330',
                  color: '#fff',
                  padding: '9px 0',
                  borderRadius: 8,
                  fontSize: 12,
                  fontWeight: 700,
                  marginBottom: 16,
                }}
              >
                تسجيل بالكود ←
              </button>

              <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 14 }}>
                <div style={{ fontSize: 11, color: '#8c90a4', marginBottom: 8 }}>أو تسجيل يدوي باختيار العضو</div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <select
                    value={selectedMemberId}
                    onChange={(e) => setSelectedMemberId(e.target.value)}
                    style={{ flex: 1, fontSize: 12, padding: '8px 10px' }}
                  >
                    <option value="">-- اختر عضو --</option>
                    {members.map((m) => (
                      <option key={m._id} value={m._id}>{m.name}</option>
                    ))}
                  </select>
                  <button
                    onClick={handleManualMemberCheckIn}
                    disabled={!selectedMemberId}
                    style={{ background: '#6366f1', color: '#fff', padding: '8px 14px', borderRadius: 8, fontSize: 12, fontWeight: 700 }}
                  >
                    دخول
                  </button>
                </div>
              </div>
            </div>

            {checkInError && (
              <div style={{
                background: 'rgba(239, 68, 68, 0.14)',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                borderRadius: 12,
                padding: '14px 18px',
                color: '#f87171',
                fontSize: 12,
                fontWeight: 700,
              }}>
                {checkInError}
              </div>
            )}

            {checkInSuccess && (
              <div style={{
                background: '#11281c',
                border: '1px solid rgba(34, 197, 94, 0.3)',
                borderRadius: 16,
                padding: '20px 22px',
                textAlign: 'right',
              }}>
                <div style={{ fontSize: 13, color: '#22c55e', fontWeight: 800, marginBottom: 8 }}>
                  ✓ تم تسجيل الدخول بنجاح
                </div>
                <div style={{ fontSize: 18, fontWeight: 800, color: '#ffffff', marginBottom: 4 }}>
                  {checkInSuccess.name}
                </div>
                <div style={{ fontSize: 12, color: '#8c90a4', marginBottom: 6 }}>
                  {checkInSuccess.plan}
                </div>
                <div style={{ fontSize: 11, color: '#55586d' }}>
                  وقت الدخول: {checkInSuccess.time}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {showCamera && (
        <CameraQRScanner
          onClose={() => setShowCamera(false)}
          onScan={(code) => {
            setShowCamera(false);
            handleCheckInByCode(code);
          }}
        />
      )}
    </div>
  );
}
