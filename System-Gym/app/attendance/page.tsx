'use client';
import React, { useState, useMemo } from 'react';
import { useFastQuery } from '../../lib/swr';
import api from '../../lib/axios';
import { cleanScanCode, getLocalDateString } from '../../lib/qrUtils';
import { useLanguage } from '../../context/LanguageContext';
import TopHeader from '../../components/TopHeader';
import CameraQRScanner from '../../components/CameraQRScanner';
import { AnimatedNumber, AnimatedStatEqualizer } from '../../components/AnimatedCharts';
import {
  Search,
  QrCode,
  Camera,
  LogOut,
} from 'lucide-react';

export default function AttendancePage() {
  const { lang, dir, isAr, pick } = useLanguage();
  const dateLocale = lang === 'ar' ? 'ar-EG' : 'en-US';
  const today = getLocalDateString();

  const [search, setSearch] = useState('');
  const [memberCodeInput, setMemberCodeInput] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [showCamera, setShowCamera] = useState(false);
  const [checkInSuccess, setCheckInSuccess] = useState<any>(null);
  const [scanError, setScanError] = useState('');

  const { data: recData, mutate: mutateRec } = useFastQuery(`/attendance?date=${today}`, { refreshInterval: 15000 });
  const { data: attStatsData, mutate: mutateStats } = useFastQuery('/attendance/stats', { refreshInterval: 15000 });
  const { data: memData } = useFastQuery('/members');

  const rawRecords: any[] = Array.isArray(recData) ? recData : [];
  const members: any[] = Array.isArray(memData) ? memData : [];
  const stats = attStatsData?.stats || {};

  const todayCount: number = stats.today ?? rawRecords.length;
  const activeNowCount: number = stats.activeNow ?? rawRecords.filter(r => !r.checkOutTime).length;
  const avgDuration: number = stats.avgDurationMinutes ?? 0;
  const growthPct: number = stats.growthPct ?? 0;

  const displayRecords = useMemo(() => {
    return rawRecords.map((r: any, idx: number) => ({
      _id: r._id || `real-${idx}`,
      memberId: r.member?._id || r.member,
      name: r.member?.name || pick('عضو غير معروف', 'Unknown Member'),
      checkInTime: r.checkInTime ? new Date(r.checkInTime).toLocaleTimeString(dateLocale, { hour: '2-digit', minute: '2-digit' }) : '—',
      checkOutTime: r.checkOutTime ? new Date(r.checkOutTime).toLocaleTimeString(dateLocale, { hour: '2-digit', minute: '2-digit' }) : '—',
      status: r.checkOutTime ? 'left' : 'inside',
    }));
  }, [rawRecords, dateLocale, pick]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return displayRecords;
    return displayRecords.filter(r => r.name.toLowerCase().includes(q));
  }, [displayRecords, search]);

  const refreshAll = () => {
    mutateRec();
    mutateStats();
  };

  const handleCheckInByCode = async (code: string) => {
    if (!code.trim()) return;
    setScanError('');
    try {
      const clean = cleanScanCode(code);
      const res = await api.post('/attendance/scan', { qrToken: clean });
      const data = res.data;
      setCheckInSuccess({
        name: data.member?.name || 'عضو مسجل',
        plan: data.sessionInfo?.sessionsLimit
          ? `متبقي ${data.sessionInfo.sessionsRemaining} من ${data.sessionInfo.sessionsLimit} حصة`
          : 'اشتراك نشط',
        time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
        message: data.message || 'تم تسجيل الدخول بنجاح',
      });
      refreshAll();
      setMemberCodeInput('');
    } catch (err: any) {
      setScanError(err.response?.data?.message || 'كود غير صالح أو اشتراك منتهي');
    }
  };

  const handleManualCheckIn = async () => {
    if (!selectedMemberId) return;
    setScanError('');
    try {
      const res = await api.post('/attendance/checkin', { memberId: selectedMemberId });
      const mem = members.find(m => m._id === selectedMemberId);
      setCheckInSuccess({
        name: mem?.name || 'عضو مسجل',
        plan: res.data?.sessionInfo?.sessionsLimit
          ? `متبقي ${res.data.sessionInfo.sessionsRemaining} حصة`
          : 'دخول يدوي',
        time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
        message: 'تم تسجيل الحضور بنجاح',
      });
      setSelectedMemberId('');
      refreshAll();
    } catch (err: any) {
      setScanError(err.response?.data?.message || 'تعذر تسجيل الحضور');
    }
  };

  const handleCheckOut = async (memberId: string) => {
    if (!memberId) return;
    try {
      await api.post('/attendance/checkout', { memberId });
      refreshAll();
    } catch (err: any) {
      setScanError(err.response?.data?.message || 'تعذر تسجيل الخروج');
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-dark)', color: 'var(--text-main)', direction: dir }}>
      <TopHeader title={pick('الحضور / QR', 'Attendance & QR')} />

      <main style={{ padding: '28px 36px 40px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28, flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-heading)' }}>
              {pick('تسجيل الحضور والانصراف', 'Attendance & QR Check-in')}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
              {pick('سجّل حضور الأعضاء عبر QR أو ابحث بالاسم ورقم العضوية.', 'Scan member QR passes or log manual check-ins.')}
            </div>
          </div>

          <button
            onClick={() => setShowCamera(true)}
            style={{
              background: 'var(--btn-primary-bg)',
              border: '1px solid var(--btn-primary-border)',
              color: 'var(--btn-primary-text)',
              borderRadius: 8,
              padding: '10px 20px',
              fontWeight: 700,
              fontSize: 13,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Camera size={17} />
            {pick('فتح كاميرا المسح', 'Open QR Camera')}
          </button>
        </div>

        {/* 3 Dynamic KPI Cards */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 16,
          marginBottom: 24,
        }}>
          <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: '22px 24px', textAlign: isAr ? 'right' : 'left' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 12 }}>{pick('حضور اليوم', "Today's Visits")}</div>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-heading)', lineHeight: 1 }}>
                <AnimatedNumber value={todayCount} />
              </div>
              <AnimatedStatEqualizer color="#a3e635" bars={5} height={24} />
            </div>
            <div style={{ fontSize: 11, color: growthPct >= 0 ? '#a3e635' : '#f87171', fontWeight: 700, marginTop: 12 }}>
              {growthPct >= 0 ? '↑' : '↓'} {Math.abs(growthPct)}% {pick('عن نفس اليوم الأسبوع الماضي', 'vs same day last week')}
            </div>
          </div>

          <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: '22px 24px', textAlign: isAr ? 'right' : 'left', animationDelay: '70ms' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 12 }}>{pick('داخل الجيم الآن', 'Currently Inside')}</div>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-heading)', lineHeight: 1 }}>
                <AnimatedNumber value={activeNowCount} />
              </div>
              <AnimatedStatEqualizer color="#4ade80" bars={5} height={24} active={activeNowCount > 0} />
            </div>
            <div style={{ fontSize: 11, color: '#a3e635', fontWeight: 700, marginTop: 12 }}>
              {pick('نشطون حالياً بدون تسجيل خروج', 'active check-ins without check-out')}
            </div>
          </div>

          <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: '22px 24px', textAlign: isAr ? 'right' : 'left', animationDelay: '140ms' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 12 }}>{pick('متوسط وقت التمرين', 'Avg Workout Time')}</div>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-heading)', lineHeight: 1 }}>
                <AnimatedNumber value={avgDuration} />
              </div>
              <AnimatedStatEqualizer color="#84cc16" bars={5} height={24} />
            </div>
            <div style={{ fontSize: 11, color: '#4ade80', fontWeight: 700, marginTop: 12 }}>
              {avgDuration > 0
                ? pick('دقيقة لكل زيارة مكتملة', 'min per completed visit')
                : pick('يُحسب بعد تسجيل الخروج', 'calculated after check-out')}
            </div>
          </div>
        </div>

        {/* Two Columns: Live Log + Quick Scanner */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.7fr) minmax(290px, 1fr)',
          gap: 16,
        }}>
          {/* Live Log */}
          <div
            id="live-attendance-card"
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: 16,
              padding: '24px 26px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
                <div style={{ fontSize: 16, fontWeight: 800, color: '#ffffff' }}>{pick('سجل الحضور المباشر', 'Live Attendance Log')} ({today})</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#a3e635', fontWeight: 700 }}>
                  <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#a3e635', boxShadow: '0 0 6px #a3e635' }} />
                  {pick('مباشر', 'Live')} ({displayRecords.length})
                </div>
              </div>

              <div style={{ position: 'relative', marginBottom: 18 }}>
                <input
                  type="text"
                  placeholder={pick('بحث عن عضو...', 'Search member...')}
                  value={search}
                  onChange={e => setSearch(e.target.value)}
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

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: isAr ? 'right' : 'left' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <th style={{ padding: '8px 12px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>{pick('العضو', 'Member')}</th>
                      <th style={{ padding: '8px 12px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>{pick('وقت الدخول', 'Check-in')}</th>
                      <th style={{ padding: '8px 12px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>{pick('وقت الخروج', 'Check-out')}</th>
                      <th style={{ padding: '8px 12px', fontSize: 11, color: '#60637a', fontWeight: 600, textAlign: isAr ? 'left' : 'right' }}>{pick('الحالة / إجراء', 'Status / Action')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRecords.map((r, idx) => (
                      <tr key={r._id || idx} style={{ borderBottom: idx < filteredRecords.length - 1 ? '1px solid rgba(255, 255, 255, 0.03)' : 'none' }}>
                        <td style={{ padding: '13px 12px', fontSize: 13, fontWeight: 700, color: 'var(--text-heading)' }}>{r.name}</td>
                        <td style={{ padding: '13px 12px', fontSize: 12, color: 'var(--text-muted)' }}>{r.checkInTime}</td>
                        <td style={{ padding: '13px 12px', fontSize: 12, color: 'var(--text-muted)' }}>{r.checkOutTime}</td>
                        <td style={{ padding: '13px 12px', textAlign: isAr ? 'left' : 'right' }}>
                          {r.status === 'inside' ? (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                              <span style={{ color: '#a3e635', fontSize: 12, fontWeight: 700 }}>{pick('داخل الجيم', 'Inside')}</span>
                              <button
                                onClick={() => handleCheckOut(r.memberId)}
                                title={pick('تسجيل خروج', 'Check out')}
                                style={{
                                  background: 'rgba(255,255,255,0.06)',
                                  color: 'var(--text-secondary)',
                                  padding: '4px 8px',
                                  borderRadius: 6,
                                  fontSize: 11,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                }}
                              >
                                <LogOut size={13} />
                                {pick('خروج', 'Out')}
                              </button>
                            </div>
                          ) : (
                            <span style={{ color: '#60637a', fontSize: 12, fontWeight: 700 }}>{pick('غادر', 'Left')}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {filteredRecords.length === 0 && (
                      <tr>
                        <td colSpan={4} style={{ textAlign: 'center', padding: 36, color: 'var(--text-muted)', fontSize: 13 }}>
                          {pick('لا توجد عمليات حضور مسجلة اليوم حتى الآن', 'No attendance records logged today')}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Left Column: Quick Scanner + Manual Check-in */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: 16,
              padding: '24px 22px',
              textAlign: 'center',
            }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-heading)', marginBottom: 4 }}>{pick('تسجيل دخول سريع', 'Quick Check-in')}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 18 }}>{pick('وجّه QR الخاص بالعضو إلى الكاميرا أو الماسح', 'Point member QR pass to camera or scanner')}</div>

              <div
                onClick={() => setShowCamera(true)}
                style={{
                  position: 'relative',
                  width: '100%',
                  height: 165,
                  background: '#090e13',
                  borderRadius: 12,
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 16,
                  overflow: 'hidden',
                  cursor: 'pointer',
                }}
              >
                <div style={{ position: 'absolute', top: 14, right: 14, width: 20, height: 20, borderTop: '2px solid #a3e635', borderRight: '2px solid #a3e635' }} />
                <div style={{ position: 'absolute', top: 14, left: 14, width: 20, height: 20, borderTop: '2px solid #a3e635', borderLeft: '2px solid #a3e635' }} />
                <div style={{ position: 'absolute', bottom: 14, right: 14, width: 20, height: 20, borderBottom: '2px solid #a3e635', borderRight: '2px solid #a3e635' }} />
                <div style={{ position: 'absolute', bottom: 14, left: 14, width: 20, height: 20, borderBottom: '2px solid #a3e635', borderLeft: '2px solid #a3e635' }} />
                <QrCode size={52} style={{ color: '#475569' }} />
              </div>

              <div style={{ marginBottom: 10 }}>
                <input
                  type="text"
                  placeholder={pick('أدخل كود QR أو اضغط Enter...', 'Enter QR token or press Enter...')}
                  value={memberCodeInput}
                  onChange={e => setMemberCodeInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') handleCheckInByCode(memberCodeInput);
                  }}
                  style={{
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 8,
                    padding: '10px 14px',
                    fontSize: 12,
                    color: 'var(--text-heading)',
                    textAlign: 'center',
                  }}
                />
              </div>

              <button
                onClick={() => handleCheckInByCode(memberCodeInput)}
                disabled={!memberCodeInput.trim()}
                style={{
                  width: '100%',
                  background: 'var(--btn-primary-bg)',
                  border: '1px solid var(--btn-primary-border)',
                  color: 'var(--btn-primary-text)',
                  padding: '9px 14px',
                  borderRadius: 8,
                  fontSize: 12,
                  fontWeight: 700,
                  marginBottom: 14,
                }}
              >
                {pick('تسجيل بالكود', 'Check-in by Code')}
              </button>

              {/* Direct Member Select */}
              <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: 14 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8 }}>{pick('أو اختر العضو يدوياً', 'Or select member manually')}</div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <select
                    value={selectedMemberId}
                    onChange={e => setSelectedMemberId(e.target.value)}
                    style={{ flex: 1, background: 'var(--bg-input)', border: '1px solid var(--border-color)', borderRadius: 8, padding: '8px 10px', color: 'var(--text-heading)', fontSize: 12 }}
                  >
                    <option value="">{pick('-- اختر عضواً --', '-- Select member --')}</option>
                    {members.map(m => (
                      <option key={m._id} value={m._id}>{m.name} ({m.phone})</option>
                    ))}
                  </select>
                  <button
                    onClick={handleManualCheckIn}
                    disabled={!selectedMemberId}
                    style={{ background: 'var(--secondary)', color: 'var(--text-main)', border: '1px solid var(--border-color)', padding: '8px 14px', borderRadius: 8, fontSize: 12, fontWeight: 700 }}
                  >
                    {pick('دخول', 'In')}
                  </button>
                </div>
              </div>
            </div>

            {scanError && (
              <div style={{
                background: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                borderRadius: 12,
                padding: '14px 16px',
                color: '#f87171',
                fontSize: 12,
                fontWeight: 700,
                textAlign: 'center',
              }}>
                {scanError}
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
                  ✓ {checkInSuccess.message}
                </div>
                <div style={{ fontSize: 17, fontWeight: 800, color: 'var(--text-heading)', marginBottom: 4 }}>{checkInSuccess.name}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {checkInSuccess.plan} · الساعة {checkInSuccess.time}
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
