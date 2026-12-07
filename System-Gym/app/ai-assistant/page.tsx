'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import api from '../../lib/axios';
import { useAuth } from '../../context/AuthContext';
import TopHeader from '../../components/TopHeader';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import {
  SparklesIcon,
  PaperAirplaneIcon,
  ExclamationTriangleIcon,
  ClockIcon,
  ArrowPathIcon,
  TrashIcon,
  FireIcon,
  CalendarDaysIcon,
  ShieldExclamationIcon,
  MagnifyingGlassIcon,
} from '@heroicons/react/24/outline';

// ── Types ─────────────────────────────────────────────────────
interface ToolUsageMeta {
  tool: string;
  durationMs: number;
  success: boolean;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  toolsUsed?: ToolUsageMeta[];
  isError?: boolean;
}

interface ChurnMember {
  memberId: string;
  name: string;
  shiftType: string;
  planName: string;
  riskLevel: 'low' | 'medium' | 'high';
  score: number;
  reason: string;
  reasons: string[];
  lastVisit: string | null;
  daysSinceLastVisit: number | null;
  visitsLast7Days: number;
  avgWeeklyVisitsPrev4Weeks: number;
  daysUntilExpiry: number;
  renewalsCount: number;
}

interface ChurnData {
  summary: {
    totalActiveMembers: number;
    highRiskCount: number;
    mediumRiskCount: number;
    lowRiskCount: number;
    modelType: string;
    generatedAt: string;
  };
  members: ChurnMember[];
}

interface PeakSlot {
  dayOfWeek: number;
  dayName: string;
  hour: number;
  hourLabel: string;
  totalVisits: number;
  avgVisits: number;
}

interface HourlyItem {
  hour: number;
  hourLabel: string;
  totalVisits: number;
  avgVisitsPerDay: number;
}

interface ForecastItem {
  date: string;
  dayName: string;
  predictedVisits: number;
  historicalSamples: number;
  method: string;
}

interface PeakHoursData {
  period: {
    from: string;
    to: string;
    lookbackDays: number;
    totalAnalyzedVisits: number;
    operatingHours: { startHour: number; endHour: number };
  };
  hourlySummary: HourlyItem[];
  heatmap: PeakSlot[];
  busiestSlots: PeakSlot[];
  quietestSlots: PeakSlot[];
  forecast: ForecastItem[];
}

// ── Constants & Helpers ───────────────────────────────────────
const SUGGESTED_QUESTIONS = [
  'ايه أكتر منتج اتباع الشهر ده؟',
  'كام عضو اشتراكه هينتهي الأسبوع الجاي؟',
  'قارن إيرادات الشهر ده بالشهر اللي فات',
  'إحصائيات الحضور في آخر 7 أيام',
  'كام عضو جديد اشترك الشهر ده؟',
];

const TOOL_LABELS_AR: Record<string, string> = {
  getSalesSummary: 'ملخص المبيعات',
  getTopProducts: 'المنتجات الأكثر مبيعاً',
  getAttendanceStats: 'إحصائيات الحضور',
  getExpiringSubscriptions: 'الاشتراكات المنتهية قريباً',
  getNewMembers: 'الأعضاء الجدد',
  getRevenueComparison: 'مقارنة الإيرادات',
};

const RISK_STYLE: Record<'high' | 'medium' | 'low', { label: string; color: string; bg: string; border: string }> = {
  high: {
    label: 'خطورة عالية',
    color: '#f87171',
    bg: 'rgba(239, 68, 68, 0.14)',
    border: 'rgba(239, 68, 68, 0.35)',
  },
  medium: {
    label: 'خطورة متوسطة',
    color: '#fbbf24',
    bg: 'rgba(245, 158, 11, 0.14)',
    border: 'rgba(245, 158, 11, 0.35)',
  },
  low: {
    label: 'خطورة منخفضة',
    color: '#4ade80',
    bg: 'rgba(34, 197, 94, 0.14)',
    border: 'rgba(34, 197, 94, 0.35)',
  },
};

const CARD_STYLE: React.CSSProperties = {
  background: 'var(--bg-card)',
  border: '1px solid var(--border-color)',
  borderRadius: 16,
  padding: 22,
};

const CustomBarTooltip = ({ active, payload }: any) => {
  if (!active || !payload || !payload.length) return null;
  const item: HourlyItem = payload[0].payload;
  return (
    <div
      style={{
        background: 'var(--bg-card-hover)',
        border: '1px solid rgba(99, 102, 241, 0.4)',
        borderRadius: 10,
        padding: '10px 14px',
        direction: 'rtl',
        color: 'var(--text-main)',
        fontSize: 12,
        boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
      }}
    >
      <div style={{ fontWeight: 700, color: 'var(--accent-purple)', marginBottom: 4 }}>الساعة {item.hourLabel}</div>
      <div>إجمالي الزيارات: <strong>{item.totalVisits}</strong></div>
      <div>متوسط يومي: <strong>{item.avgVisitsPerDay} زيارة</strong></div>
    </div>
  );
};

// ── Main Page Component ───────────────────────────────────────
export default function AiAssistantPage() {
  const { cashier } = useAuth();
  const isAdmin = cashier?.role === 'admin';

  // Chat state (stored in component state)
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'أهلاً بيك في المساعد الذكي! اسألني أي سؤال عن مبيعات الجيم، الاشتراكات، الحضور، أو الإيرادات وهجيبلك الأرقام الحقيقية فوراً.',
      timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [questionInput, setQuestionInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Churn Risk state
  const [churnData, setChurnData] = useState<ChurnData | null>(null);
  const [churnLoading, setChurnLoading] = useState(true);
  const [churnError, setChurnError] = useState<string | null>(null);
  const [riskFilter, setRiskFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [churnSearch, setChurnSearch] = useState('');

  // Peak Hours state
  const [peakData, setPeakData] = useState<PeakHoursData | null>(null);
  const [peakLoading, setPeakLoading] = useState(true);
  const [peakError, setPeakError] = useState<string | null>(null);
  const [lookbackDays, setLookbackDays] = useState<number>(60);
  const [peakChartTab, setPeakChartTab] = useState<'bar' | 'heatmap'>('bar');

  // Auto-scroll chat to latest message
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, chatLoading]);

  // Fetch Churn Risk
  const fetchChurnRisk = async () => {
    try {
      setChurnLoading(true);
      setChurnError(null);
      const { data } = await api.get('/ai/churn-risk');
      setChurnData(data?.data || null);
    } catch (err: any) {
      setChurnError(err?.response?.data?.message || 'تعذر تحميل قائمة مخاطر عدم التجديد');
    } finally {
      setChurnLoading(false);
    }
  };

  // Fetch Peak Hours
  const fetchPeakHours = async (days: number) => {
    try {
      setPeakLoading(true);
      setPeakError(null);
      const { data } = await api.get('/ai/peak-hours', { params: { days } });
      setPeakData(data?.data || null);
    } catch (err: any) {
      setPeakError(err?.response?.data?.message || 'تعذر تحميل تحليل ساعات الذروة');
    } finally {
      setPeakLoading(false);
    }
  };

  useEffect(() => {
    fetchChurnRisk();
  }, []);

  useEffect(() => {
    fetchPeakHours(lookbackDays);
  }, [lookbackDays]);

  // Send question to /api/ai/ask
  const handleSendQuestion = async (overrideText?: string) => {
    const q = (overrideText ?? questionInput).trim();
    if (!q || chatLoading || !isAdmin) return;

    const nowTime = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: q,
      timestamp: nowTime,
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!overrideText) setQuestionInput('');
    setChatError(null);
    setChatLoading(true);

    try {
      const { data } = await api.post('/ai/ask', { question: q });
      const payload = data?.data;
      const aiMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: payload?.answer || 'لم أتمكن من الحصول على إجابة.',
        timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
        toolsUsed: payload?.toolsUsed || [],
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err: any) {
      const errMsg =
        err?.response?.data?.message || 'حصل خطأ أثناء التواصل مع المساعد الذكي، تأكد من إعداد السيرفر.';
      setChatError(errMsg);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: errMsg,
          timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
          isError: true,
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendQuestion();
    }
  };

  // Filtered churn list
  const filteredChurnMembers = useMemo(() => {
    const list = churnData?.members || [];
    return list.filter((m) => {
      if (riskFilter !== 'all' && m.riskLevel !== riskFilter) return false;
      if (churnSearch.trim()) {
        const q = churnSearch.trim().toLowerCase();
        return m.name.toLowerCase().includes(q) || m.planName.toLowerCase().includes(q);
      }
      return true;
    });
  }, [churnData, riskFilter, churnSearch]);

  // Max hourly value for color scaling
  const maxHourlyVisits = useMemo(() => {
    const arr = peakData?.hourlySummary || [];
    return Math.max(1, ...arr.map((h) => h.totalVisits));
  }, [peakData]);

  // Group heatmap by weekday for grid rendering
  const heatmapGrid = useMemo(() => {
    if (!peakData?.heatmap?.length) return { days: [] as string[], hours: [] as { hour: number; hourLabel: string }[], lookup: new Map<string, PeakSlot>(), maxCount: 1 };
    const daySet: string[] = [];
    const hourMap = new Map<number, string>();
    const lookup = new Map<string, PeakSlot>();
    let maxCount = 1;

    for (const slot of peakData.heatmap) {
      if (!daySet.includes(slot.dayName)) daySet.push(slot.dayName);
      if (!hourMap.has(slot.hour)) hourMap.set(slot.hour, slot.hourLabel);
      lookup.set(`${slot.dayName}-${slot.hour}`, slot);
      if (slot.totalVisits > maxCount) maxCount = slot.totalVisits;
    }

    const hours = Array.from(hourMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([hour, hourLabel]) => ({ hour, hourLabel }));

    return { days: daySet, hours, lookup, maxCount };
  }, [peakData]);

  const topPeakSlot = peakData?.busiestSlots?.[0];
  const tomorrowForecast = peakData?.forecast?.[0];

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-dark)', color: 'var(--text-main)', direction: 'rtl' }}>
      <TopHeader title="المساعد الذكي والتحليلات" />

      <div style={{ padding: '24px 36px 44px', maxWidth: 1460, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 24 }}>
        {/* ── Summary KPI Strip ── */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 16,
          }}
        >
          <div style={{ ...CARD_STYLE, borderRight: '3px solid #ef4444' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>خطورة عدم تجديد عالية</div>
            <div style={{ fontSize: 28, fontWeight: 800, color: '#f87171' }}>
              {churnLoading ? '...' : churnData?.summary.highRiskCount ?? 0}
              <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-muted)', marginRight: 6 }}>عضو</span>
            </div>
          </div>

          <div style={{ ...CARD_STYLE, borderRight: '3px solid #f59e0b' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>خطورة متوسطة (تحتاج متابعة)</div>
            <div style={{ fontSize: 28, fontWeight: 800, color: '#fbbf24' }}>
              {churnLoading ? '...' : churnData?.summary.mediumRiskCount ?? 0}
              <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-muted)', marginRight: 6 }}>عضو</span>
            </div>
          </div>

          <div style={{ ...CARD_STYLE, borderRight: '3px solid var(--accent-purple)' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>أكثر وقت ذروة ازدحاماً</div>
            <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--accent-purple)' }}>
              {peakLoading ? '...' : topPeakSlot ? `${topPeakSlot.dayName} · ${topPeakSlot.hourLabel}` : 'لا توجد بيانات'}
            </div>
            {topPeakSlot && (
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                بمتوسط {topPeakSlot.avgVisits} زيارة/أسبوع
              </div>
            )}
          </div>

          <div style={{ ...CARD_STYLE, borderRight: '3px solid #00d4ff' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>توقعات حضور الغد</div>
            <div style={{ fontSize: 28, fontWeight: 800, color: '#00d4ff' }}>
              {peakLoading ? '...' : tomorrowForecast?.predictedVisits ?? 0}
              <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-muted)', marginRight: 6 }}>
                زيارة ({tomorrowForecast?.dayName || ''})
              </span>
            </div>
          </div>
        </div>

        {/* ── Section 1: Natural-Language AI Reports Chat ── */}
        <section style={CARD_STYLE}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 10,
                  background: 'linear-gradient(135deg, #27272a, #3f3f46)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <SparklesIcon style={{ width: 20, height: 20, color: '#fff' }} />
              </div>
              <div>
                <h2 style={{ fontSize: 17, fontWeight: 800, margin: 0 }}>مساعد التقارير الذكي</h2>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: 0 }}>
                  اسأل بالعربي أو الإنجليزي عن المبيعات، الأعضاء، الاشتراكات، والحضور
                </p>
              </div>
            </div>

            <button
              onClick={() =>
                setMessages([
                  {
                    id: 'welcome-reset',
                    role: 'assistant',
                    content: 'تم مسح المحادثة. اسألني أي سؤال جديد عن بيانات الجيم!',
                    timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
                  },
                ])
              }
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                background: 'var(--bg-card-hover)',
                color: 'var(--text-secondary)',
                padding: '7px 14px',
                borderRadius: 8,
                border: '1px solid var(--border-color)',
              }}
            >
              <TrashIcon style={{ width: 15, height: 15 }} />
              مسح المحادثة
            </button>
          </div>

          {!isAdmin && (
            <div
              style={{
                background: 'rgba(245, 158, 11, 0.1)',
                border: '1px solid rgba(245, 158, 11, 0.3)',
                borderRadius: 10,
                padding: '12px 16px',
                marginBottom: 14,
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                fontSize: 13,
                color: '#fbbf24',
              }}
            >
              <ShieldExclamationIcon style={{ width: 20, height: 20, flexShrink: 0 }} />
              <span>محادثة التقارير بالذكاء الاصطناعي مخصصة لحساب الأدمن / المالك فقط.</span>
            </div>
          )}

          {/* Quick Suggested Prompts */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                disabled={!isAdmin || chatLoading}
                onClick={() => handleSendQuestion(q)}
                style={{
                  background: 'var(--bg-card-hover)',
                  color: 'var(--text-secondary)',
                  border: '1px solid rgba(255, 255, 255, 0.09)',
                  borderRadius: 20,
                  padding: '6px 13px',
                  fontSize: 12,
                  fontWeight: 500,
                }}
              >
                {q}
              </button>
            ))}
          </div>

          {/* Chat Message History */}
          <div
            style={{
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-color)',
              borderRadius: 12,
              padding: 16,
              height: 330,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              marginBottom: 14,
            }}
          >
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: isUser ? 'flex-start' : 'flex-end',
                  }}
                >
                  <div
                    style={{
                      maxWidth: '82%',
                      padding: '11px 15px',
                      borderRadius: 12,
                      background: isUser
                        ? 'var(--btn-primary-bg)'
                        : msg.isError
                        ? 'rgba(239, 68, 68, 0.14)'
                        : 'var(--bg-input)',
                      border: msg.isError
                        ? '1px solid rgba(239, 68, 68, 0.35)'
                        : isUser
                        ? 'none'
                        : '1px solid var(--border-color)',
                      color: msg.isError ? '#fca5a5' : isUser ? 'var(--btn-primary-text)' : 'var(--text-main)',
                      fontSize: 13.5,
                      lineHeight: 1.75,
                      whiteSpace: 'pre-wrap',
                    }}
                  >
                    {msg.content}

                    {msg.toolsUsed && msg.toolsUsed.length > 0 && (
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: 6,
                          marginTop: 8,
                          paddingTop: 8,
                          borderTop: '1px solid var(--border-color)',
                        }}
                      >
                        {msg.toolsUsed.map((t, idx) => (
                          <span
                            key={`${msg.id}-t-${idx}`}
                            style={{
                              fontSize: 10.5,
                              padding: '2px 8px',
                              borderRadius: 6,
                              background: 'rgba(255, 255, 255, 0.09)',
                              color: 'var(--text-secondary)',
                            }}
                          >
                            {TOOL_LABELS_AR[t.tool] || t.tool} ({t.durationMs}ms)
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <span style={{ fontSize: 10.5, color: '#6b7280', marginTop: 4, paddingInline: 4 }}>
                    {isUser ? 'أنت' : 'المساعد الذكي'} · {msg.timestamp}
                  </span>
                </div>
              );
            })}

            {chatLoading && (
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <div
                  style={{
                    background: 'var(--bg-input)',
                    border: '1px solid rgba(99, 102, 241, 0.3)',
                    borderRadius: 12,
                    padding: '10px 16px',
                    fontSize: 13,
                    color: 'var(--text-secondary)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <ArrowPathIcon style={{ width: 16, height: 16, animation: 'spinRing 1s linear infinite' }} />
                  جاري قراءة التقارير وتحليل البيانات...
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {chatError && (
            <div style={{ fontSize: 12, color: '#f87171', marginBottom: 10 }}>
              ⚠ {chatError}
            </div>
          )}

          {/* Input Box */}
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
            <textarea
              rows={2}
              value={questionInput}
              onChange={(e) => setQuestionInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={!isAdmin || chatLoading}
              placeholder={
                isAdmin
                  ? 'اكتب سؤالك هنا... مثلاً: إجمالي المبيعات الشهر ده كام؟'
                  : 'هذه الميزة متاحة للأدمن فقط'
              }
              style={{
                flex: 1,
                background: 'var(--bg-input)',
                border: '1px solid var(--border-color)',
                borderRadius: 12,
                padding: '10px 14px',
                color: 'var(--text-main)',
                fontFamily: 'Cairo, sans-serif',
                fontSize: 13.5,
                resize: 'none',
                outline: 'none',
              }}
            />
            <button
              onClick={() => handleSendQuestion()}
              disabled={!isAdmin || chatLoading || !questionInput.trim()}
              style={{
                background: 'var(--btn-primary-bg)',
                border: '1px solid var(--btn-primary-border)',
                color: 'var(--btn-primary-text)',
                padding: '12px 20px',
                borderRadius: 12,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                height: 52,
              }}
            >
              <PaperAirplaneIcon style={{ width: 18, height: 18, transform: 'rotate(180deg)' }} />
              إرسال
            </button>
          </div>
        </section>

        {/* ── Section 2: Peak Hours Analysis & 7-Day Forecast ── */}
        <section style={CARD_STYLE}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <ClockIcon style={{ width: 22, height: 22, color: '#00d4ff' }} />
              <div>
                <h2 style={{ fontSize: 17, fontWeight: 800, margin: 0 }}>تحليل ساعات الذروة وتوقعات الحضور</h2>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: 0 }}>
                  توزيع الحضور حسب اليوم والساعة + توقعات الأيام الـ 7 القادمة
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', background: 'var(--bg-subtle)', borderRadius: 10, padding: 3, border: '1px solid var(--border-color)' }}>
                <button
                  onClick={() => setPeakChartTab('bar')}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 8,
                    background: peakChartTab === 'bar' ? 'var(--btn-primary-bg)' : 'transparent',
                    color: peakChartTab === 'bar' ? 'var(--btn-primary-text)' : 'var(--text-muted)',
                    fontSize: 12,
                  }}
                >
                  رسم بياني بالساعات
                </button>
                <button
                  onClick={() => setPeakChartTab('heatmap')}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 8,
                    background: peakChartTab === 'heatmap' ? 'var(--btn-primary-bg)' : 'transparent',
                    color: peakChartTab === 'heatmap' ? 'var(--btn-primary-text)' : 'var(--text-muted)',
                    fontSize: 12,
                  }}
                >
                  خريطة حرارية للأسبوع
                </button>
              </div>

              <select
                value={lookbackDays}
                onChange={(e) => setLookbackDays(Number(e.target.value))}
                style={{
                  background: 'var(--bg-input)',
                  color: 'var(--text-main)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 8,
                  padding: '7px 12px',
                  fontFamily: 'Cairo, sans-serif',
                  fontSize: 12,
                }}
              >
                <option value={14}>آخر 14 يوم</option>
                <option value={30}>آخر 30 يوم</option>
                <option value={60}>آخر 60 يوم</option>
                <option value={90}>آخر 90 يوم</option>
              </select>
            </div>
          </div>

          {peakLoading ? (
            <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)' }}>جاري تحليل أوقات الذروة...</div>
          ) : peakError ? (
            <div style={{ padding: 24, textAlign: 'center', color: '#f87171' }}>{peakError}</div>
          ) : (
            <>
              {/* Chart or Heatmap */}
              {peakChartTab === 'bar' ? (
                <div style={{ width: '100%', height: 290, direction: 'ltr', marginBottom: 20 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={peakData?.hourlySummary || []} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                      <XAxis
                        dataKey="hourLabel"
                        stroke="#8c90a4"
                        tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                        axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
                      />
                      <YAxis
                        stroke="#8c90a4"
                        tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                        axisLine={false}
                        allowDecimals={false}
                      />
                      <Tooltip content={<CustomBarTooltip />} cursor={{ fill: 'rgba(255, 255, 255, 0.04)' }} />
                      <Bar dataKey="totalVisits" radius={[6, 6, 0, 0]} maxBarSize={36}>
                        {(peakData?.hourlySummary || []).map((entry) => {
                          const ratio = entry.totalVisits / maxHourlyVisits;
                          const color =
                            ratio >= 0.75 ? '#ef4444' : ratio >= 0.45 ? 'var(--accent-purple)' : '#00d4ff';
                          return <Cell key={`cell-${entry.hour}`} fill={color} />;
                        })}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div style={{ overflowX: 'auto', marginBottom: 20 }}>
                  <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 4, fontSize: 11 }}>
                    <thead>
                      <tr>
                        <th style={{ textAlign: 'right', padding: '6px 8px', color: 'var(--text-muted)', minWidth: 70 }}>اليوم / الساعة</th>
                        {heatmapGrid.hours.map((h) => (
                          <th key={h.hour} style={{ padding: '4px 6px', color: 'var(--text-muted)', fontWeight: 600, minWidth: 44 }}>
                            {h.hourLabel}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {heatmapGrid.days.map((dayName) => (
                        <tr key={dayName}>
                          <td style={{ fontWeight: 700, color: 'var(--text-secondary)', padding: '6px 8px' }}>{dayName}</td>
                          {heatmapGrid.hours.map((h) => {
                            const slot = heatmapGrid.lookup.get(`${dayName}-${h.hour}`);
                            const count = slot?.totalVisits || 0;
                            const intensity = count / heatmapGrid.maxCount;
                            const bg =
                              count === 0
                                ? '#11121c'
                                : intensity >= 0.75
                                ? 'rgba(239, 68, 68, 0.75)'
                                : intensity >= 0.5
                                ? 'rgba(99, 102, 241, 0.75)'
                                : intensity >= 0.25
                                ? 'rgba(99, 102, 241, 0.4)'
                                : 'rgba(0, 212, 255, 0.22)';
                            return (
                              <td
                                key={`${dayName}-${h.hour}`}
                                title={`${dayName} ${h.hourLabel}: ${count} زيارة`}
                                style={{
                                  textAlign: 'center',
                                  padding: '8px 4px',
                                  borderRadius: 6,
                                  background: bg,
                                  color: count > 0 ? '#fff' : '#4b5563',
                                  fontWeight: count > 0 ? 700 : 400,
                                }}
                              >
                                {count}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Busiest, Quietest & 7-Day Moving Average Forecast */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                  gap: 16,
                }}
              >
                {/* Busiest */}
                <div style={{ background: 'var(--bg-subtle)', borderRadius: 12, padding: 16, border: '1px solid rgba(239,68,68,0.2)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, color: '#f87171', fontWeight: 700, fontSize: 13.5 }}>
                    <FireIcon style={{ width: 18, height: 18 }} />
                    أكثر الفترات ازدحاماً
                  </div>
                  {(peakData?.busiestSlots || []).length === 0 ? (
                    <div style={{ fontSize: 12, color: '#6b7280' }}>لا توجد بيانات كافية بعد</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {peakData?.busiestSlots.map((slot, i) => (
                        <div key={`b-${i}`} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                          <span>{slot.dayName} · {slot.hourLabel}</span>
                          <span style={{ color: '#fca5a5', fontWeight: 700 }}>{slot.totalVisits} زيارة</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Quietest */}
                <div style={{ background: 'var(--bg-subtle)', borderRadius: 12, padding: 16, border: '1px solid rgba(34,197,94,0.2)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, color: '#4ade80', fontWeight: 700, fontSize: 13.5 }}>
                    <ClockIcon style={{ width: 18, height: 18 }} />
                    أهدأ فترات التشغيل
                  </div>
                  {(peakData?.quietestSlots || []).length === 0 ? (
                    <div style={{ fontSize: 12, color: '#6b7280' }}>لا توجد بيانات كافية بعد</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {peakData?.quietestSlots.map((slot, i) => (
                        <div key={`q-${i}`} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                          <span>{slot.dayName} · {slot.hourLabel}</span>
                          <span style={{ color: '#86efac', fontWeight: 700 }}>{slot.totalVisits} زيارة</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 7-Day Forecast */}
                <div style={{ background: 'var(--bg-subtle)', borderRadius: 12, padding: 16, border: '1px solid rgba(0,212,255,0.2)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, color: '#00d4ff', fontWeight: 700, fontSize: 13.5 }}>
                    <CalendarDaysIcon style={{ width: 18, height: 18 }} />
                    توقعات الـ 7 أيام القادمة
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                    {(peakData?.forecast || []).map((day) => (
                      <div key={day.date} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                        <span>
                          {day.dayName}{' '}
                          <span style={{ color: '#6b7280', fontSize: 11 }}>({day.date})</span>
                        </span>
                        <span style={{ color: '#67e8f9', fontWeight: 700 }}>{day.predictedVisits} زيارة متوقعة</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </section>

        {/* ── Section 3: Churn Risk Members Table ── */}
        <section style={CARD_STYLE}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <ExclamationTriangleIcon style={{ width: 22, height: 22, color: '#f59e0b' }} />
              <div>
                <h2 style={{ fontSize: 17, fontWeight: 800, margin: 0 }}>الأعضاء المعرضون لعدم التجديد (Churn Risk)</h2>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: 0 }}>
                  ترتيب تلقائي للأعضاء النشطين حسب انقطاع الحضور، قرب الانتهاء، وتاريخ التجديد
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ position: 'relative' }}>
                <MagnifyingGlassIcon
                  style={{ width: 15, height: 15, color: 'var(--text-muted)', position: 'absolute', right: 10, top: 10 }}
                />
                <input
                  type="text"
                  value={churnSearch}
                  onChange={(e) => setChurnSearch(e.target.value)}
                  placeholder="بحث باسم العضو أو الباقة..."
                  style={{
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 8,
                    padding: '7px 32px 7px 12px',
                    color: 'var(--text-main)',
                    fontFamily: 'Cairo, sans-serif',
                    fontSize: 12,
                    outline: 'none',
                  }}
                />
              </div>

              {(['all', 'high', 'medium', 'low'] as const).map((level) => {
                const active = riskFilter === level;
                const labels = { all: 'الكل', high: 'عالي', medium: 'متوسط', low: 'منخفض' };
                return (
                  <button
                    key={level}
                    onClick={() => setRiskFilter(level)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: 8,
                      fontSize: 12,
                      background: active ? 'var(--btn-primary-bg)' : 'var(--bg-input)',
                      color: active ? 'var(--btn-primary-text)' : '#9ca3af',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    {labels[level]}
                  </button>
                );
              })}

              <button
                onClick={fetchChurnRisk}
                title="تحديث القائمة"
                style={{
                  background: 'var(--bg-input)',
                  color: 'var(--text-secondary)',
                  padding: '7px 10px',
                  borderRadius: 8,
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <ArrowPathIcon style={{ width: 16, height: 16 }} />
              </button>
            </div>
          </div>

          {churnLoading ? (
            <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>جاري حساب درجات الخطورة...</div>
          ) : churnError ? (
            <div style={{ padding: 24, textAlign: 'center', color: '#f87171' }}>{churnError}</div>
          ) : filteredChurnMembers.length === 0 ? (
            <div style={{ padding: 36, textAlign: 'center', color: 'var(--text-muted)' }}>
              لا يوجد أعضاء مطابقون للتصفية الحالية.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', textAlign: 'right' }}>
                    <th style={{ padding: '10px 12px' }}>العضو</th>
                    <th style={{ padding: '10px 12px' }}>مستوى الخطورة</th>
                    <th style={{ padding: '10px 12px' }}>النقاط</th>
                    <th style={{ padding: '10px 12px' }}>آخر حضور</th>
                    <th style={{ padding: '10px 12px' }}>زيارات آخر 7 أيام</th>
                    <th style={{ padding: '10px 12px' }}>متبقي على الانتهاء</th>
                    <th style={{ padding: '10px 12px' }}>السبب</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredChurnMembers.map((m) => {
                    const badge = RISK_STYLE[m.riskLevel];
                    return (
                      <tr
                        key={m.memberId}
                        style={{
                          borderBottom: '1px solid var(--border-color)',
                        }}
                      >
                        <td style={{ padding: '12px' }}>
                          <Link
                            href={`/members/${m.memberId}/profile`}
                            style={{ color: 'var(--text-heading)', fontWeight: 700, textDecoration: 'none' }}
                          >
                            {m.name}
                          </Link>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                            {m.planName} · {m.shiftType === 'GIRLS' ? 'بنات' : m.shiftType === 'BOYS' ? 'شباب' : 'عام'}
                          </div>
                        </td>

                        <td style={{ padding: '12px' }}>
                          <span
                            style={{
                              display: 'inline-block',
                              padding: '4px 10px',
                              borderRadius: 20,
                              fontSize: 11.5,
                              fontWeight: 700,
                              color: badge.color,
                              background: badge.bg,
                              border: `1px solid ${badge.border}`,
                            }}
                          >
                            {badge.label}
                          </span>
                        </td>

                        <td style={{ padding: '12px', fontWeight: 700, color: badge.color }}>
                          {m.score} / 100
                        </td>

                        <td style={{ padding: '12px', color: 'var(--text-secondary)' }}>
                          {m.lastVisit ? (
                            <>
                              {m.lastVisit}
                              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                منذ {m.daysSinceLastVisit} يوم
                              </div>
                            </>
                          ) : (
                            <span style={{ color: '#f87171' }}>لم يحضر</span>
                          )}
                        </td>

                        <td style={{ padding: '12px', color: 'var(--text-secondary)' }}>
                          {m.visitsLast7Days}
                          <span style={{ fontSize: 11, color: 'var(--text-muted)', marginRight: 5 }}>
                            (متوسط سابق {m.avgWeeklyVisitsPrev4Weeks})
                          </span>
                        </td>

                        <td style={{ padding: '12px', color: m.daysUntilExpiry <= 7 ? '#fbbf24' : 'var(--text-secondary)', fontWeight: 600 }}>
                          {m.daysUntilExpiry} يوم
                        </td>

                        <td style={{ padding: '12px', color: 'var(--text-secondary)', maxWidth: 300 }}>
                          {m.reason}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
