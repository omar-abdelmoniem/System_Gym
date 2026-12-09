'use client';
import React, { useState, useMemo } from 'react';
import { useFastQuery } from '../../lib/swr';
import { useLanguage } from '../../context/LanguageContext';
import { translateApiText } from '../../lib/i18n';
import api from '../../lib/axios';
import TopHeader from '../../components/TopHeader';
import { AnimatedNumber, AnimatedStatEqualizer } from '../../components/AnimatedCharts';
import {
  Search,
  ExternalLink,
} from 'lucide-react';

export default function ExpiringSoonPage() {
  const { lang, dir, isAr, pick } = useLanguage();
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'7days' | '48hours' | 'notContacted'>('7days');
  const [currentPage, setCurrentPage] = useState(1);
  const [triggeringBatch, setTriggeringBatch] = useState(false);
  const [batchMessage, setBatchMessage] = useState('');
  const itemsPerPage = 8;

  const { data: res, mutate: mutateExp } = useFastQuery('/subscriptions/expiring-soon?days=7');
  const { data: logsData, mutate: mutateLogs } = useFastQuery('/notifications?limit=200');
  const { data: waStatus } = useFastQuery('/whatsapp/status', { refreshInterval: 30000 });

  const realSubs: any[] = Array.isArray(res?.data) ? res.data : [];
  const notifLogs: any[] = Array.isArray(logsData) ? logsData : [];

  // Map members who received a reminder notification in the last 7 days
  const contactedMemberIds = useMemo(() => {
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const set = new Set<string>();
    notifLogs.forEach((log: any) => {
      if (log.status === 'sent' && new Date(log.createdAt).getTime() >= sevenDaysAgo) {
        const mId = String(log.member?._id || log.member || '');
        if (mId) set.add(mId);
      }
    });
    return set;
  }, [notifLogs]);

  const displayList = useMemo(() => {
    return realSubs.map((s: any) => {
      const hoursLeft = Math.max(0, Math.round((new Date(s.endDate).getTime() - Date.now()) / (1000 * 60 * 60)));
      const diffDays = Math.max(0, Math.ceil(hoursLeft / 24));
      const memberId = String(s.member?._id || s.member || '');
      return {
        _id: s._id,
        memberId,
        name: s.member?.name || pick('عضو غير معروف', 'Unknown Member'),
        phone: s.member?.phone || '',
        plan: translateApiText(s.plan?.name || 'باقة غير محددة', lang),
        remaining:
          diffDays === 0
            ? pick('اليوم', 'Today')
            : diffDays === 1
            ? pick('يوم واحد', '1 day')
            : diffDays === 2
            ? pick('يومان', '2 days')
            : `${diffDays} ${pick('أيام', 'days')}`,
        contacted: contactedMemberIds.has(memberId),
        hoursLeft,
      };
    });
  }, [realSubs, contactedMemberIds, lang, pick]);

  const total7Days = displayList.length;
  const within48h = displayList.filter(i => i.hoursLeft <= 48).length;
  const contactedCount = displayList.filter(i => i.contacted).length;
  const contactedPct = total7Days > 0 ? Math.round((contactedCount / total7Days) * 100) : 0;

  const filtered = useMemo(() => {
    return displayList.filter(item => {
      const q = search.trim().toLowerCase();
      const matchSearch = !q || item.name.toLowerCase().includes(q) || item.phone.includes(q);
      let matchFilter = true;
      if (filterType === '48hours') matchFilter = item.hoursLeft <= 48;
      else if (filterType === 'notContacted') matchFilter = !item.contacted;
      return matchSearch && matchFilter;
    });
  }, [displayList, search, filterType]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
  const paginated = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  const startIdx = filtered.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const endIdx = Math.min(currentPage * itemsPerPage, filtered.length);

  const handleSendWhatsApp = (item: any) => {
    if (!item.phone) return;
    const cleanPhone = item.phone.startsWith('0') ? '2' + item.phone : item.phone;
    const text = encodeURIComponent(
      `مرحباً ${item.name}، نود تذكيرك بأن اشتراكك في الجيم (${item.plan}) يوشك على الانتهاء خلال ${item.remaining}. يسعدنا تجديد اشتراكك للاستمرار في تحقيق أهدافك! 💪`
    );
    window.open(`https://wa.me/${cleanPhone}?text=${text}`, '_blank');
  };

  const handleSendBatchWhatsApp = async () => {
    setTriggeringBatch(true);
    setBatchMessage('');
    try {
      await api.post('/notifications/trigger');
      setBatchMessage('✅ تم إرسال التذكيرات عبر الواتساب وتحديث السجل بنجاح');
      mutateExp();
      mutateLogs();
      setTimeout(() => setBatchMessage(''), 4000);
    } catch (err: any) {
      setBatchMessage('❌ ' + (err.response?.data?.message || 'تعذر تشغيل التذكير الجماعي'));
    } finally {
      setTriggeringBatch(false);
    }
  };

  const handleExportExcel = () => {
    if (filtered.length === 0) return;
    const rows = filtered.map(i => ({
      العضو: i.name,
      الهاتف: i.phone,
      الباقة: i.plan,
      المتبقي: i.remaining,
      المتابعة: i.contacted ? 'تم التواصل' : 'بانتظار التواصل',
    }));
    const csv = [Object.keys(rows[0]).join(','), ...rows.map(r => Object.values(r).join(','))].join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'expiring-soon.csv';
    a.click();
  };

  const isWaConnected = Boolean(waStatus?.connected);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-dark)', color: 'var(--text-main)', direction: dir }}>
      <TopHeader title={pick('تنتهي قريباً', 'Expiring Soon')} />

      <main style={{ padding: '28px 36px 40px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28, flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-heading)' }}>
              {pick('متابعة التجديدات القريبة', 'Upcoming Membership Renewals')}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
              {pick('تواصل مع الأعضاء قبل انتهاء اشتراكاتهم وحافظ على استمراريتهم.', 'Reach out to members before their plan expires.')}
            </div>
          </div>

          <button
            onClick={handleSendBatchWhatsApp}
            disabled={triggeringBatch}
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
            {triggeringBatch ? pick('جاري الإرسال...', 'Sending...') : pick('إرسال تذكير جماعي', 'Send Batch Reminders')}
          </button>
        </div>

        {batchMessage && (
          <div style={{
            padding: '12px 18px',
            borderRadius: 10,
            marginBottom: 20,
            fontSize: 13,
            fontWeight: 700,
            textAlign: 'center',
            background: batchMessage.startsWith('✅') ? 'rgba(34,197,94,0.14)' : 'rgba(239,68,68,0.14)',
            color: batchMessage.startsWith('✅') ? '#4ade80' : '#f87171',
            border: `1px solid ${batchMessage.startsWith('✅') ? 'rgba(34,197,94,0.3)' : 'rgba(239,68,68,0.3)'}`,
          }}>
            {batchMessage}
          </div>
        )}

        {/* 3 Dynamic KPI Cards */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 16,
          marginBottom: 24,
        }}>
          <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: '22px 24px', textAlign: isAr ? 'right' : 'left' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 12 }}>{pick('تنتهي خلال 7 أيام', 'Expiring in 7 Days')}</div>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-heading)', lineHeight: 1 }}><AnimatedNumber value={total7Days} /></div>
              <AnimatedStatEqualizer color="#f59e0b" bars={5} height={24} />
            </div>
            <div style={{ fontSize: 11, color: '#f59e0b', fontWeight: 700, marginTop: 12 }}>{pick('أعضاء بحاجة إلى متابعة', 'members need follow-up')}</div>
          </div>

          <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: '22px 24px', textAlign: isAr ? 'right' : 'left', animationDelay: '70ms' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 12 }}>{pick('تنتهي خلال 48 ساعة', 'Within 48 Hours')}</div>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-heading)', lineHeight: 1 }}><AnimatedNumber value={within48h} /></div>
              <AnimatedStatEqualizer color="#ef4444" bars={5} height={24} />
            </div>
            <div style={{ fontSize: 11, color: '#ef4444', fontWeight: 700, marginTop: 12 }}>{pick('أولوية للتواصل اليوم', 'urgent follow-up today')}</div>
          </div>

          <div className="card-animate-in" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, padding: '22px 24px', textAlign: isAr ? 'right' : 'left', animationDelay: '140ms' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 12 }}>{pick('تم التواصل معهم', 'Contacted')}</div>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-heading)', lineHeight: 1 }}><AnimatedNumber value={contactedCount} /></div>
              <AnimatedStatEqualizer color="#a3e635" bars={5} height={24} />
            </div>
            <div style={{ fontSize: 11, color: '#a3e635', fontWeight: 700, marginTop: 12 }}>{contactedPct}% {pick('من قائمة التجديد', 'of renewal list')}</div>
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
            <button
              onClick={() => { setFilterType('7days'); setCurrentPage(1); }}
              style={{
                background: filterType === '7days' ? 'var(--bg-card-hover)' : 'transparent',
                color: filterType === '7days' ? '#ffffff' : 'var(--text-muted)',
                borderRadius: 8,
                padding: '6px 14px',
                fontSize: 12,
                fontWeight: filterType === '7days' ? 700 : 500,
              }}
            >
              {pick('خلال 7 أيام', '7 Days')} ({total7Days})
            </button>

            <button
              onClick={() => { setFilterType('48hours'); setCurrentPage(1); }}
              style={{
                background: filterType === '48hours' ? 'var(--bg-card-hover)' : 'transparent',
                color: filterType === '48hours' ? '#ffffff' : 'var(--text-muted)',
                borderRadius: 8,
                padding: '6px 14px',
                fontSize: 12,
                fontWeight: filterType === '48hours' ? 700 : 500,
              }}
            >
              {pick('خلال 48 ساعة', '48 Hours')} ({within48h})
            </button>

            <button
              onClick={() => { setFilterType('notContacted'); setCurrentPage(1); }}
              style={{
                background: filterType === 'notContacted' ? 'var(--bg-card-hover)' : 'transparent',
                color: filterType === 'notContacted' ? '#ffffff' : 'var(--text-muted)',
                borderRadius: 8,
                padding: '6px 14px',
                fontSize: 12,
                fontWeight: filterType === 'notContacted' ? 700 : 500,
              }}
            >
              {pick('لم يتم التواصل', 'Not Contacted')} ({total7Days - contactedCount})
            </button>
          </div>

          <div style={{ position: 'relative', width: 260 }}>
            <input
              type="text"
              placeholder={pick('بحث بالاسم أو رقم الهاتف...', 'Search name or phone...')}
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
            <div style={{ fontSize: 16, fontWeight: 800, color: '#ffffff' }}>{pick('قائمة التجديدات', 'Renewal Queue')}</div>
            <button onClick={handleExportExcel} style={{ background: 'transparent', color: 'var(--text-muted)', fontSize: 12, fontWeight: 600 }}>
              {pick('تصدير Excel ↓', 'Export CSV ↓')}
            </button>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: isAr ? 'right' : 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>{pick('العضو', 'Member')}</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>{pick('رقم الهاتف', 'Phone')}</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>{pick('الباقة', 'Plan')}</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600 }}>{pick('المتبقي', 'Remaining')}</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600, textAlign: 'center' }}>{pick('المتابعة', 'Follow-up')}</th>
                  <th style={{ padding: '10px 14px', fontSize: 11, color: '#60637a', fontWeight: 600, textAlign: isAr ? 'left' : 'right' }}>{pick('الإجراءات', 'Actions')}</th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((item, idx) => (
                  <tr
                    key={item._id}
                    style={{ borderBottom: idx < paginated.length - 1 ? '1px solid rgba(255, 255, 255, 0.03)' : 'none' }}
                  >
                    <td style={{ padding: '16px 14px', fontSize: 13, fontWeight: 700, color: 'var(--text-heading)' }}>{item.name}</td>
                    <td style={{ padding: '16px 14px', fontSize: 12, color: 'var(--text-muted)', fontFamily: 'Inter, sans-serif' }}>{item.phone || '—'}</td>
                    <td style={{ padding: '16px 14px', fontSize: 12, color: 'var(--text-muted)' }}>{item.plan}</td>
                    <td style={{ padding: '16px 14px', fontSize: 12, color: item.hoursLeft <= 48 ? '#ef4444' : 'var(--text-muted)', fontWeight: 700 }}>{item.remaining}</td>
                    <td style={{ padding: '16px 14px', textAlign: 'center' }}>
                      {item.contacted ? (
                        <span style={{ background: 'rgba(163, 230, 53, 0.12)', color: '#a3e635', border: '1px solid rgba(163, 230, 53, 0.28)', borderRadius: 6, padding: '3px 14px', fontSize: 11, fontWeight: 700, display: 'inline-block' }}>
                          {pick('تم التواصل', 'Contacted')}
                        </span>
                      ) : (
                        <span style={{ background: '#3b2e18', color: '#f59e0b', border: '1px solid rgba(245, 158, 11, 0.3)', borderRadius: 6, padding: '3px 14px', fontSize: 11, fontWeight: 700, display: 'inline-block' }}>
                          {pick('بانتظار التواصل', 'Pending')}
                        </span>
                      )}
                    </td>
                    <td style={{ padding: '16px 14px', textAlign: isAr ? 'left' : 'right' }}>
                      <button
                        onClick={() => handleSendWhatsApp(item)}
                        disabled={!item.phone}
                        style={{
                          background: 'transparent',
                          color: '#a3e635',
                          fontSize: 12,
                          fontWeight: 600,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                        }}
                      >
                        <ExternalLink size={14} />
                        {pick('واتساب', 'WhatsApp')}
                      </button>
                    </td>
                  </tr>
                ))}
                {paginated.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: 36, color: 'var(--text-muted)', fontSize: 13 }}>
                      {pick('لا توجد اشتراكات تنتهي خلال هذه الفترة', 'No subscriptions expiring in this window')}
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
              {pick(`عرض ${startIdx}-${endIdx} من ${filtered.length} سجل`, `Showing ${startIdx}-${endIdx} of ${filtered.length}`)}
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

        <div style={{
          background: 'var(--bg-sidebar)',
          border: '1px solid var(--border-color)',
          borderRadius: 12,
          padding: '12px 20px',
          textAlign: 'center',
          fontSize: 11,
          color: '#55586d',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
        }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: isWaConnected ? '#a3e635' : '#f59e0b', display: 'inline-block' }} />
          {isWaConnected
            ? pick('واتساب متصل – سيتم إرسال التذكيرات تلقائياً باستخدام القالب المعتمد للتجديد.', 'WhatsApp connected – automated renewal reminders are active.')
            : pick('واتساب غير متصل حالياً – يمكنك فتح المحادثة يدوياً عبر زر "واتساب" في الجدول.', 'WhatsApp not connected – use the WhatsApp button in the table to open chat.')}
        </div>
      </main>
    </div>
  );
}
