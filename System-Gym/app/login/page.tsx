'use client';
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogIn, KeyRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import BrandLogo from '../../components/BrandLogo';
import LanguageToggle from '../../components/LanguageToggle';

const Login = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const { isAr, pick } = useLanguage();
  const router = useRouter();

  const demoAccounts = [
    {
      label: pick('حساب المدير (Admin — كامل الصلاحيات)', 'Admin Account (Full Access)'),
      username: 'admin',
      password: 'admin123',
      badge: 'ADMIN',
      accent: '#a3e635',
    },
    {
      label: pick('حساب كاشير تجريبي (وردية BOYS)', 'Demo Cashier (BOYS Shift)'),
      username: 'demo_cashier_boys',
      password: 'demo1234',
      badge: 'CASHIER',
      accent: '#4ade80',
    },
  ];

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(username.trim(), password);
      router.push('/');
    } catch (err: any) {
      if (!err.response) {
        setError(
          pick(
            'تعذر الاتصال بالسيرفر (جاري إيقاظ الخدمة)... اضغط دخول مرة أخرى',
            'Unable to reach server (waking service up)... Press Sign In again'
          )
        );
      } else {
        setError(err.response?.data?.message || pick('اليوزرنيم أو الباسورد غير صحيح', 'Invalid username or password'));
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
      {/* Language Switcher */}
      <div style={{ position: 'absolute', top: 20, left: 20, zIndex: 10 }}>
        <LanguageToggle compact />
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
        <div className="login-subtitle">
          {pick('نظام إدارة الجيم — تسجيل الدخول', 'Club Operations — Staff Sign In')}
        </div>

        {error && <div className="error-msg">{error}</div>}

        <div className="login-form-group" style={{ textAlign: isAr ? 'right' : 'left' }}>
          <label>{pick('اسم المستخدم', 'Username')}</label>
          <input
            className="login-input"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            autoFocus
            autoComplete="username"
            placeholder={pick('أدخل اسم المستخدم', 'Enter username')}
          />
        </div>

        <div className="login-form-group" style={{ textAlign: isAr ? 'right' : 'left' }}>
          <label>{pick('كلمة المرور', 'Password')}</label>
          <input
            className="login-input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            placeholder={pick('أدخل كلمة المرور', 'Enter password')}
          />
        </div>

        <button type="submit" className="login-btn" disabled={loading}>
          {loading ? (
            <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <span
                style={{
                  width: 16,
                  height: 16,
                  border: '2px solid rgba(7,16,4,0.3)',
                  borderTopColor: '#071004',
                  borderRadius: '50%',
                  animation: 'spinRing 0.8s linear infinite',
                  display: 'inline-block',
                }}
              />
              {pick('جاري الدخول...', 'Signing in...')}
            </span>
          ) : (
            <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <LogIn size={17} strokeWidth={2.3} />
              <span>{pick('تسجيل الدخول', 'SIGN IN')}</span>
            </span>
          )}
        </button>

        {/* Demo Credentials */}
        <div
          className="gym-demo-box"
          style={{
            marginTop: '22px',
            padding: '14px',
            borderRadius: '14px',
            background: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            textAlign: isAr ? 'right' : 'left',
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
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <KeyRound size={13} style={{ color: '#a3e635' }} />
              {pick('بيانات الدخول التجريبية', 'Demo Accounts')}
            </span>
            <span style={{ fontSize: '10.5px', color: '#8b9bb4', fontWeight: 500 }}>
              {pick('اضغط للتعبئة', 'Click to fill')}
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {demoAccounts.map((acc) => (
              <button
                key={acc.username}
                type="button"
                className="gym-demo-item"
                onClick={() => fillDemoAccount(acc.username, acc.password)}
                style={{
                  width: '100%',
                  textAlign: isAr ? 'right' : 'left',
                  padding: '9px 12px',
                  borderRadius: '10px',
                  background: 'rgba(14, 20, 27, 0.85)',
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
                      textAlign: isAr ? 'right' : 'left',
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
                    background: 'rgba(163, 230, 53, 0.1)',
                    flexShrink: 0,
                  }}
                >
                  {acc.badge}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div style={{ marginTop: '18px', fontSize: '11px', color: '#64748b', letterSpacing: '1px' }}>
          GYM MANAGEMENT SYSTEM v2.5
        </div>
      </form>
    </div>
  );
};

export default Login;
