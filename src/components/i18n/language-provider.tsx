"use client";

import * as React from "react";
import {
  SUPPORTED_LANGUAGES,
  TRANSLATIONS,
  type AppLanguage,
  type TranslationKey,
} from "@/lib/i18n/translations";

const STORAGE_KEY = "upwardrole-language";

interface LanguageContextValue {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage, persistToServer?: boolean) => void;
  t: (key: TranslationKey) => string;
}

const LanguageContext = React.createContext<LanguageContextValue>({
  language: "en-GB",
  setLanguage: () => {},
  t: (key) => TRANSLATIONS["en-GB"][key],
});

function isValidLanguage(v: string | null | undefined): v is AppLanguage {
  return SUPPORTED_LANGUAGES.some((opt) => opt.code === v);
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = React.useState<AppLanguage>("en-GB");

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (isValidLanguage(saved)) {
        setLanguageState(saved);
        document.documentElement.lang = saved;
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setLanguage = React.useCallback(
    (next: AppLanguage, persistToServer = true) => {
      setLanguageState(next);
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
        document.documentElement.lang = next;
      } catch {
        // Ignore storage errors
      }
      if (persistToServer) {
        fetch("/api/v1/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ preferredLanguage: next }),
        }).catch(() => null);
      }
    },
    []
  );

  const t = React.useCallback(
    (key: TranslationKey) => TRANSLATIONS[language]?.[key] ?? TRANSLATIONS["en-GB"][key],
    [language]
  );

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return React.useContext(LanguageContext);
}
