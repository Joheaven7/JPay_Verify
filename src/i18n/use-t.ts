'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { am } from './am';
import { en, type MessageKey } from './en';
import { om } from './om';

const dictionaries = { en, am, om };
export type Locale = keyof typeof dictionaries;

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: (key: MessageKey, replacements?: Record<string, string>) => string;
}

function readCookieLocale(): Locale {
  if (typeof document === 'undefined') return 'en';
  const match = document.cookie.match(/(?:^|; )jpay_locale=([^;]+)/);
  const value = match ? decodeURIComponent(match[1]) : 'en';
  if (value === 'am' || value === 'om') return value;
  return 'en';
}

function formatMessage(
  locale: Locale,
  key: MessageKey,
  replacements?: Record<string, string>
): string {
  let text: string = dictionaries[locale][key] ?? en[key];
  if (replacements) {
    Object.entries(replacements).forEach(([name, value]) => {
      text = text.replace(`{${name}}`, value);
    });
  }
  return text;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('en');

  useEffect(() => {
    const initial = readCookieLocale();
    setLocaleState(initial);
    document.documentElement.lang = initial;
  }, []);

  function setLocale(next: Locale) {
    setLocaleState(next);
    document.cookie = `jpay_locale=${next}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    document.documentElement.lang = next;
  }

  function t(key: MessageKey, replacements?: Record<string, string>) {
    return formatMessage(locale, key, replacements);
  }

  return React.createElement(
    I18nContext.Provider,
    { value: { locale, setLocale, t } },
    children
  );
}

export function useT() {
  const ctx = useContext(I18nContext);
  const [fallbackLocale, setFallbackLocale] = useState<Locale>('en');

  useEffect(() => {
    if (!ctx) setFallbackLocale(readCookieLocale());
  }, [ctx]);

  if (ctx) return ctx;

  return {
    locale: fallbackLocale,
    setLocale: (next: Locale) => {
      setFallbackLocale(next);
      document.cookie = `jpay_locale=${next}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
      document.documentElement.lang = next;
    },
    t: (key: MessageKey, replacements?: Record<string, string>) =>
      formatMessage(fallbackLocale, key, replacements),
  };
}
