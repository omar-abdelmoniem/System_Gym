'use client';
import React, { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { subscribeNetworkLoading } from '../lib/axios';
import Sidebar from './Sidebar';
import GlobalQRScannerListener from './GlobalQRScannerListener';
import PageLoader from './PageLoader';

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const { cashier, loading, isAuthenticated } = useAuth();
  const { pick } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();
  const [routeLoading, setRouteLoading] = useState(false);
  const [networkLoading, setNetworkLoading] = useState(false);

  const isPublicRoute = pathname === '/login' || pathname?.startsWith('/member/qr/');

  useEffect(() => {
    if (!loading) {
      if (!isAuthenticated && !isPublicRoute) {
        router.replace('/login');
      } else if (isAuthenticated && pathname === '/login') {
        router.replace('/');
      }
    }
  }, [loading, isAuthenticated, isPublicRoute, pathname, router]);

  // Clear route transition bar whenever pathname finishes changing
  useEffect(() => {
    setRouteLoading(false);
  }, [pathname]);

  // Detect slow internal link navigation to show sleek top loading bar
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as HTMLElement | null)?.closest('a');
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return;

      const href = anchor.getAttribute('href');
      if (!href || !href.startsWith('/') || href.startsWith('//')) return;

      const targetPath = href.split('?')[0].split('#')[0];
      if (targetPath && targetPath !== pathname) {
        setRouteLoading(true);
      }
    };

    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, [pathname]);

  // Safety timeout so top bar never stays stuck if navigation is aborted
  useEffect(() => {
    if (!routeLoading) return;
    const t = setTimeout(() => setRouteLoading(false), 10000);
    return () => clearTimeout(t);
  }, [routeLoading]);

  // Subscribe to global Axios in-flight requests
  useEffect(() => {
    return subscribeNetworkLoading(setNetworkLoading);
  }, []);

  const showTopBar = routeLoading || networkLoading;

  if (loading && !isPublicRoute) {
    return (
      <PageLoader
        message={pick('جاري التحقق من الجلسة...', 'Verifying your session...')}
        subMessage={pick('ثوانٍ ونفتح لوحة التحكم', 'Opening workspace shortly')}
        fullScreen={true}
      />
    );
  }

  if (!loading && !isAuthenticated && !isPublicRoute) {
    return (
      <PageLoader
        message={pick('جاري التحويل لتسجيل الدخول...', 'Redirecting to login...')}
        subMessage={pick('يرجى الانتظار', 'Please wait')}
        fullScreen={true}
      />
    );
  }

  return (
    <>
      {showTopBar && (
        <div className="gym-top-progress-wrap" aria-hidden="true">
          <div className="gym-top-progress-bar" />
        </div>
      )}
      {isPublicRoute ? (
        <>{children}</>
      ) : (
        <div className="app-container">
          <GlobalQRScannerListener />
          {cashier && <Sidebar />}
          <div className="app-content">{children}</div>
        </div>
      )}
    </>
  );
}
