'use client';
import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  Ticket,
  Hourglass,
  ScanQrCode,
  Wallet,
  ReceiptText,
  Dumbbell,
  Layers,
  ShoppingBag,
  UserCog,
  BarChart3,
  Bot,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useFastQuery, prefetchData } from '../lib/swr';
import BrandLogo from './BrandLogo';

const Sidebar = () => {
  const { cashier, logout } = useAuth();
  const { isAr, pick } = useLanguage();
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
    { href: '/',              icon: LayoutDashboard, labelAr: 'الرئيسية',       labelEn: 'Dashboard',      prefetchUrls: ['/reports/dashboard'] },
    { href: '/members',       icon: Users,           labelAr: 'الأعضاء',        labelEn: 'Members',        prefetchUrls: ['/members'] },
    { href: '/subscriptions', icon: Ticket,          labelAr: 'الاشتراكات',     labelEn: 'Subscriptions',  prefetchUrls: ['/subscriptions', '/subscriptions/plans', '/members'] },
    { href: '/expiring-soon', icon: Hourglass,       labelAr: 'تنتهي قريباً',   labelEn: 'Expiring Soon',  badge: expiringCount, prefetchUrls: ['/subscriptions/expiring-soon?days=7'] },
    { href: '/attendance',    icon: ScanQrCode,      labelAr: 'الحضور / QR',    labelEn: 'Attendance',     prefetchUrls: ['/attendance', '/members', '/single-visits?date=today'] },
    { href: '/payments',      icon: Wallet,          labelAr: 'المالية',        labelEn: 'Finance',        prefetchUrls: ['/payments', '/payments/stats'] },
    { href: '/expenses',      icon: ReceiptText,     labelAr: 'المصروفات',      labelEn: 'Expenses',       prefetchUrls: ['/expenses'] },
    { href: '/coaches',       icon: Dumbbell,        labelAr: 'الكباتن',        labelEn: 'Coaches',        prefetchUrls: ['/coaches', '/coaches/salaries'] },
    { href: '/plans',         icon: Layers,          labelAr: 'الخطط',          labelEn: 'Plans',          prefetchUrls: ['/subscriptions/plans'] },
    { href: '/cashier',       icon: ShoppingBag,     labelAr: 'المتجر والكاشير', labelEn: 'POS & Store',    prefetchUrls: ['/products', '/sales'] },
    { href: '/cashier-users', icon: UserCog,         labelAr: 'حسابات الكاشير', labelEn: 'Staff Accounts', prefetchUrls: ['/auth/cashiers'] },
    { href: '/reports',       icon: BarChart3,       labelAr: 'التقارير',       labelEn: 'Reports',        prefetchUrls: ['/reports/monthly', '/reports/daily'] },
    { href: '/ai-assistant',  icon: Bot,             labelAr: 'المساعد الذكي',  labelEn: 'Smart Insights', prefetchUrls: ['/ai/churn-risk', '/ai/peak-hours'] },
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
              background: 'linear-gradient(135deg, #ffffff 0%, #d9f99d 65%, #a3e635 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            Gym Management System
          </div>
          <div className="gympro-brand-sub">{pick('نظام إدارة الجيم', 'Club Operations Suite')}</div>
        </div>
      </div>

      <div className="gympro-section-label">{pick('مساحة الإدارة', 'OPERATIONS')}</div>

      {/* Nav Links */}
      <nav className="gympro-nav">
        {navLinks.map((link) => {
          const isActive = pathname === link.href;
          const IconComponent = link.icon;
          return (
            <Link
              key={link.href}
              href={link.href}
              onMouseEnter={() => handleLinkHover(link.prefetchUrls)}
              onTouchStart={() => handleLinkHover(link.prefetchUrls)}
              className={`gympro-nav-item ${isActive ? 'active' : ''}`}
            >
              <span className="gympro-nav-icon">
                <IconComponent size={18} strokeWidth={1.85} />
              </span>
              <span className="gympro-nav-label" style={{ textAlign: isAr ? 'right' : 'left' }}>
                {isAr ? link.labelAr : link.labelEn}
              </span>
              {link.badge !== undefined && link.badge > 0 && (
                <span className="gympro-nav-badge tabular-nums">{link.badge}</span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Bottom Section */}
      <div className="gympro-sidebar-bottom">
        <div className="gympro-branch-card">
          <div className="gympro-branch-name">{pick('نظام إدارة الجيم', 'Gym Operations')}</div>
          <div className="gympro-branch-desc">
            {cashier?.shiftType === 'GIRLS'
              ? pick('الوردية المسائية · GIRLS', 'Evening Shift · GIRLS')
              : cashier?.shiftType === 'BOYS'
              ? pick('الوردية الصباحية · BOYS', 'Morning Shift · BOYS')
              : pick('الإدارة العامة · جميع الشفتات', 'Headquarters · All Shifts')}
          </div>
        </div>

        <div className="gympro-user-row">
          <button
            onClick={handleLogout}
            title={pick('تسجيل خروج', 'Sign out')}
            className="gympro-logout-btn"
          >
            <LogOut size={17} strokeWidth={1.9} />
          </button>

          <div className="gympro-user-info">
            <div className="gympro-user-name">{cashier?.name || pick('المستخدم', 'Staff')}</div>
            <div className="gympro-user-role">
              {cashier?.role === 'admin'
                ? pick('أدمن', 'Admin')
                : cashier?.role === 'cashier'
                ? pick('كاشير', 'Cashier')
                : pick('مدرب', 'Coach')}
            </div>
          </div>

          <div className="gympro-user-avatar">
            <span>{cashier?.name?.charAt(0) || (isAr ? 'م' : 'S')}</span>
            <span className="gympro-avatar-status" />
          </div>
        </div>

        <div className="gympro-version">Gym Management System v2.5</div>
      </div>
    </aside>
  );
};

export default Sidebar;
