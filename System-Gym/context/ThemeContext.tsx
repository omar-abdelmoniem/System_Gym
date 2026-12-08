'use client';

import React, { createContext, useContext, useEffect } from 'react';

export type ThemeMode = 'dark';

interface ThemeContextType {
  theme: ThemeMode;
  isDark: boolean;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const DEFAULT_THEME: ThemeMode = 'dark';

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function applyThemeToDom() {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', DEFAULT_THEME);
  document.documentElement.style.colorScheme = 'dark';
}

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  useEffect(() => {
    applyThemeToDom();
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme: DEFAULT_THEME,
        isDark: true,
        setTheme: () => applyThemeToDom(),
        toggleTheme: () => applyThemeToDom(),
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
};
