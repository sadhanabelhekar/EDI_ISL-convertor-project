import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { api } from "./api";
import Footer from "./components/Footer";
import Navbar from "./components/Navbar";
import TopBar from "./components/TopBar";
import AboutPage from "./pages/AboutPage";
import CollectDataPage from "./pages/CollectDataPage";
import HistoryPage from "./pages/HistoryPage";
import HomePage from "./pages/HomePage";
import LiveTranslatePage from "./pages/LiveTranslatePage";

const THEME_STORAGE_KEY = "samwaad_theme";

const PAGE_TITLES = {
  home: "Dashboard | Samwaad (संवाद)",
  translate: "Live Translation | Samwaad (संवाद)",
  learn: "Learn ISL | Samwaad (संवाद)",
  collect: "Contribute Signs | Samwaad (संवाद)",
  history: "Translation History | Samwaad (संवाद)",
  about: "About | Samwaad (संवाद)",
  faq: "FAQ | Samwaad (संवाद)",
  feedback: "Feedback | Samwaad (संवाद)",
  privacy: "Privacy Policy | Samwaad (संवाद)",
  disclaimer: "Disclaimer | Samwaad (संवाद)",
  contact: "Contact | Samwaad (संवाद)",
  sitemap: "Sitemap | Samwaad (संवाद)",
  "not-found": "Page Not Found | Samwaad (संवाद)",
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

function PhasePlaceholderSection({ title, description, onBackHome }) {
  return (
    <section className="sm-card rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-6 shadow-xs">
      <h1 className="text-xl font-bold text-[var(--sm-text)]">{title}</h1>
      <p className="mt-2 text-sm text-[var(--sm-muted)]">{description}</p>
      <button
        type="button"
        onClick={onBackHome}
        className="mt-4 inline-flex items-center rounded-xl bg-[var(--sm-primary-btn)] px-4 py-2 text-xs font-semibold text-[var(--sm-primary-text)] hover:bg-[var(--sm-primary-btn-hover)]"
      >
        Back to Dashboard
      </button>
    </section>
  );
}

export default function App() {
  const [themeOverride, setThemeOverride] = useState(readStoredThemeOverride);
  const [resolvedTheme, setResolvedTheme] = useState(() =>
    resolveEffectiveTheme(readStoredThemeOverride())
  );
  const [mobileOpen, setMobileOpen] = useState(false);

  const [activePage, setActivePage] = useState("home");
  const [backendStatus, setBackendStatus] = useState(null);
  const [historyItems, setHistoryItems] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [toasts, setToasts] = useState([]);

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
    document.title = PAGE_TITLES[activePage] || "Samwaad (संवाद)";
  }, [activePage]);

  useEffect(() => {
    refreshHealth();
    refreshHistory();
    const timer = setInterval(refreshHealth, 15000);
    return () => clearInterval(timer);
  }, [refreshHealth, refreshHistory]);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--sm-bg)] text-[var(--sm-text)]">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <TopBar
        resolvedTheme={resolvedTheme}
        onToggleTheme={toggleTheme}
        mobileOpen={mobileOpen}
        onToggleMobileMenu={() => setMobileOpen((prev) => !prev)}
      />

      <div className="flex min-w-0 flex-1 flex-col lg:flex-row">
        <Navbar
          activePage={activePage}
          onNavigate={setActivePage}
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
                onStartTranslating={() => setActivePage("translate")}
                onOpenAbout={() => setActivePage("about")}
                onOpenCollect={() => setActivePage("collect")}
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
              />
            )}
            {activePage === "about" && <AboutPage />}
            {(activePage === "learn" ||
              activePage === "faq" ||
              activePage === "feedback" ||
              activePage === "privacy" ||
              activePage === "disclaimer" ||
              activePage === "contact" ||
              activePage === "sitemap" ||
              activePage === "not-found") && (
              <PhasePlaceholderSection
                title={PAGE_TITLES[activePage]?.split("|")[0]?.trim() || "Section"}
                description="This section shell is wired into Samwaad navigation and will be built with full content and custom illustrations in Phase 4."
                onBackHome={() => setActivePage("home")}
              />
            )}
          </main>

          <Footer onNavigate={setActivePage} />
        </div>
      </div>

      {/* Non-intrusive Toast Region */}
      {toasts.length > 0 && (
        <div
          role="region"
          aria-label="Notifications"
          aria-live="polite"
          className="fixed right-4 bottom-4 z-50 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2"
        >
          {toasts.map((t) => {
            const isError = t.tone === "error";
            const isSuccess = t.tone === "success";
            return (
              <div
                key={t.id}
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
                  <div className="text-xs font-semibold">{t.title}</div>
                  {t.message && <p className="mt-0.5 text-xs text-[var(--sm-muted)]">{t.message}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(t.id)}
                  aria-label={`Dismiss notification: ${t.title}`}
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
