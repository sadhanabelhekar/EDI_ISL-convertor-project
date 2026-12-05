import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { api } from "./api";
import Navbar from "./components/Navbar";
import HomePage from "./pages/HomePage";
import LiveTranslatePage from "./pages/LiveTranslatePage";
import CollectDataPage from "./pages/CollectDataPage";
import HistoryPage from "./pages/HistoryPage";
import AboutPage from "./pages/AboutPage";

const PAGE_TITLES = {
  home: "Dashboard | SignBridge",
  translate: "Live Translation | SignBridge",
  collect: "Dataset Collector | SignBridge",
  history: "Translation History | SignBridge",
  about: "About | SignBridge",
};

export default function App() {
  const [activePage, setActivePage] = useState("home");
  const [backendStatus, setBackendStatus] = useState(null);
  const [historyItems, setHistoryItems] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [toasts, setToasts] = useState([]);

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
    document.title = PAGE_TITLES[activePage] || "SignBridge";
  }, [activePage]);

  useEffect(() => {
    refreshHealth();
    refreshHistory();
    const timer = setInterval(refreshHealth, 15000);
    return () => clearInterval(timer);
  }, [refreshHealth, refreshHistory]);

  return (
    <div className="min-h-screen bg-[#101827] text-[#F8FAFC] lg:flex">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <Navbar
        activePage={activePage}
        onNavigate={setActivePage}
        backendStatus={backendStatus}
      />

      <div className="flex min-w-0 flex-1 flex-col">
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
        </main>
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
                    ? "border-rose-500/40 bg-[#2A1520] text-rose-100"
                    : isSuccess
                    ? "border-[#14B8A6]/40 bg-[#142830] text-[#E6FFFA]"
                    : "border-[#2E415E] bg-[#1D2A3D] text-[#F8FAFC]"
                }`}
              >
                {isError ? (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                ) : isSuccess ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#14B8A6]" aria-hidden="true" />
                ) : (
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#818CF8]" aria-hidden="true" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold">{t.title}</div>
                  {t.message && <p className="mt-0.5 text-xs text-[#CBD5E1]">{t.message}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(t.id)}
                  aria-label={`Dismiss notification: ${t.title}`}
                  className="rounded-md p-1 text-[#94A3B8] hover:bg-white/10 hover:text-[#F8FAFC]"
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
