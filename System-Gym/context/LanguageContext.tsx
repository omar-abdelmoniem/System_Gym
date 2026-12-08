'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { Lang } from '../lib/i18n';

interface LanguageContextType {
  lang: Lang;
  dir: 'rtl' | 'ltr';
  isAr: boolean;
  setLang: (lang: Lang) => void;
  toggleLang: () => void;
  pick: <T,>(ar: T, en: T) => T;
}

const STORAGE_KEY = 'gym_lang_v1';
const DEFAULT_LANG: Lang = 'ar';

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

function applyLanguageToDom(lang: Lang) {
  if (typeof document === 'undefined') return;
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.lang = lang;
  document.documentElement.dir = dir;
  document.body.style.direction = dir;
}

export const LanguageProvider = ({ children }: { children: React.ReactNode }) => {
  const [lang, setLangState] = useState<Lang>(DEFAULT_LANG);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'ar') {
        setLangState(saved);
        applyLanguageToDom(saved);
      } else {
        applyLanguageToDom(DEFAULT_LANG);
      }
    } catch {
      applyLanguageToDom(DEFAULT_LANG);
    }
  }, []);

  const setLang = useCallback((nextLang: Lang) => {
    setLangState(nextLang);
    applyLanguageToDom(nextLang);
    try {
      localStorage.setItem(STORAGE_KEY, nextLang);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === 'ar' ? 'en' : 'ar');
  }, [lang, setLang]);

  const pick = useCallback(
    <T,>(ar: T, en: T): T => (lang === 'ar' ? ar : en),
    [lang]
  );

  return (
    <LanguageContext.Provider
      value={{
        lang,
        dir: lang === 'ar' ? 'rtl' : 'ltr',
        isAr: lang === 'ar',
        setLang,
        toggleLang,
        pick,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
};
