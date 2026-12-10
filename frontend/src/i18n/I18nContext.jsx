import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import en from "../locales/en.json";
import hi from "../locales/hi.json";

export const LANG_STORAGE_KEY = "samwaad_lang";
const LOCALES = { en, hi };

function normalizeLang(value) {
  return value === "hi" ? "hi" : "en";
}

function readStoredLang() {
  try {
    return normalizeLang(localStorage.getItem(LANG_STORAGE_KEY));
  } catch {
    return "en";
  }
}

function resolveKey(bundle, path) {
  if (!bundle || !path) return undefined;
  const parts = path.split(".");
  let current = bundle;
  for (const part of parts) {
    if (current == null || typeof current !== "object") return undefined;
    current = current[part];
  }
  return typeof current === "string" ? current : undefined;
}

function interpolate(template, vars) {
  if (!vars) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) =>
    vars[key] !== undefined && vars[key] !== null ? String(vars[key]) : `{{${key}}}`
  );
}

const I18nContext = createContext({
  lang: "en",
  setLang: () => {},
  toggleLang: () => {},
  t: (key) => key,
});

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(readStoredLang);

  const setLang = useCallback((nextLang) => {
    const normalized = normalizeLang(nextLang);
    setLangState(normalized);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage quota / privacy mode errors
    }
    if (typeof document !== "undefined") {
      document.documentElement.lang = normalized;
      document.documentElement.dataset.lang = normalized;
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => {
      const next = prev === "en" ? "hi" : "en";
      try {
        localStorage.setItem(LANG_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      if (typeof document !== "undefined") {
        document.documentElement.lang = next;
        document.documentElement.dataset.lang = next;
      }
      return next;
    });
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dataset.lang = lang;
  }, [lang]);

  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === LANG_STORAGE_KEY && event.newValue) {
        setLangState(normalizeLang(event.newValue));
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const t = useCallback(
    (key, vars) => {
      const bundle = LOCALES[lang] || en;
      const value = resolveKey(bundle, key) ?? resolveKey(en, key) ?? key;
      return interpolate(value, vars);
    },
    [lang]
  );

  const contextValue = useMemo(
    () => ({ lang, setLang, toggleLang, t }),
    [lang, setLang, toggleLang, t]
  );

  return <I18nContext.Provider value={contextValue}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
