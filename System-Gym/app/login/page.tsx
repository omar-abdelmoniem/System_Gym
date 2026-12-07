'use client';
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../context/AuthContext';
import BrandLogo from '../../components/BrandLogo';
import ThemeToggle from '../../components/ThemeToggle';

const DEMO_ACCOUNTS = [
  {
    label: 'حساب المدير (Admin — كامل الصلاحيات)',
    username: 'admin',
    password: 'admin123',
    badge: 'ADMIN',
    accent: 'var(--accent-purple)',
  },
  {
    label: 'حساب كاشير تجريبي (وردية BOYS)',
    username: 'demo_cashier_boys',
    password: 'demo1234',
    badge: 'CASHIER',
    accent: '#00d4ff',
  },
];

const Login = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(username.trim(), password);
      router.push('/');
    } catch (err: any) {
      if (!err.response) {
        setError('تعذر الاتصال بالسيرفر (جاري إيقاظ الخدمة)... اضغط ENTER للمحاولة مرة أخرى');
      } else {
        setError(err.response?.data?.message || 'اليوزرنيم أو الباسورد غلط');
      }
    } finally {
      setLoading(false);
    }
  };

  const fillDemoAccount = (demoUsername: string, demoPassword: string) => {
    setUsername(demoUsername);
    setPassword(demoPassword);
    setError('');
  };

  return (
    <div className="login-page">
      {/* Theme Toggle */}
      <div style={{ position: 'absolute', top: 20, left: 20, zIndex: 10 }}>
        <ThemeToggle />
      </div>

      {/* Background Orbs */}
      <div className="login-orb login-orb-1" />
      <div className="login-orb login-orb-2" />

      <form className="login-card" onSubmit={handleSubmit} autoComplete="off">
        {/* Logo */}
        <div className="login-logo-wrap">
          <div className="login-logo-ring" />
          <div className="login-logo-ring-2" />
          <div className="login-logo-icon">
            <BrandLogo size={84} />
          </div>
        </div>

        <div className="login-gym-name">Gym Management System</div>
        <div className="login-subtitle">نظام إدارة الجيم — تسجيل دخول</div>

        {error && <div className="error-msg">{error}</div>}

        <div className="login-form-group">
          <label>اليوزرنيم</label>
          <input
            className="login-input"
            value={username}
            onChange={e => setUsername(e.target.value)}
            required
            autoFocus
            autoComplete="username"
            placeholder="أدخل اليوزرنيم"
          />
        </div>

        <div className="login-form-group">
          <label>الباسورد</label>
          <input
            className="login-input"
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            placeholder="أدخل الباسورد"
          />
        </div>

        <button type="submit" className="login-btn" disabled={loading}>
          {loading ? (
            <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
              <span style={{ width: '16px', height: '16px', border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spinRing 0.8s linear infinite', display: 'inline-block' }} />
              جاري الدخول...
            </span>
          ) : 'ENTER'}
        </button>

        {/* Demo Credentials Box for HR / Evaluators */}
        <div
          className="gym-demo-box"
          style={{
            marginTop: '22px',
            padding: '14px',
            borderRadius: '14px',
            background: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(255, 255, 255, 0.09)',
            textAlign: 'right',
          }}
        >
          <div
            className="gym-demo-title"
            style={{
              fontSize: '12px',
              fontWeight: 700,
              color: 'var(--text-secondary)',
              marginBottom: '10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span>بيانات الدخول التجريبية (HR / Demo)</span>
            <span style={{ fontSize: '10.5px', color: '#8c90a4', fontWeight: 500 }}>اضغط للتعبئة</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.username}
                type="button"
                className="gym-demo-item"
                onClick={() => fillDemoAccount(acc.username, acc.password)}
                style={{
                  width: '100%',
                  textAlign: 'right',
                  padding: '9px 12px',
                  borderRadius: '10px',
                  background: 'rgba(18, 19, 30, 0.85)',
                  border: '1px solid rgba(255, 255, 255, 0.07)',
                  color: '#f3f4f6',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                }}
              >
                <div>
                  <div className="gym-demo-item-label" style={{ fontSize: '11.5px', fontWeight: 700, color: '#e5e7eb' }}>
                    {acc.label}
                  </div>
                  <div
                    style={{
                      fontSize: '11.5px',
                      color: '#9ca3af',
                      fontFamily: 'monospace',
                      direction: 'ltr',
                      textAlign: 'right',
                      marginTop: '2px',
                    }}
                  >
                    {acc.username} / {acc.password}
                  </div>
                </div>
                <span
                  style={{
                    fontSize: '10px',
                    fontWeight: 800,
                    padding: '3px 8px',
                    borderRadius: '6px',
                    color: acc.accent,
                    background: 'rgba(255, 255, 255, 0.09)',
                    flexShrink: 0,
                  }}
                >
                  {acc.badge}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div style={{ marginTop: '18px', fontSize: '11px', color: '#4a4d66', letterSpacing: '1px' }}>
          GYM MANAGEMENT SYSTEM v2.4
        </div>
      </form>
    </div>
  );
};

export default Login;
