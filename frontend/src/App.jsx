import React, { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import Navbar from "./components/Navbar";
import HomePage from "./pages/HomePage";
import LiveTranslatePage from "./pages/LiveTranslatePage";
import HistoryPage from "./pages/HistoryPage";
import AboutPage from "./pages/AboutPage";

const PAGE_TITLES = {
  home: "Home | SignBridge",
  translate: "Live Translation | SignBridge",
  history: "Translation History | SignBridge",
  about: "About | SignBridge",
};

export default function App() {
  const [activePage, setActivePage] = useState("home");
  const [backendStatus, setBackendStatus] = useState(null);
  const [historyItems, setHistoryItems] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");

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
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <Navbar
        activePage={activePage}
        onNavigate={setActivePage}
        backendStatus={backendStatus}
      />

      <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {activePage === "home" && (
          <HomePage
            onStartTranslating={() => setActivePage("translate")}
            onOpenAbout={() => setActivePage("about")}
            backendStatus={backendStatus}
          />
        )}
        {activePage === "translate" && (
          <LiveTranslatePage
            backendStatus={backendStatus}
            onHistoryUpdated={refreshHistory}
          />
        )}
        {activePage === "history" && (
          <HistoryPage
            historyItems={historyItems}
            loading={historyLoading}
            error={historyError}
            onRefresh={refreshHistory}
            onCleared={() => setHistoryItems([])}
          />
        )}
        {activePage === "about" && <AboutPage />}
      </main>
    </div>
  );
}
