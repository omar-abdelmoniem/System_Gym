'use client';
import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import { useFastQuery, prefetchData } from '../lib/swr';
import BrandLogo from './BrandLogo';
import {
  Squares2X2Icon,
  UsersIcon,
  TicketIcon,
  QrCodeIcon,
  ShoppingCartIcon,
  ChartBarSquareIcon,
  BanknotesIcon,
  ClipboardDocumentListIcon,
  ClockIcon,
  ArrowRightOnRectangleIcon,
  UserGroupIcon,
  AcademicCapIcon,
  ReceiptRefundIcon,
  SparklesIcon,
} from '@heroicons/react/24/outline';

const Sidebar = () => {
  const { cashier, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  // Live expiring subscriptions count from API
  const { data: statsData } = useFastQuery('/reports/dashboard');
  const expiringCount: number = statsData?.expiringSoon ?? 0;

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  const navLinks = [
    { href: '/',              icon: <Squares2X2Icon />,            label: 'الرئيسية',      prefetchUrls: ['/reports/dashboard'] },
    { href: '/members',       icon: <UsersIcon />,                 label: 'الأعضاء',       prefetchUrls: ['/members'] },
    { href: '/subscriptions', icon: <TicketIcon />,                label: 'الاشتراكات',    prefetchUrls: ['/subscriptions', '/subscriptions/plans', '/members'] },
    { href: '/expiring-soon', icon: <ClockIcon />,                 label: 'تنتهي قريباً',  badge: expiringCount, prefetchUrls: ['/subscriptions/expiring-soon?days=7'] },
    { href: '/attendance',    icon: <QrCodeIcon />,                label: 'الحضور / QR',   prefetchUrls: ['/attendance', '/members', '/single-visits?date=today'] },
    { href: '/payments',      icon: <BanknotesIcon />,             label: 'المالية',       prefetchUrls: ['/payments', '/payments/stats'] },
    { href: '/expenses',      icon: <ReceiptRefundIcon />,         label: 'المصروفات',     prefetchUrls: ['/expenses'] },
    { href: '/coaches',       icon: <AcademicCapIcon />,           label: 'الكباتن',       prefetchUrls: ['/coaches', '/coaches/salaries'] },
    { href: '/plans',         icon: <ClipboardDocumentListIcon />, label: 'الخطط',         prefetchUrls: ['/subscriptions/plans'] },
    { href: '/cashier',       icon: <ShoppingCartIcon />,          label: 'المتجر والكاشير', prefetchUrls: ['/products', '/sales'] },
    { href: '/cashier-users', icon: <UserGroupIcon />,             label: 'حسابات الكاشير', prefetchUrls: ['/auth/cashiers'] },
    { href: '/reports',       icon: <ChartBarSquareIcon />,        label: 'التقارير',      prefetchUrls: ['/reports/monthly', '/reports/daily'] },
    { href: '/ai-assistant',  icon: <SparklesIcon />,              label: 'المساعد الذكي', prefetchUrls: ['/ai/churn-risk', '/ai/peak-hours'] },
  ];

  const handleLinkHover = (urls?: string[]) => {
    if (urls && Array.isArray(urls)) {
      urls.forEach(url => prefetchData(url));
    }
  };

  return (
    <aside className="gympro-sidebar">
      {/* Brand Header */}
      <div className="gympro-brand">
        <div
          className="gympro-logo-box"
          style={{
            width: 44,
            height: 44,
            background: 'transparent',
            boxShadow: '0 6px 18px rgba(99, 102, 241, 0.35)',
            borderRadius: 12,
          }}
        >
          <BrandLogo size={44} />
        </div>
        <div className="gympro-brand-info" style={{ minWidth: 0 }}>
          <div
            className="gympro-brand-title"
            style={{
              fontSize: '13.5px',
              lineHeight: 1.25,
              letterSpacing: '0.2px',
              background: 'linear-gradient(135deg, #ffffff 0%, #c7d2fe 60%, #67e8f9 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            Gym Management System
          </div>
          <div className="gympro-brand-sub">نظام إدارة الجيم</div>
        </div>
      </div>

      <div className="gympro-section-label">مساحة الإدارة</div>

      {/* Nav Links */}
      <nav className="gympro-nav">
        {navLinks.map((link) => {
          const isActive = pathname === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              onMouseEnter={() => handleLinkHover(link.prefetchUrls)}
              onTouchStart={() => handleLinkHover(link.prefetchUrls)}
              className={`gympro-nav-item ${isActive ? 'active' : ''}`}
            >
              <span className="gympro-nav-icon">
                {React.cloneElement(link.icon as React.ReactElement, { style: { width: 19, height: 19 } })}
              </span>
              <span className="gympro-nav-label">{link.label}</span>
              {link.badge !== undefined && link.badge > 0 && (
                <span className="gympro-nav-badge">{link.badge}</span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Bottom Section */}
      <div className="gympro-sidebar-bottom">
        <div className="gympro-branch-card">
          <div className="gympro-branch-name">نظام إدارة الجيم</div>
          <div className="gympro-branch-desc">
            {cashier?.shiftType === 'GIRLS' ? 'فرع الوردية المسائية · GIRLS' : cashier?.shiftType === 'BOYS' ? 'فرع الوردية الصباحية · BOYS' : 'الإدارة العامة · جميع الشفتات'}
          </div>
        </div>

        <div className="gympro-user-row">
          <button
            onClick={handleLogout}
            title="تسجيل خروج"
            className="gympro-logout-btn"
          >
            <ArrowRightOnRectangleIcon style={{ width: 18, height: 18 }} />
          </button>

          <div className="gympro-user-info">
            <div className="gympro-user-name">{cashier?.name || 'المستخدم'}</div>
            <div className="gympro-user-role">
              {cashier?.role === 'admin' ? 'أدمن' : cashier?.role === 'cashier' ? 'كاشير' : 'مدرب'}
            </div>
          </div>

          <div className="gympro-user-avatar">
            <span>{cashier?.name?.charAt(0) || 'م'}</span>
            <span className="gympro-avatar-status" />
          </div>
        </div>

        <div className="gympro-version">Gym Management System v2.4</div>
      </div>
    </aside>
  );
};

export default Sidebar;
