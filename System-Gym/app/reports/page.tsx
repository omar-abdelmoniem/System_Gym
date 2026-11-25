'use client';

import React, { useEffect, useState } from 'react';
import api from '../../lib/axios';
import { getLocalDateString } from '../../lib/qrUtils';
import ConfirmModal from '../../components/ConfirmModal';
import {
  BanknotesIcon,
  ReceiptRefundIcon,
  ArrowTrendingUpIcon,
  ArrowTrendingDownIcon,
  SparklesIcon,
  UserGroupIcon,
  UsersIcon,
  DocumentCheckIcon,
  UserPlusIcon,
  CheckBadgeIcon,
  ClockIcon,
  ShoppingBagIcon,
  TrashIcon,
  CalendarDaysIcon,
  ChartBarSquareIcon,
  MagnifyingGlassIcon,
} from '@heroicons/react/24/outline';

// ظ¤ظ¤ظ¤ Constants ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤
const CATEGORY_LABELS: Record<string, string> = {
  subscription: '╪د╪┤╪ز╪▒╪د┘â╪د╪ز ╪ث╪╣╪╢╪د╪ة',
  single_visit: '╪ص╪╡╪╡ ┘╪▒╪»┘è╪ر (Day Pass)',
  renewal: '╪ز╪ش╪»┘è╪» ╪د╪┤╪ز╪▒╪د┘â╪د╪ز',
  coach_salary: '╪▒┘ê╪د╪ز╪ذ ┘â╪ذ╪د╪ز┘',
  rent: '╪ح┘è╪ش╪د╪▒',
  equipment: '┘à╪╣╪»╪د╪ز ╪د┘╪ش┘è┘à',
  electricity: '┘â┘ç╪▒╪ذ╪د╪ة',
  water: '┘à┘è╪د┘ç',
  maintenance: '╪╡┘è╪د┘╪ر',
  salaries: '╪▒┘ê╪د╪ز╪ذ ╪╣┘à╪د┘╪ر',
  marketing: '╪ز╪│┘ê┘è┘é',
  store: '┘à╪ذ┘è╪╣╪د╪ز ╪د┘┘à╪ز╪ش╪▒',
  sales: '┘à╪ذ┘è╪╣╪د╪ز ╪د┘┘à╪ز╪ش╪▒',
  other: '╪ث╪«╪▒┘ë',
};

const METHOD_LABELS: Record<string, string> = {
  CASH: '┘â╪د╪┤',
  CARD: '╪ذ╪╖╪د┘é╪ر',
  BANK_TRANSFER: '╪ز╪ص┘ê┘è┘ ╪ذ┘┘â┘è',
  ONLINE: '╪ث┘ê┘┘╪د┘è┘',
  OTHER: '╪ث╪«╪▒┘ë',
};

const STATUS_LABELS: Record<string, string> = {
  active: '┘╪┤╪╖',
  expired: '┘à┘╪ز┘ç┘è',
  cancelled: '┘à┘╪║┘è',
  frozen: '┘à╪ش┘à╪»',
  PAID: '┘à╪»┘┘ê╪╣ ╪ذ╪د┘┘â╪د┘à┘',
  PARTIAL: '┘à╪»┘┘ê╪╣ ╪ش╪▓╪خ┘è╪د┘ï',
  PENDING: '┘à╪╣┘┘é',
};

const ARABIC_MONTHS = [
  '', '┘è┘╪د┘è╪▒', '┘╪ذ╪▒╪د┘è╪▒', '┘à╪د╪▒╪│', '╪ح╪ذ╪▒┘è┘', '┘à╪د┘è┘ê', '┘è┘ê┘┘è┘ê',
  '┘è┘ê┘┘è┘ê', '╪ث╪║╪│╪╖╪│', '╪│╪ذ╪ز┘à╪ذ╪▒', '╪ث┘â╪ز┘ê╪ذ╪▒', '┘┘ê┘┘à╪ذ╪▒', '╪»┘è╪│┘à╪ذ╪▒',
];

// ظ¤ظ¤ظ¤ Shared Components ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤
interface StatCardProps {
  label: string;
  value: string | number;
  sub?: string;
  color?: string;
  icon?: React.ReactNode;
  bgGradient?: string;
}

const StatCard = ({
  label, value, sub, color = 'var(--text)', icon, bgGradient = 'rgba(255,255,255,0.05)'
}: StatCardProps) => (
  <div className="stat-card" style={{
    position: 'relative',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    padding: '20px',
    borderRadius: '16px',
    background: 'var(--bg-card)',
    border: `1px solid ${color ? `${color}33` : 'var(--border-color)'}`,
    boxShadow: '0 4px 20px rgba(0, 0, 0, 0.2)',
    transition: 'all 0.25s ease'
  }}>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
      <div className="stat-label" style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--text-muted)' }}>
        {label}
      </div>
      {icon && (
        <div style={{
          width: '42px',
          height: '42px',
          borderRadius: '12px',
          background: bgGradient,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: color || '#fff',
          boxShadow: `0 4px 14px ${color ? `${color}25` : 'rgba(0,0,0,0.1)'}`
        }}>
          {React.cloneElement(icon as React.ReactElement, { style: { width: '22px', height: '22px' } })}
        </div>
      )}
    </div>

    <div className="stat-value" style={{ color: color || 'var(--text)', fontSize: '26px', fontWeight: 'bold' }}>
      {typeof value === 'number' ? value.toLocaleString() : value}
      {sub && <span style={{ fontSize: '13px', color: 'var(--text-muted)', marginRight: '4px', fontWeight: 'normal' }}>{sub}</span>}
    </div>
  </div>
);

const SectionCard = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="form-card" style={{ marginBottom: '20px' }}>
    <h3 style={{ marginBottom: '14px' }}>{title}</h3>
    {children}
  </div>
);

// ظ¤ظ¤ظ¤ Daily Bar Chart (CSS only) ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤
const DailyChart = ({ data }: { data: { day: number; income: number; expense: number }[] }) => {
  const maxVal = Math.max(...data.map(d => Math.max(d.income, d.expense)), 1);
  return (
    <div style={{ overflowX: 'auto' }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: '3px', height: '120px', minWidth: `${data.length * 22}px` }}>
        {data.map(d => (
          <div key={d.day} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, minWidth: '18px' }}>
            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', height: '100px', gap: '1px' }}>
              <div title={`╪ح┘è╪▒╪د╪»: ${d.income} ╪ش.┘à`} style={{ background: 'var(--primary)', height: `${Math.round((d.income / maxVal) * 90)}px`, borderRadius: '2px 2px 0 0', minHeight: d.income > 0 ? '4px' : '0' }} />
              <div title={`┘à╪╡╪▒┘ê┘: ${d.expense} ╪ش.┘à`} style={{ background: 'var(--danger)', height: `${Math.round((d.expense / maxVal) * 90)}px`, borderRadius: '0 0 2px 2px', minHeight: d.expense > 0 ? '4px' : '0', opacity: 0.7 }} />
            </div>
            <div style={{ fontSize: '9px', color: 'var(--text-muted)', marginTop: '2px' }}>{d.day}</div>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: '12px', marginTop: '8px', fontSize: '12px' }}>
        <span><span style={{ width: '10px', height: '10px', background: 'var(--primary)', borderRadius: '2px', display: 'inline-block', marginLeft: '4px' }} />╪ح┘è╪▒╪د╪»╪د╪ز</span>
        <span><span style={{ width: '10px', height: '10px', background: 'var(--danger)', borderRadius: '2px', display: 'inline-block', marginLeft: '4px' }} />┘à╪╡╪▒┘ê┘╪د╪ز</span>
      </div>
    </div>
  );
};

import { useAuth } from '../../context/AuthContext';

// ظ¤ظ¤ظ¤ Daily Report Panel ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤
const DailyReportPanel = () => {
  const { cashier } = useAuth();
  const todayStr = getLocalDateString();
  const [date, setDate] = useState(todayStr);
  const [shiftFilter, setShiftFilter] = useState(cashier?.shiftType || '');
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [saleToDelete, setSaleToDelete] = useState<string | null>(null);

  const loadDailyReport = async (d: string, sFilter?: string) => {
    try {
      setLoading(true);
      setError('');
      const targetShift = sFilter !== undefined ? sFilter : shiftFilter;
      const { data } = await api.get('/reports/daily', {
        params: { date: d, shiftType: targetShift || undefined }
      });
      setReport(data.data);
    } catch (err: any) {
      setError(err.response?.data?.message || '╪ص╪»╪س ╪«╪╖╪ث');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmDeleteSale = async () => {
    if (!saleToDelete) return;
    const saleId = saleToDelete;
    setDeletingId(saleId);
    setSaleToDelete(null);
    try {
      await api.delete(`/sales/${saleId}`);
      await loadDailyReport(date, shiftFilter);
    } catch (err: any) {
      setError('╪«╪╖╪ث ┘┘è ╪د┘╪ص╪░┘: ' + (err.response?.data?.message || err.message));
    } finally {
      setDeletingId(null);
    }
  };

  useEffect(() => { loadDailyReport(todayStr); }, [shiftFilter]); // eslint-disable-line

  return (
    <div>
      {/* Date & Shift Picker */}
      <div className="form-card" style={{ marginBottom: '20px' }}>
        <h3 style={{ marginBottom: '12px' }}>┘┘╪ز╪▒╪ر ╪د┘╪ز┘é╪▒┘è╪▒ ╪د┘┘è┘ê┘à┘è</h3>
        <div className="form-row" style={{ alignItems: 'flex-end' }}>
          <div>
            <label>╪د┘╪ز╪د╪▒┘è╪«</label>
            <input type="date" value={date} max={todayStr} onChange={e => setDate(e.target.value)} />
          </div>

          {cashier?.role === 'admin' ? (
            <div>
              <label>╪د┘╪┤┘╪ز</label>
              <select value={shiftFilter} onChange={e => { setShiftFilter(e.target.value); loadDailyReport(date, e.target.value); }}>
                <option value="">≡اî ╪ش┘à┘è╪╣ ╪د┘╪┤┘╪ز╪د╪ز</option>
                <option value="GIRLS">≡اî╕ ╪┤┘╪ز ╪د┘╪ذ┘╪د╪ز</option>
                <option value="BOYS">≡اïي╕ظظآéي╕ ╪┤┘╪ز ╪د┘╪┤╪ذ╪د╪ذ</option>
              </select>
            </div>
          ) : (
            <div>
              <label>╪د┘╪┤┘╪ز ╪د┘╪ص╪د┘┘è</label>
              <div style={{ padding: '10px 14px', borderRadius: '8px', background: 'var(--bg-input)', border: '1px solid var(--border-color)', fontWeight: 'bold' }}>
                {cashier?.shiftType === 'GIRLS' ? '≡اî╕ ╪┤┘╪ز ╪د┘╪ذ┘╪د╪ز' : cashier?.shiftType === 'BOYS' ? '≡اïي╕ظظآéي╕ ╪┤┘╪ز ╪د┘╪┤╪ذ╪د╪ذ' : '┘â╪د╪┤┘è╪▒'}
              </div>
            </div>
          )}

          <div>
            <button
              onClick={() => loadDailyReport(date)}
              disabled={loading}
              style={{
                background: 'linear-gradient(135deg, rgba(99,102,241,0.2), rgba(99,102,241,0.1))',
                color: '#818cf8',
                border: '1px solid rgba(99,102,241,0.35)',
                fontWeight: 600,
                padding: '9px 18px',
                borderRadius: '10px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                cursor: 'pointer',
                boxShadow: '0 2px 10px rgba(0,0,0,0.2)',
                fontSize: '13px',
                transition: 'all 0.2s ease',
              }}
            >
              <MagnifyingGlassIcon style={{ width: '16px', height: '16px' }} />
              {loading ? '╪ش╪د╪▒┘è ╪د┘╪ز╪ص┘à┘è┘...' : '╪╣╪▒╪╢ ╪د┘╪ز┘é╪▒┘è╪▒'}
            </button>
          </div>
          <div>
            <button
              onClick={() => { setDate(todayStr); loadDailyReport(todayStr); }}
              style={{
                background: 'linear-gradient(135deg, rgba(255,255,255,0.06), rgba(255,255,255,0.03))',
                border: '1px solid var(--border-color)',
                color: 'var(--text-muted)',
                borderRadius: '10px',
                padding: '9px 18px',
                fontWeight: 600,
                fontSize: '13px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
              }}
            >
              <CalendarDaysIcon style={{ width: '16px', height: '16px' }} />
              ╪د┘┘è┘ê┘à
            </button>
          </div>
        </div>
        {error && <div style={{ color: 'var(--danger)', marginTop: '10px' }}>{error}</div>}
      </div>

      {report && (
        <>
          {/* Header */}
          <div style={{ textAlign: 'center', marginBottom: '20px' }}>
            <h2 style={{ margin: 0, color: 'var(--primary)' }}>╪ز┘é╪▒┘è╪▒ ┘è┘ê┘à {new Date(report.date + 'T12:00:00').toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</h2>
            {report.shiftType ? (
              <div style={{ marginTop: '6px' }}>
                <span className="badge badge-secondary" style={{ fontSize: '12px', color: report.shiftType === 'GIRLS' ? '#ec4899' : '#3b82f6' }}>
                  {report.shiftType === 'GIRLS' ? '≡اî╕ ╪┤┘╪ز ╪د┘╪ذ┘╪د╪ز' : '≡اïي╕ظظآéي╕ ╪┤┘╪ز ╪د┘╪┤╪ذ╪د╪ذ'}
                </span>
              </div>
            ) : (
              <div style={{ marginTop: '6px' }}>
                <span className="badge badge-secondary" style={{ fontSize: '12px' }}>≡اî ╪ش┘à┘è╪╣ ╪د┘╪┤┘╪ز╪د╪ز</span>
              </div>
            )}
          </div>

          {/* Summary Cards */}
          <div className="cards-grid" style={{ marginBottom: '24px' }}>
            <StatCard 
              label="╪ح╪ش┘à╪د┘┘è ╪د┘╪ح┘è╪▒╪د╪»╪د╪ز" 
              value={report.financial.totalIncome} 
              sub="╪ش.┘à" 
              color="#22c55e" 
              bgGradient="linear-gradient(135deg, rgba(34,197,94,0.25), rgba(34,197,94,0.08))"
              icon={<BanknotesIcon />} 
            />
            <StatCard 
              label="╪ح╪ش┘à╪د┘┘è ╪د┘┘à╪╡╪▒┘ê┘╪د╪ز" 
              value={report.financial.totalExpense} 
              sub="╪ش.┘à" 
              color="#ef4444" 
              bgGradient="linear-gradient(135deg, rgba(239,68,68,0.25), rgba(239,68,68,0.08))"
              icon={<ReceiptRefundIcon />} 
            />
            <StatCard
              label="╪╡╪د┘┘è ╪د┘╪▒╪ذ╪ص"
              value={report.financial.netProfit}
              sub="╪ش.┘à"
              color={report.financial.netProfit >= 0 ? '#10b981' : '#ef4444'}
              bgGradient={report.financial.netProfit >= 0 ? 'linear-gradient(135deg, rgba(16,185,129,0.25), rgba(16,185,129,0.08))' : 'linear-gradient(135deg, rgba(239,68,68,0.25), rgba(239,68,68,0.08))'}
              icon={report.financial.netProfit >= 0 ? <ArrowTrendingUpIcon /> : <ArrowTrendingDownIcon />}
            />
            <StatCard 
              label="┘à╪ذ┘è╪╣╪د╪ز ╪د┘┘à╪ز╪ش╪▒" 
              value={report.sales?.count || 0} 
              sub={`${(report.sales?.revenue || 0).toLocaleString()} ╪ش.┘à`} 
              color="#60a5fa" 
              bgGradient="linear-gradient(135deg, rgba(96,165,250,0.25), rgba(96,165,250,0.08))"
              icon={<ShoppingBagIcon />} 
            />
            <StatCard 
              label="╪ص╪╡╪╡ ┘╪▒╪»┘è╪ر (Day Pass)" 
              value={report.singleVisits?.count || 0} 
              sub={`${(report.singleVisits?.revenue || 0).toLocaleString()} ╪ش.┘à`} 
              color="#f59e0b" 
              bgGradient="linear-gradient(135deg, rgba(245,158,11,0.25), rgba(245,158,11,0.08))"
              icon={<SparklesIcon />} 
            />
            <StatCard 
              label="╪ص╪╢┘ê╪▒ ╪د┘╪ث╪╣╪╢╪د╪ة" 
              value={report.attendance.totalVisits} 
              color="#3b82f6"
              bgGradient="linear-gradient(135deg, rgba(59,130,246,0.25), rgba(59,130,246,0.08))"
              icon={<UserGroupIcon />} 
            />
            <StatCard 
              label="╪ث╪╣╪╢╪د╪ة ┘à╪«╪ز┘┘┘è┘" 
              value={report.attendance.uniqueVisitors} 
              color="#8b5cf6"
              bgGradient="linear-gradient(135deg, rgba(139,92,246,0.25), rgba(139,92,246,0.08))"
              icon={<UsersIcon />} 
            />
            <StatCard 
              label="╪د╪┤╪ز╪▒╪د┘â╪د╪ز ╪ش╪»┘è╪»╪ر" 
              value={report.subscriptions.count} 
              color="#06b6d4"
              bgGradient="linear-gradient(135deg, rgba(6,182,212,0.25), rgba(6,182,212,0.08))"
              icon={<DocumentCheckIcon />} 
            />
            <StatCard 
              label="╪ث╪╣╪╢╪د╪ة ╪ش╪»╪»" 
              value={report.newMembers.count} 
              color="#ec4899"
              bgGradient="linear-gradient(135deg, rgba(236,72,153,0.25), rgba(236,72,153,0.08))"
              icon={<UserPlusIcon />} 
            />
            <StatCard 
              label="┘à╪»┘┘ê╪╣╪د╪ز ┘à╪│╪ش┘╪ر" 
              value={report.settledPayments.count} 
              color="#10b981"
              bgGradient="linear-gradient(135deg, rgba(16,185,129,0.25), rgba(16,185,129,0.08))"
              icon={<CheckBadgeIcon />} 
            />
          </div>

          {/* Income & Expense Breakdown */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
            <SectionCard title="┘à╪╡╪د╪»╪▒ ╪د┘╪ح┘è╪▒╪د╪»╪د╪ز">
              {Object.keys(report.incomeByCategory).length === 0 ? (
                <div style={{ color: 'var(--text-muted)' }}>┘╪د ╪ز┘ê╪ش╪» ╪ح┘è╪▒╪د╪»╪د╪ز</div>
              ) : (
                <table className="data-table">
                  <thead><tr><th>╪د┘┘à╪╡╪»╪▒</th><th>╪د┘┘à╪ذ┘╪║</th></tr></thead>
                  <tbody>
                    {Object.entries(report.incomeByCategory as Record<string, number>)
                      .sort(([, a], [, b]) => b - a)
                      .map(([cat, amt]) => (
                        <tr key={cat}>
                          <td>{CATEGORY_LABELS[cat] || cat}</td>
                          <td style={{ color: 'var(--success)', fontWeight: 'bold' }}>{amt.toLocaleString()} ╪ش.┘à</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}
            </SectionCard>

            <SectionCard title="╪د┘┘à╪╡╪▒┘ê┘╪د╪ز">
              {Object.keys(report.expenseByCategory).length === 0 ? (
                <div style={{ color: 'var(--text-muted)' }}>┘╪د ╪ز┘ê╪ش╪» ┘à╪╡╪▒┘ê┘╪د╪ز</div>
              ) : (
                <table className="data-table">
                  <thead><tr><th>╪د┘┘╪خ╪ر</th><th>╪د┘┘à╪ذ┘╪║</th></tr></thead>
                  <tbody>
                    {Object.entries(report.expenseByCategory as Record<string, number>)
                      .sort(([, a], [, b]) => b - a)
                      .map(([cat, amt]) => (
                        <tr key={cat}>
                          <td>{CATEGORY_LABELS[cat] || cat}</td>
                          <td style={{ color: 'var(--danger)', fontWeight: 'bold' }}>{amt.toLocaleString()} ╪ش.┘à</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}
            </SectionCard>
          </div>

          {/* ظ¤ظ¤ Settled Payments (╪│╪»╪د╪» ╪د┘┘à╪╣┘┘é) ظ¤ظ¤ */}
          <SectionCard title="╪د┘┘à╪ذ╪د┘╪║ ╪د┘┘à┘╪│╪»╪»╪ر ┘┘è ┘ç╪░╪د ╪د┘┘è┘ê┘à">
            {report.settledPayments.list.length === 0 ? (
              <div style={{ color: 'var(--text-muted)' }}>┘╪د ╪ز┘ê╪ش╪» ┘à╪»┘┘ê╪╣╪د╪ز ┘à╪│╪ش┘╪ر ┘┘è ┘ç╪░╪د ╪د┘┘è┘ê┘à</div>
            ) : (
              <div className="table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>╪د┘╪╣╪╢┘ê</th>
                      <th>╪د┘╪ح╪ش┘à╪د┘┘è</th>
                      <th>╪د┘┘à╪»┘┘ê╪╣</th>
                      <th>╪د┘┘à╪ز╪ذ┘é┘è</th>
                      <th>╪╖╪▒┘è┘é╪ر ╪د┘╪»┘╪╣</th>
                      <th>╪د┘╪ص╪د┘╪ر</th>
                      <th>┘ê┘é╪ز ╪د┘╪│╪»╪د╪»</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.settledPayments.list.map((p: any) => (
                      <tr key={p._id}>
                        <td style={{ fontWeight: 'bold' }}>{(p.member as any)?.name || '-'}</td>
                        <td>{p.amount.toLocaleString()} ╪ش.┘à</td>
                        <td style={{ color: 'var(--success)', fontWeight: 'bold' }}>{p.paidAmount.toLocaleString()} ╪ش.┘à</td>
                        <td style={{ color: p.remainingAmount > 0 ? 'var(--warning)' : 'var(--text-muted)' }}>
                          {p.remainingAmount.toLocaleString()} ╪ش.┘à
                        </td>
                        <td>{METHOD_LABELS[p.paymentMethod] || p.paymentMethod}</td>
                        <td>
                          <span className={`badge ${p.status === 'PAID' ? 'badge-success' : p.status === 'PARTIAL' ? 'badge-warning' : 'badge-danger'}`}>
                            {STATUS_LABELS[p.status] || p.status}
                          </span>
                        </td>
                        <td style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          {new Date(p.paymentDate).toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>

          {/* ظ¤ظ¤ Single Visits (╪ص╪╡╪╡ ┘╪▒╪»┘è╪ر) ظ¤ظ¤ */}
          {report.singleVisits && (
            <SectionCard title={`╪د┘╪ص╪╡╪╡ ╪د┘┘╪▒╪»┘è╪ر ┘┘è ┘ç╪░╪د ╪د┘┘è┘ê┘à (${report.singleVisits.count}) ظ¤ ╪ح╪ش┘à╪د┘┘è: ${report.singleVisits.revenue.toLocaleString()} ╪ش.┘à`}>
              {report.singleVisits.list.length === 0 ? (
                <div style={{ color: 'var(--text-muted)' }}>┘╪د ╪ز┘ê╪ش╪» ╪ص╪╡╪╡ ┘╪▒╪»┘è╪ر ┘à╪│╪ش┘╪ر ┘┘è ┘ç╪░╪د ╪د┘┘è┘ê┘à</div>
              ) : (
                <div className="table-container">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>╪د╪│┘à ╪د┘╪▓╪د╪خ╪▒ / ╪د┘┘╪د╪╣╪ذ</th>
                        <th>┘┘ê╪╣ ╪د┘╪ص╪╡╪ر</th>
                        <th>╪د┘┘à┘ê╪ذ╪د┘è┘</th>
                        <th>╪د┘┘à╪ذ┘╪║</th>
                        <th>╪╖╪▒┘è┘é╪ر ╪د┘╪»┘╪╣</th>
                        <th>╪د┘╪┤┘╪ز</th>
                        <th>┘ê┘é╪ز ╪د┘╪»╪«┘ê┘</th>
                        <th>╪د┘┘â╪د╪┤┘è╪▒</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.singleVisits.list.map((v: any) => (
                        <tr key={v._id}>
                          <td style={{ fontWeight: 'bold' }}>{v.name}</td>
                          <td>
                            <span className="badge" style={{ background: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b', border: '1px solid rgba(245, 158, 11, 0.3)' }}>
                              {v.sessionName || '╪ص╪╡╪ر ╪╣╪د┘à╪ر'}
                            </span>
                          </td>
                          <td>{v.phone || <span style={{ color: 'var(--text-muted)' }}>╪ذ╪»┘ê┘ ╪▒┘é┘à</span>}</td>
                          <td style={{ color: 'var(--success)', fontWeight: 'bold' }}>{v.amount.toLocaleString()} ╪ش.┘à</td>
                          <td>{METHOD_LABELS[v.paymentMethod] || v.paymentMethod}</td>
                          <td>
                            <span className="badge badge-secondary" style={{
                              color: v.shiftType === 'GIRLS' ? '#ec4899' : '#3b82f6',
                              background: v.shiftType === 'GIRLS' ? 'rgba(236,72,153,0.1)' : 'rgba(59,130,246,0.1)'
                            }}>
                              {v.shiftType === 'GIRLS' ? '≡اî╕ ╪ذ┘╪د╪ز' : '≡اïي╕ظظآéي╕ ╪┤╪ذ╪د╪ذ'}
                            </span>
                          </td>
                          <td style={{ fontSize: '12px' }}>
                            {new Date(v.visitedAt || v.createdAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td>{v.createdBy?.name || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </SectionCard>
          )}

          {/* ظ¤ظ¤ Store Sales (┘à╪ذ┘è╪╣╪د╪ز ╪د┘┘à╪ز╪ش╪▒) ظ¤ظ¤ */}
          {report.sales && (
            <SectionCard title={`┘à╪ذ┘è╪╣╪د╪ز ╪د┘┘à╪ز╪ش╪▒ ┘┘è ┘ç╪░╪د ╪د┘┘è┘ê┘à (${report.sales.count}) ظ¤ ╪ح╪ش┘à╪د┘┘è: ${report.sales.revenue.toLocaleString()} ╪ش.┘à`}>
              {report.sales.list.length === 0 ? (
                <div style={{ color: 'var(--text-muted)' }}>┘╪د ╪ز┘ê╪ش╪» ┘à╪ذ┘è╪╣╪د╪ز ┘à╪│╪ش┘╪ر ┘┘è ┘ç╪░╪د ╪د┘┘è┘ê┘à</div>
              ) : (
                <div className="table-container">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>╪د┘┘ê┘é╪ز</th>
                        <th>╪د┘┘à┘╪ز╪ش╪د╪ز</th>
                        <th>╪د┘╪ح╪ش┘à╪د┘┘è</th>
                        <th>╪╖╪▒┘è┘é╪ر ╪د┘╪»┘╪╣</th>
                        <th>╪د┘┘â╪د╪┤┘è╪▒</th>
                        <th>╪ح╪ش╪▒╪د╪ة</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.sales.list.map((s: any) => (
                        <tr key={s._id}>
                          <td style={{ fontSize: '12px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                            {new Date(s.createdAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                              {s.items.map((item: any, idx: number) => (
                                <div key={idx} style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: 6 }}>
                                  <span style={{ background: 'rgba(96,165,250,0.15)', color: '#60a5fa', borderRadius: 6, padding: '2px 7px', fontWeight: 700 }}>├ù{item.quantity}</span>
                                  <span>{item.name}</span>
                                  <span style={{ color: 'var(--text-muted)' }}>({item.price} ╪ش.┘à)</span>
                                </div>
                              ))}
                            </div>
                          </td>
                          <td style={{ color: '#22c55e', fontWeight: 'bold', whiteSpace: 'nowrap' }}>{s.total.toLocaleString()} ╪ش.┘à</td>
                          <td>{s.paymentMethod === 'card' ? '╪ذ╪╖╪د┘é╪ر' : s.paymentMethod === 'CARD' ? '╪ذ╪╖╪د┘é╪ر' : '┘â╪د╪┤'}</td>
                          <td style={{ fontSize: '12px' }}>{s.cashier?.name || '-'}</td>
                          <td>
                            <button
                              onClick={() => setSaleToDelete(s._id)}
                              disabled={deletingId === s._id}
                              style={{
                                background: 'rgba(239,68,68,0.1)',
                                border: '1px solid rgba(239,68,68,0.3)',
                                color: '#f87171',
                                borderRadius: 8,
                                padding: '5px 10px',
                                cursor: deletingId === s._id ? 'not-allowed' : 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 4,
                                fontSize: 12,
                                fontFamily: 'Cairo, sans-serif',
                                fontWeight: 700,
                                opacity: deletingId === s._id ? 0.5 : 1,
                              }}
                            >
                              <TrashIcon style={{ width: 13, height: 13 }} />
                              {deletingId === s._id ? '...' : '╪ص╪░┘'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </SectionCard>
          )}

          {/* All Transactions */}
          <SectionCard title={`╪ش┘à┘è╪╣ ╪د┘┘à╪╣╪د┘à┘╪د╪ز (${report.transactions.length})`}>
            {report.transactions.length === 0 ? (
              <div style={{ color: 'var(--text-muted)' }}>┘╪د ╪ز┘ê╪ش╪» ┘à╪╣╪د┘à┘╪د╪ز</div>
            ) : (
              <div className="table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>╪د┘┘ê┘é╪ز</th>
                      <th>╪د┘┘┘ê╪╣</th>
                      <th>╪د┘╪ز╪╡┘┘è┘</th>
                      <th>╪د┘╪╣╪╢┘ê / ╪د┘╪▓╪د╪خ╪▒ / ╪د┘┘â╪د╪ذ╪ز┘</th>
                      <th>╪د┘┘à╪ذ┘╪║</th>
                      <th>╪╖╪▒┘è┘é╪ر ╪د┘╪»┘╪╣</th>
                      <th>┘à┘╪د╪ص╪╕╪د╪ز</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.transactions.map((tx: any) => (
                      <tr key={tx._id}>
                        <td style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          {new Date(tx.date).toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td style={{ fontWeight: 'bold', color: tx.type === 'income' ? 'var(--success)' : 'var(--danger)' }}>
                          {tx.type === 'income' ? '╪ح┘è╪▒╪د╪»' : '┘à╪╡╪▒┘ê┘'}
                        </td>
                        <td>{CATEGORY_LABELS[tx.category] || tx.category}</td>
                        <td>{(tx.memberId as any)?.name || tx.customerName || (tx.coachId as any)?.name || tx.description || '-'}</td>
                        <td style={{ fontWeight: 'bold', color: tx.type === 'income' ? 'var(--success)' : 'var(--danger)' }}>
                          {tx.amount.toLocaleString()} ╪ش.┘à
                        </td>
                        <td>{METHOD_LABELS[tx.paymentMethod] || tx.paymentMethod}</td>
                        <td style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{tx.description || tx.notes || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>

          {/* Attendance */}
          {report.attendance.list.length > 0 && (
            <SectionCard title={`╪د┘╪ص╪╢┘ê╪▒ (${report.attendance.totalVisits} ╪▓┘è╪د╪▒╪ر ظ¤ ${report.attendance.uniqueVisitors} ╪╣╪╢┘ê ┘à╪«╪ز┘┘)`}>
              <div className="table-container">
                <table className="data-table">
                  <thead>
                    <tr><th>╪د┘╪╣╪╢┘ê</th><th>╪»╪«┘ê┘</th><th>╪«╪▒┘ê╪ش</th><th>╪د┘╪╖╪▒┘è┘é╪ر</th></tr>
                  </thead>
                  <tbody>
                    {report.attendance.list.map((a: any) => (
                      <tr key={a._id}>
                        <td style={{ fontWeight: 'bold' }}>{(a.member as any)?.name || '-'}</td>
                        <td>{new Date(a.checkInTime).toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</td>
                        <td style={{ color: a.checkOutTime ? 'var(--text)' : 'var(--text-muted)' }}>
                          {a.checkOutTime ? new Date(a.checkOutTime).toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit' }) : '┘┘à ┘è╪│╪ش┘ ╪«╪▒┘ê╪ش'}
                        </td>
                        <td>{a.method}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          )}

          {/* Subscriptions */}
          {report.subscriptions.list.length > 0 && (
            <SectionCard title={`╪د┘╪د╪┤╪ز╪▒╪د┘â╪د╪ز ╪د┘╪ش╪»┘è╪»╪ر (${report.subscriptions.count})`}>
              <div className="table-container">
                <table className="data-table">
                  <thead>
                    <tr><th>╪د┘╪╣╪╢┘ê</th><th>╪د┘╪«╪╖╪ر</th><th>┘à┘</th><th>╪ح┘┘ë</th><th>╪د┘┘à╪ذ┘╪║</th></tr>
                  </thead>
                  <tbody>
                    {report.subscriptions.list.map((s: any) => (
                      <tr key={s._id}>
                        <td style={{ fontWeight: 'bold' }}>{(s.member as any)?.name || '-'}</td>
                        <td>{(s.plan as any)?.name || '-'}</td>
                        <td>{new Date(s.startDate).toLocaleDateString('ar-EG')}</td>
                        <td>{new Date(s.endDate).toLocaleDateString('ar-EG')}</td>
                        <td style={{ color: 'var(--success)', fontWeight: 'bold' }}>{s.pricePaid.toLocaleString()} ╪ش.┘à</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          )}

          {/* New Members */}
          {report.newMembers.count > 0 && (
            <SectionCard title={`╪ث╪╣╪╢╪د╪ة ╪ش╪»╪» (${report.newMembers.count})`}>
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                {report.newMembers.list.map((m: any) => (
                  <div key={m._id} style={{ padding: '8px 14px', background: 'var(--bg-input)', borderRadius: '8px', fontSize: '13px' }}>
                    <strong>{m.name}</strong> ظ¤ {m.phone}
                  </div>
                ))}
              </div>
            </SectionCard>
          )}
        </>
      )}

      {/* Confirm Delete Sale Modal */}
      <ConfirmModal
        open={!!saleToDelete}
        type="danger"
        title="╪ز╪ث┘â┘è╪» ╪ص╪░┘ ╪╣┘à┘┘è╪ر ╪د┘╪ذ┘è╪╣"
        message={
          <span>
            ┘ç┘ ╪ث┘╪ز ┘à╪ز╪ث┘â╪» ┘à┘ ╪ص╪░┘ ╪╣┘à┘┘è╪ر ╪د┘╪ذ┘è╪╣ ┘ç╪░┘ç╪ا
            <br />
            <span style={{ fontSize: '13px', opacity: 0.85, color: '#f87171', display: 'block', marginTop: '6px' }}>
              ╪│┘è╪ز┘à ╪د╪│╪ز╪▒╪ش╪د╪╣ ╪د┘┘â┘à┘è╪د╪ز ┘┘┘à╪«╪▓┘ê┘ ┘ê╪«╪╡┘à ╪د┘┘à╪ذ┘╪║ ┘à┘ ╪د┘╪ح┘è╪▒╪د╪».
            </span>
          </span>
        }
        confirmText="┘╪╣┘à╪î ╪د╪ص╪░┘"
        cancelText="╪ح┘╪║╪د╪ة"
        onConfirm={handleConfirmDeleteSale}
        onCancel={() => setSaleToDelete(null)}
      />
    </div>
  );
};

// ظ¤ظ¤ظ¤ Monthly Report Panel ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤
const MonthlyReportPanel = () => {
  const { cashier } = useAuth();
  const now = new Date();
  const [year,  setYear]  = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [shiftFilter, setShiftFilter] = useState(cashier?.shiftType || '');
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const runReport = async (sFilter?: string) => {
    try {
      setLoading(true);
      setError('');
      const targetShift = sFilter !== undefined ? sFilter : shiftFilter;
      const { data } = await api.get('/reports/monthly', {
        params: { year, month, shiftType: targetShift || undefined }
      });
      setReport(data.data);
    } catch (err: any) {
      setError(err.response?.data?.message || '╪ص╪»╪س ╪«╪╖╪ث ╪ث╪س┘╪د╪ة ╪ش┘╪ذ ╪د┘╪ز┘é╪▒┘è╪▒');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      {/* Picker */}
      <div className="form-card" style={{ marginBottom: '24px' }}>
        <h3 style={{ marginBottom: '14px' }}>┘┘╪ز╪▒╪ر ╪د┘╪ز┘é╪▒┘è╪▒ ╪د┘╪┤┘ç╪▒┘è</h3>
        <div className="form-row" style={{ alignItems: 'flex-end' }}>
          <div>
            <label>╪د┘╪│┘╪ر</label>
            <select value={year} onChange={e => setYear(Number(e.target.value))}>
              {[2024, 2025, 2026, 2027].map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          <div>
            <label>╪د┘╪┤┘ç╪▒</label>
            <select value={month} onChange={e => setMonth(Number(e.target.value))}>
              {ARABIC_MONTHS.slice(1).map((name, i) => (
                <option key={i + 1} value={i + 1}>{name}</option>
              ))}
            </select>
          </div>

          {cashier?.role === 'admin' ? (
            <div>
              <label>╪د┘╪┤┘╪ز</label>
              <select value={shiftFilter} onChange={e => { setShiftFilter(e.target.value); runReport(e.target.value); }}>
                <option value="">≡اî ╪ش┘à┘è╪╣ ╪د┘╪┤┘╪ز╪د╪ز</option>
                <option value="GIRLS">≡اî╕ ╪┤┘╪ز ╪د┘╪ذ┘╪د╪ز</option>
                <option value="BOYS">≡اïي╕ظظآéي╕ ╪┤┘╪ز ╪د┘╪┤╪ذ╪د╪ذ</option>
              </select>
            </div>
          ) : (
            <div>
              <label>╪د┘╪┤┘╪ز ╪د┘╪ص╪د┘┘è</label>
              <div style={{ padding: '10px 14px', borderRadius: '8px', background: 'var(--bg-input)', border: '1px solid var(--border-color)', fontWeight: 'bold' }}>
                {cashier?.shiftType === 'GIRLS' ? '≡اî╕ ╪┤┘╪ز ╪د┘╪ذ┘╪د╪ز' : cashier?.shiftType === 'BOYS' ? '≡اïي╕ظظآéي╕ ╪┤┘╪ز ╪د┘╪┤╪ذ╪د╪ذ' : '┘â╪د╪┤┘è╪▒'}
              </div>
            </div>
          )}

          <div>
            <button
              onClick={() => runReport()}
              disabled={loading}
              style={{
                background: 'linear-gradient(135deg, rgba(99,102,241,0.2), rgba(99,102,241,0.1))',
                color: '#818cf8',
                border: '1px solid rgba(99,102,241,0.35)',
                fontWeight: 600,
                padding: '9px 18px',
                borderRadius: '10px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                cursor: 'pointer',
                boxShadow: '0 2px 10px rgba(0,0,0,0.2)',
                fontSize: '13px',
                transition: 'all 0.2s ease',
              }}
            >
              <MagnifyingGlassIcon style={{ width: '16px', height: '16px' }} />
              {loading ? '╪ش╪د╪▒┘è ╪د┘╪ز╪ص┘à┘è┘...' : '╪╣╪▒╪╢ ╪د┘╪ز┘é╪▒┘è╪▒'}
            </button>
          </div>
        </div>
        {error && <div style={{ color: 'var(--danger)', marginTop: '10px' }}>{error}</div>}
      </div>

      {report && (
        <>
          <div style={{ textAlign: 'center', marginBottom: '20px' }}>
            <h2 style={{ margin: 0, color: 'var(--primary)' }}>
              ╪ز┘é╪▒┘è╪▒ ╪┤┘ç╪▒ {ARABIC_MONTHS[report.period.month]} {report.period.year}
            </h2>
            <div style={{ color: 'var(--text-muted)', fontSize: '13px', marginTop: '4px' }}>
              {report.period.daysInMonth} ┘è┘ê┘à
              {report.shiftType ? (
                <span className="badge badge-secondary" style={{ marginRight: '8px', fontSize: '12px', color: report.shiftType === 'GIRLS' ? '#ec4899' : '#3b82f6' }}>
                  {report.shiftType === 'GIRLS' ? '≡اî╕ ╪┤┘╪ز ╪د┘╪ذ┘╪د╪ز' : '≡اïي╕ظظآéي╕ ╪┤┘╪ز ╪د┘╪┤╪ذ╪د╪ذ'}
                </span>
              ) : (
                <span className="badge badge-secondary" style={{ marginRight: '8px', fontSize: '12px' }}>≡اî ╪ش┘à┘è╪╣ ╪د┘╪┤┘╪ز╪د╪ز</span>
              )}
            </div>
          </div>

          {/* Summary */}
          <div className="cards-grid" style={{ marginBottom: '24px' }}>
            <StatCard 
              label="╪ح╪ش┘à╪د┘┘è ╪د┘╪ح┘è╪▒╪د╪»╪د╪ز" 
              value={report.financial.totalIncome} 
              sub="╪ش.┘à" 
              color="#22c55e" 
              bgGradient="linear-gradient(135deg, rgba(34,197,94,0.25), rgba(34,197,94,0.08))"
              icon={<BanknotesIcon />} 
            />
            <StatCard 
              label="╪ح╪ش┘à╪د┘┘è ╪د┘┘à╪╡╪▒┘ê┘╪د╪ز" 
              value={report.financial.totalExpense} 
              sub="╪ش.┘à" 
              color="#ef4444" 
              bgGradient="linear-gradient(135deg, rgba(239,68,68,0.25), rgba(239,68,68,0.08))"
              icon={<ReceiptRefundIcon />} 
            />
            <StatCard 
              label="╪╡╪د┘┘è ╪د┘╪▒╪ذ╪ص" 
              value={report.financial.netProfit} 
              sub="╪ش.┘à"
              color={report.financial.netProfit >= 0 ? '#10b981' : '#ef4444'}
              bgGradient={report.financial.netProfit >= 0 ? 'linear-gradient(135deg, rgba(16,185,129,0.25), rgba(16,185,129,0.08))' : 'linear-gradient(135deg, rgba(239,68,68,0.25), rgba(239,68,68,0.08))'}
              icon={report.financial.netProfit >= 0 ? <ArrowTrendingUpIcon /> : <ArrowTrendingDownIcon />} 
            />
            <StatCard 
              label="┘à╪ذ┘è╪╣╪د╪ز ╪د┘┘à╪ز╪ش╪▒" 
              value={report.sales?.count || 0} 
              sub={`${(report.sales?.revenue || 0).toLocaleString()} ╪ش.┘à`} 
              color="#60a5fa" 
              bgGradient="linear-gradient(135deg, rgba(96,165,250,0.25), rgba(96,165,250,0.08))"
              icon={<ShoppingBagIcon />} 
            />
            <StatCard 
              label="╪ص╪╡╪╡ ┘╪▒╪»┘è╪ر (Day Pass)" 
              value={report.singleVisits?.count || 0} 
              sub={`${(report.singleVisits?.revenue || 0).toLocaleString()} ╪ش.┘à`} 
              color="#f59e0b" 
              bgGradient="linear-gradient(135deg, rgba(245,158,11,0.25), rgba(245,158,11,0.08))"
              icon={<SparklesIcon />} 
            />
            <StatCard 
              label="╪ث╪╣╪╢╪د╪ة ╪ش╪»╪»" 
              value={report.members.newCount} 
              color="#ec4899" 
              bgGradient="linear-gradient(135deg, rgba(236,72,153,0.25), rgba(236,72,153,0.08))"
              icon={<UserPlusIcon />} 
            />
            <StatCard 
              label="╪د╪┤╪ز╪▒╪د┘â╪د╪ز ╪ش╪»┘è╪»╪ر" 
              value={report.subscriptions.count} 
              color="#06b6d4" 
              bgGradient="linear-gradient(135deg, rgba(6,182,212,0.25), rgba(6,182,212,0.08))"
              icon={<DocumentCheckIcon />} 
            />
            <StatCard 
              label="╪ح╪ش┘à╪د┘┘è ╪د┘╪▓┘è╪د╪▒╪د╪ز" 
              value={report.attendance.totalVisits} 
              color="#3b82f6" 
              bgGradient="linear-gradient(135deg, rgba(59,130,246,0.25), rgba(59,130,246,0.08))"
              icon={<UserGroupIcon />} 
            />
            <StatCard 
              label="╪▓┘ê╪د╪▒ ┘╪▒┘è╪»┘ê┘" 
              value={report.attendance.uniqueVisitors} 
              color="#8b5cf6" 
              bgGradient="linear-gradient(135deg, rgba(139,92,246,0.25), rgba(139,92,246,0.08))"
              icon={<UsersIcon />} 
            />
          </div>

          {/* Daily Chart */}
          <SectionCard title="╪د┘╪ح┘è╪▒╪د╪»╪د╪ز ┘ê╪د┘┘à╪╡╪▒┘ê┘╪د╪ز ╪د┘┘è┘ê┘à┘è╪ر">
            <DailyChart data={report.dailyChart} />
          </SectionCard>

          {/* Income & Expense */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
            <SectionCard title="┘à╪╡╪د╪»╪▒ ╪د┘╪ح┘è╪▒╪د╪»╪د╪ز">
              {Object.keys(report.incomeByCategory).length === 0 ? (
                <div style={{ color: 'var(--text-muted)' }}>┘╪د ╪ز┘ê╪ش╪» ╪ح┘è╪▒╪د╪»╪د╪ز</div>
              ) : (
                <table className="data-table">
                  <thead><tr><th>╪د┘┘à╪╡╪»╪▒</th><th>╪د┘┘à╪ذ┘╪║</th></tr></thead>
                  <tbody>
                    {Object.entries(report.incomeByCategory as Record<string, number>).sort(([, a], [, b]) => b - a).map(([cat, amt]) => (
                      <tr key={cat}>
                        <td>{CATEGORY_LABELS[cat] || cat}</td>
                        <td style={{ color: 'var(--success)', fontWeight: 'bold' }}>{amt.toLocaleString()} ╪ش.┘à</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </SectionCard>
            <SectionCard title="╪ز┘╪╡┘è┘ ╪د┘┘à╪╡╪▒┘ê┘╪د╪ز">
              {Object.keys(report.expenseByCategory).length === 0 ? (
                <div style={{ color: 'var(--text-muted)' }}>┘╪د ╪ز┘ê╪ش╪» ┘à╪╡╪▒┘ê┘╪د╪ز</div>
              ) : (
                <table className="data-table">
                  <thead><tr><th>╪د┘┘╪خ╪ر</th><th>╪د┘┘à╪ذ┘╪║</th></tr></thead>
                  <tbody>
                    {Object.entries(report.expenseByCategory as Record<string, number>).sort(([, a], [, b]) => b - a).map(([cat, amt]) => (
                      <tr key={cat}>
                        <td>{CATEGORY_LABELS[cat] || cat}</td>
                        <td style={{ color: 'var(--danger)', fontWeight: 'bold' }}>{amt.toLocaleString()} ╪ش.┘à</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </SectionCard>
          </div>

          {/* Top Payers + Sub breakdown */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
            <SectionCard title="╪ث╪╣┘┘ë 5 ╪ث╪╣╪╢╪د╪ة ╪»┘╪╣╪د┘ï">
              {!report.topPayers || report.topPayers.length === 0 ? (
                <div style={{ color: 'var(--text-muted)' }}>┘╪د ╪ز┘ê╪ش╪» ╪ذ┘è╪د┘╪د╪ز</div>
              ) : (
                <table className="data-table">
                  <thead><tr><th>#</th><th>╪د┘╪╣╪╢┘ê</th><th>╪د┘╪ح╪ش┘à╪د┘┘è</th></tr></thead>
                  <tbody>
                    {report.topPayers.map((p: any, i: number) => (
                      <tr key={i}>
                        <td>{i + 1}</td>
                        <td style={{ fontWeight: 'bold' }}>{p.name}</td>
                        <td style={{ color: 'var(--success)', fontWeight: 'bold' }}>{p.total.toLocaleString()} ╪ش.┘à</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </SectionCard>
            <SectionCard title="╪ص╪د┘╪ر ╪د┘╪د╪┤╪ز╪▒╪د┘â╪د╪ز">
              <div style={{ marginBottom: '10px', fontSize: '13px' }}>
                ╪ح┘è╪▒╪د╪» ╪د┘╪د╪┤╪ز╪▒╪د┘â╪د╪ز: <strong style={{ color: 'var(--success)' }}>{report.subscriptions.revenue.toLocaleString()} ╪ش.┘à</strong>
              </div>
              {Object.keys(report.subscriptions.statusBreakdown).length === 0 ? (
                <div style={{ color: 'var(--text-muted)' }}>┘╪د ╪ز┘ê╪ش╪» ╪د╪┤╪ز╪▒╪د┘â╪د╪ز</div>
              ) : (
                <table className="data-table">
                  <thead><tr><th>╪د┘╪ص╪د┘╪ر</th><th>╪د┘╪╣╪»╪»</th></tr></thead>
                  <tbody>
                    {Object.entries(report.subscriptions.statusBreakdown as Record<string, number>).map(([status, count]) => (
                      <tr key={status}>
                        <td><span className={`badge ${status === 'active' ? 'badge-success' : status === 'expired' ? 'badge-danger' : 'badge-warning'}`}>{STATUS_LABELS[status] || status}</span></td>
                        <td style={{ fontWeight: 'bold' }}>{count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </SectionCard>
          </div>

          {/* Coach Salaries */}
          <SectionCard title="╪▒┘ê╪د╪ز╪ذ ╪د┘┘â╪ذ╪د╪ز┘">
            <div style={{ display: 'flex', gap: '24px', marginBottom: '14px', flexWrap: 'wrap', fontSize: '13px' }}>
              <span>╪د┘┘à╪│╪ز╪ص┘é: <strong style={{ color: 'var(--warning)' }}>{report.coachSalaries.totalDue.toLocaleString()} ╪ش.┘à</strong></span>
              <span>╪د┘┘à╪»┘┘ê╪╣: <strong style={{ color: 'var(--success)' }}>{report.coachSalaries.totalPaid.toLocaleString()} ╪ش.┘à</strong></span>
              <span>╪د┘┘à╪ز╪ذ┘é┘è: <strong style={{ color: 'var(--danger)' }}>{(report.coachSalaries.totalDue - report.coachSalaries.totalPaid).toLocaleString()} ╪ش.┘à</strong></span>
            </div>
            {report.coachSalaries.list.length === 0 ? (
              <div style={{ color: 'var(--text-muted)' }}>┘╪د ╪ز┘ê╪ش╪» ╪▒┘ê╪د╪ز╪ذ</div>
            ) : (
              <div className="table-container">
                <table className="data-table">
                  <thead><tr><th>╪د┘┘â╪د╪ذ╪ز┘</th><th>╪د┘┘à╪│╪ز╪ص┘é</th><th>╪د┘┘à╪»┘┘ê╪╣</th><th>╪د┘┘à╪ز╪ذ┘é┘è</th><th>╪د┘╪ص╪د┘╪ر</th></tr></thead>
                  <tbody>
                    {report.coachSalaries.list.map((cs: any) => (
                      <tr key={cs._id}>
                        <td style={{ fontWeight: 'bold' }}>{cs.coach?.name || '-'}</td>
                        <td>{cs.salaryAmount.toLocaleString()} ╪ش.┘à</td>
                        <td style={{ color: 'var(--success)', fontWeight: 'bold' }}>{cs.paidAmount.toLocaleString()} ╪ش.┘à</td>
                        <td style={{ color: cs.remainingAmount > 0 ? 'var(--warning)' : 'var(--text-muted)' }}>{cs.remainingAmount.toLocaleString()} ╪ش.┘à</td>
                        <td><span className={`badge ${cs.status === 'PAID' ? 'badge-success' : cs.status === 'PARTIAL' ? 'badge-warning' : 'badge-danger'}`}>{STATUS_LABELS[cs.status] || cs.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>

          {/* New Members */}
          {report.members.newCount > 0 && (
            <SectionCard title={`╪د┘╪ث╪╣╪╢╪د╪ة ╪د┘╪ش╪»╪» (${report.members.newCount})`}>
              <div className="table-container">
                <table className="data-table">
                  <thead><tr><th>╪د┘╪د╪│┘à</th><th>╪د┘┘ç╪د╪ز┘</th><th>╪ز╪د╪▒┘è╪« ╪د┘╪ز╪│╪ش┘è┘</th></tr></thead>
                  <tbody>
                    {report.members.list.map((m: any) => (
                      <tr key={m._id}>
                        <td style={{ fontWeight: 'bold' }}>{m.name}</td>
                        <td>{m.phone}</td>
                        <td>{new Date(m.createdAt).toLocaleDateString('ar-EG')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          )}

          {/* Subscriptions List */}
          {report.subscriptions.list.length > 0 && (
            <SectionCard title={`╪د┘╪د╪┤╪ز╪▒╪د┘â╪د╪ز ╪د┘┘à╪│╪ش┘╪ر (${report.subscriptions.count})`}>
              <div className="table-container">
                <table className="data-table">
                  <thead><tr><th>╪د┘╪╣╪╢┘ê</th><th>╪د┘╪«╪╖╪ر</th><th>┘à┘</th><th>╪ح┘┘ë</th><th>╪د┘┘à╪ذ┘╪║</th><th>╪د┘╪ص╪د┘╪ر</th></tr></thead>
                  <tbody>
                    {report.subscriptions.list.map((s: any) => (
                      <tr key={s._id}>
                        <td style={{ fontWeight: 'bold' }}>{(s.member as any)?.name || '-'}</td>
                        <td>{(s.plan as any)?.name || '-'}</td>
                        <td>{new Date(s.startDate).toLocaleDateString('ar-EG')}</td>
                        <td>{new Date(s.endDate).toLocaleDateString('ar-EG')}</td>
                        <td style={{ color: 'var(--success)', fontWeight: 'bold' }}>{s.pricePaid.toLocaleString()} ╪ش.┘à</td>
                        <td><span className={`badge ${s.status === 'active' ? 'badge-success' : s.status === 'expired' ? 'badge-danger' : 'badge-warning'}`}>{STATUS_LABELS[s.status] || s.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          )}
        </>
      )}
    </div>
  );
};

// ظ¤ظ¤ظ¤ Main Reports Page ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤ظ¤
const Reports = () => {
  const [activeTab, setActiveTab] = useState<'daily' | 'monthly'>('daily');

  return (
    <div className="page">
      <div className="page-header">
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            onClick={() => setActiveTab('daily')}
            style={{
              background: activeTab === 'daily'
                ? 'linear-gradient(135deg, rgba(245,158,11,0.25), rgba(245,158,11,0.12))'
                : 'linear-gradient(135deg, rgba(255,255,255,0.06), rgba(255,255,255,0.03))',
              color: activeTab === 'daily' ? '#fbbf24' : 'var(--text-muted)',
              border: activeTab === 'daily' ? '1px solid rgba(245,158,11,0.45)' : '1px solid var(--border-color)',
              borderRadius: '10px',
              padding: '9px 18px',
              fontWeight: 600,
              fontSize: '13px',
              display: 'flex',
              alignItems: 'center',
              gap: '7px',
              cursor: 'pointer',
              boxShadow: activeTab === 'daily' ? '0 2px 12px rgba(245,158,11,0.2)' : 'none',
              transition: 'all 0.2s ease',
            }}
          >
            <CalendarDaysIcon style={{ width: '16px', height: '16px' }} />
            ╪ز┘é╪▒┘è╪▒ ┘è┘ê┘à┘è
          </button>
          <button
            onClick={() => setActiveTab('monthly')}
            style={{
              background: activeTab === 'monthly'
                ? 'linear-gradient(135deg, rgba(99,102,241,0.25), rgba(99,102,241,0.12))'
                : 'linear-gradient(135deg, rgba(255,255,255,0.06), rgba(255,255,255,0.03))',
              color: activeTab === 'monthly' ? '#818cf8' : 'var(--text-muted)',
              border: activeTab === 'monthly' ? '1px solid rgba(99,102,241,0.45)' : '1px solid var(--border-color)',
              borderRadius: '10px',
              padding: '9px 18px',
              fontWeight: 600,
              fontSize: '13px',
              display: 'flex',
              alignItems: 'center',
              gap: '7px',
              cursor: 'pointer',
              boxShadow: activeTab === 'monthly' ? '0 2px 12px rgba(99,102,241,0.2)' : 'none',
              transition: 'all 0.2s ease',
            }}
          >
            <ChartBarSquareIcon style={{ width: '16px', height: '16px' }} />
            ╪ز┘é╪▒┘è╪▒ ╪┤┘ç╪▒┘è
          </button>
        </div>
        <h1>╪د┘╪ز┘é╪د╪▒┘è╪▒</h1>
      </div>

      {activeTab === 'daily'   && <DailyReportPanel />}
      {activeTab === 'monthly' && <MonthlyReportPanel />}
    </div>
  );
};

export default Reports;
