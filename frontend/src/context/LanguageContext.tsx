import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { TRANSLATIONS, TranslationDict } from '../data/translations';
import { LanguagePreference } from '../data/types';

const LANG_STORAGE_KEY = 'croptrace_lang_v1';

interface LanguageContextValue {
  lang: LanguagePreference;
  setLang: (lang: LanguagePreference) => void;
  t: TranslationDict;
  tCrop: (name: string) => string;
  tVariety: (name: string) => string;
  tMandi: (name: string) => string;
  tPlot: (name: string) => string;
  tStatus: (status: string) => string;
  tDisease: (name: string) => string;
  tBuyer: (name: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function readInitialLanguage(): LanguagePreference {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'te' || saved === 'hi') return saved;
  } catch {
    // ignore storage errors
  }
  return 'en';
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<LanguagePreference>(readInitialLanguage);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = (next: LanguagePreference) => {
    setLangState(next);
    document.documentElement.lang = next;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  const value = useMemo<LanguageContextValue>(() => {
    const dict = TRANSLATIONS[lang];
    const lookup = (map: Record<string, string>, key: string) => map[key] ?? key;
    return {
      lang,
      setLang,
      t: dict,
      tCrop: (name) => lookup(dict.crops, name),
      tVariety: (name) => lookup(dict.varieties, name),
      tMandi: (name) => lookup(dict.mandis, name),
      tPlot: (name) => lookup(dict.plots, name),
      tStatus: (status) => lookup(dict.statuses, status),
      tDisease: (name) => lookup(dict.diseases, name),
      tBuyer: (name) => lookup(dict.buyers, name),
    };
  }, [lang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider');
  return ctx;
}
