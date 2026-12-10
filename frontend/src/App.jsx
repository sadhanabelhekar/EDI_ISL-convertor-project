import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { api } from "./api";
import Footer from "./components/Footer";
import Navbar from "./components/Navbar";
import TopBar from "./components/TopBar";
import AboutPage from "./pages/AboutPage";
import CollectDataPage from "./pages/CollectDataPage";
import ContactPage from "./pages/ContactPage";
import DisclaimerPage from "./pages/DisclaimerPage";
import FaqPage from "./pages/FaqPage";
import FeedbackPage from "./pages/FeedbackPage";
import HistoryPage from "./pages/HistoryPage";
import HomePage from "./pages/HomePage";
import LearnPage from "./pages/LearnPage";
import LiveTranslatePage from "./pages/LiveTranslatePage";
import NotFoundPage from "./pages/NotFoundPage";
import PrivacyPage from "./pages/PrivacyPage";
import SitemapPage from "./pages/SitemapPage";
import { I18nProvider, useI18n } from "./i18n/I18nContext";
import {
  A11Y_STORAGE_KEY,
  applyA11yToDocument,
  DEFAULT_A11Y_SETTINGS,
  readStoredA11ySettings,
  sanitizeA11ySettings,
  saveA11ySettings,
} from "./a11y/a11ySettings";

const THEME_STORAGE_KEY = "samwaad_theme";

const PAGE_TITLE_KEYS = {
  home: "pages.home",
  translate: "pages.translate",
  learn: "pages.learn",
  collect: "pages.collect",
  history: "pages.history",
  about: "pages.about",
  faq: "pages.faq",
  feedback: "pages.feedback",
  privacy: "pages.privacy",
  disclaimer: "pages.disclaimer",
  contact: "pages.contact",
  sitemap: "pages.sitemap",
  "not-found": "pages.notFound",
};

function getSystemPrefersDark() {
  return (
    typeof window !== "undefined" &&
    Boolean(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches)
  );
}

function readStoredThemeOverride() {
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    return val === "light" || val === "dark" ? val : null;
  } catch {
    return null;
  }
}

function resolveEffectiveTheme(override) {
  if (override === "light" || override === "dark") return override;
  return getSystemPrefersDark() ? "dark" : "light";
}

const KNOWN_PAGES = new Set([
  "home",
  "translate",
  "learn",
  "collect",
  "history",
  "about",
  "faq",
  "feedback",
  "privacy",
  "disclaimer",
  "contact",
  "sitemap",
]);

function AppShell() {
  const { t } = useI18n();
  const [themeOverride, setThemeOverride] = useState(readStoredThemeOverride);
  const [resolvedTheme, setResolvedTheme] = useState(() =>
    resolveEffectiveTheme(readStoredThemeOverride())
  );
  const [a11ySettings, setA11ySettings] = useState(readStoredA11ySettings);
  const [mobileOpen, setMobileOpen] = useState(false);

  const [activePage, setActivePage] = useState("home");
  const [previousPage, setPreviousPage] = useState("home");
  const [backendStatus, setBackendStatus] = useState(null);
  const [historyItems, setHistoryItems] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [toasts, setToasts] = useState([]);

  const navigatePage = useCallback(
    (nextPage) => {
      if (!nextPage || nextPage === activePage) return;
      if (KNOWN_PAGES.has(activePage)) {
        setPreviousPage(activePage);
      }
      setActivePage(KNOWN_PAGES.has(nextPage) ? nextPage : "not-found");
    },
    [activePage]
  );

  const syncThemeDocument = useCallback((override) => {
    const effective = resolveEffectiveTheme(override);
    setResolvedTheme(effective);
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) {
      meta.content = override || "light dark";
    }
    document.documentElement.dataset.theme = effective;
  }, []);

  useEffect(() => {
    syncThemeDocument(themeOverride);
  }, [themeOverride, syncThemeDocument]);

  useEffect(() => {
    applyA11yToDocument(a11ySettings);
  }, [a11ySettings]);

  const updateA11ySettings = useCallback((nextSettings) => {
    const clean = sanitizeA11ySettings(nextSettings);
    setA11ySettings(clean);
    saveA11ySettings(clean);
    applyA11yToDocument(clean);
  }, []);

  const resetA11ySettings = useCallback(() => {
    const clean = { ...DEFAULT_A11Y_SETTINGS };
    setA11ySettings(clean);
    saveA11ySettings(clean);
    applyA11yToDocument(clean);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    const onMediaChange = () => {
      if (!readStoredThemeOverride()) {
        syncThemeDocument(null);
      }
    };
    const onStorage = (e) => {
      if (e.key === THEME_STORAGE_KEY) {
        const nextOverride = e.newValue === "light" || e.newValue === "dark" ? e.newValue : null;
        setThemeOverride(nextOverride);
        syncThemeDocument(nextOverride);
      } else if (e.key === A11Y_STORAGE_KEY) {
        setA11ySettings(readStoredA11ySettings());
      }
    };
    mq?.addEventListener?.("change", onMediaChange);
    window.addEventListener("storage", onStorage);
    return () => {
      mq?.removeEventListener?.("change", onMediaChange);
      window.removeEventListener("storage", onStorage);
    };
  }, [syncThemeDocument]);

  const toggleTheme = useCallback(() => {
    const currentlyDark = resolvedTheme === "dark";
    const target = currentlyDark ? "light" : "dark";
    const systemDark = getSystemPrefersDark();
    const matchesSystem = (target === "dark" && systemDark) || (target === "light" && !systemDark);

    try {
      if (matchesSystem) {
        localStorage.removeItem(THEME_STORAGE_KEY);
        setThemeOverride(null);
      } else {
        localStorage.setItem(THEME_STORAGE_KEY, target);
        setThemeOverride(target);
      }
    } catch {
      setThemeOverride(target);
    }
  }, [resolvedTheme]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(({ title, message, tone = "info" }) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { id, title, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const refreshHealth = useCallback(async () => {
    try {
      const data = await api.getHealth();
      setBackendStatus(data);
    } catch {
      setBackendStatus(null);
    }
  }, []);

  const refreshHistory = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError("");
    try {
      const data = await api.getHistory();
      setHistoryItems(data.items || []);
    } catch (err) {
      setHistoryError(err.message);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    const titleKey = PAGE_TITLE_KEYS[activePage];
    document.title = titleKey ? t(titleKey) : t("app.brandTitle");
  }, [activePage, t]);

  useEffect(() => {
    refreshHealth();
    refreshHistory();
    const timer = setInterval(refreshHealth, 15000);
    return () => clearInterval(timer);
  }, [refreshHealth, refreshHistory]);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--sm-bg)] text-[var(--sm-text)]">
      <a href="#main-content" className="skip-link">
        {t("app.skipToMain")}
      </a>

      <TopBar
        resolvedTheme={resolvedTheme}
        onToggleTheme={toggleTheme}
        mobileOpen={mobileOpen}
        onToggleMobileMenu={() => setMobileOpen((prev) => !prev)}
        a11ySettings={a11ySettings}
        onChangeA11ySettings={updateA11ySettings}
        onResetA11ySettings={resetA11ySettings}
      />

      <div className="flex min-w-0 flex-1 flex-col lg:flex-row">
        <Navbar
          activePage={activePage}
          onNavigate={navigatePage}
          backendStatus={backendStatus}
          mobileOpen={mobileOpen}
          onCloseMobileMenu={() => setMobileOpen(false)}
        />

        <div className="flex min-w-0 flex-1 flex-col justify-between">
          <main
            id="main-content"
            tabIndex={-1}
            className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
          >
            {activePage === "home" && (
              <HomePage
                onStartTranslating={() => navigatePage("translate")}
                onOpenAbout={() => navigatePage("about")}
                onOpenCollect={() => navigatePage("collect")}
                onOpenLearn={() => navigatePage("learn")}
                backendStatus={backendStatus}
              />
            )}
            {activePage === "translate" && (
              <LiveTranslatePage
                backendStatus={backendStatus}
                onHistoryUpdated={refreshHistory}
                onNotify={notify}
              />
            )}
            {activePage === "learn" && (
              <LearnPage
                backendStatus={backendStatus}
                onStartTranslating={() => navigatePage("translate")}
              />
            )}
            {activePage === "collect" && (
              <CollectDataPage
                backendStatus={backendStatus}
                onModelsRetrained={refreshHealth}
                onNotify={notify}
              />
            )}
            {activePage === "history" && (
              <HistoryPage
                historyItems={historyItems}
                loading={historyLoading}
                error={historyError}
                onRefresh={refreshHistory}
                onCleared={() => setHistoryItems([])}
                onNotify={notify}
                onStartTranslating={() => navigatePage("translate")}
              />
            )}
            {activePage === "about" && <AboutPage />}
            {activePage === "faq" && <FaqPage />}
            {activePage === "feedback" && <FeedbackPage />}
            {activePage === "privacy" && <PrivacyPage />}
            {activePage === "disclaimer" && <DisclaimerPage />}
            {activePage === "contact" && <ContactPage onNavigate={navigatePage} />}
            {activePage === "sitemap" && <SitemapPage onNavigate={navigatePage} />}
            {!KNOWN_PAGES.has(activePage) && (
              <NotFoundPage
                canGoBack={Boolean(previousPage && KNOWN_PAGES.has(previousPage))}
                onBackPrevious={() =>
                  navigatePage(KNOWN_PAGES.has(previousPage) ? previousPage : "home")
                }
                onBackDashboard={() => navigatePage("home")}
              />
            )}
          </main>

          <Footer onNavigate={navigatePage} />
        </div>
      </div>

      {/* Non-intrusive Toast Region */}
      {toasts.length > 0 && (
        <div
          role="region"
          aria-label={t("app.notificationsLabel")}
          aria-live="polite"
          className="fixed right-4 bottom-4 z-50 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2"
        >
          {toasts.map((toast) => {
            const isError = toast.tone === "error";
            const isSuccess = toast.tone === "success";
            return (
              <div
                key={toast.id}
                className={`flex items-start gap-3 rounded-xl border p-3.5 shadow-lg backdrop-blur-sm ${
                  isError
                    ? "border-[var(--sm-danger-border)] bg-[var(--sm-danger-bg)] text-[var(--sm-danger-text)]"
                    : isSuccess
                    ? "border-[var(--sm-success-border)] bg-[var(--sm-success-bg)] text-[var(--sm-success-text)]"
                    : "border-[var(--sm-border)] bg-[var(--sm-surface)] text-[var(--sm-text)]"
                }`}
              >
                {isError ? (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                ) : isSuccess ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sm-accent)]" aria-hidden="true" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold">{toast.title}</div>
                  {toast.message && (
                    <p className="mt-0.5 text-xs text-[var(--sm-muted)]">{toast.message}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label={t("app.dismissNotification", { title: toast.title })}
                  className="rounded-md p-1 text-[var(--sm-muted)] hover:bg-[var(--sm-surface-elevated)] hover:text-[var(--sm-text)]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <AppShell />
    </I18nProvider>
  );
}
