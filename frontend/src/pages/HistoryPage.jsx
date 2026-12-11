import React, { useState } from "react";
import { AlertCircle, ArrowRight, RefreshCw, Trash2, Volume2 } from "lucide-react";
import { api } from "../api";
import { useI18n } from "../i18n/I18nContext";

export default function HistoryPage({
  historyItems,
  loading,
  error,
  onRefresh,
  onCleared,
  onNotify,
  onStartTranslating,
}) {
  const { t } = useI18n();
  const [clearing, setClearing] = useState(false);
  const [actionError, setActionError] = useState("");

  const handleClear = async () => {
    setActionError("");
    setClearing(true);
    try {
      await api.clearHistory();
      onCleared?.();
      onNotify?.({
        title: "History cleared",
        message: "All saved translation records were removed.",
        tone: "info",
      });
    } catch (err) {
      setActionError(err.message);
      onNotify?.({ title: "Failed to clear history", message: err.message, tone: "error" });
    } finally {
      setClearing(false);
    }
  };

  const handleSpeak = async (text) => {
    setActionError("");
    try {
      await api.speakText(text);
    } catch (err) {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
      } else {
        setActionError(err.message);
      }
    }
  };

  const formatDate = (iso) => {
    try {
      return new Date(iso).toLocaleString();
    } catch {
      return iso;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-[var(--sm-text)]">
              {t("history.title")}
            </h1>
            {historyItems.length > 0 && (
              <span className="rounded-full border border-[var(--sm-indigo-border)] bg-[var(--sm-indigo-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--sm-indigo-text)]">
                {t("history.countBadge", { count: historyItems.length })}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-[var(--sm-muted)]">{t("history.subtitle")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] px-3.5 py-2 text-sm font-semibold text-[var(--sm-text)] transition-colors hover:border-[var(--sm-accent)] hover:bg-[var(--sm-surface-alt)] disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            {loading ? t("history.refreshing") : t("history.refresh")}
          </button>

          <button
            type="button"
            onClick={handleClear}
            disabled={clearing || historyItems.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--sm-danger-border)] bg-[var(--sm-danger-bg)] px-3.5 py-2 text-sm font-semibold text-[var(--sm-danger-text)] transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            {clearing ? t("history.clearing") : t("history.clearHistory")}
          </button>
        </div>
      </div>

      {(error || actionError) && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-[var(--sm-danger-border)] bg-[var(--sm-danger-bg)] p-4 text-sm text-[var(--sm-danger-text)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error || actionError}</span>
        </div>
      )}

      {loading && historyItems.length === 0 ? (
        <div
          aria-busy="true"
          className="sm-card rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-10 text-center shadow-xs"
        >
          <RefreshCw
            className="mx-auto h-6 w-6 animate-spin text-[var(--sm-accent)]"
            aria-hidden="true"
          />
          <p className="mt-3 text-sm font-medium text-[var(--sm-text)]">{t("history.loading")}</p>
        </div>
      ) : historyItems.length === 0 ? (
        <div className="sm-card rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-8 text-center shadow-xs sm:p-10">
          <img
            src="/images/empty-states/history-empty.svg"
            alt={t("history.emptyAlt")}
            data-samwaad-illustration="true"
            className="mx-auto mb-4 h-40 w-auto object-contain"
          />
          <h2 className="text-base font-bold text-[var(--sm-text)]">{t("history.emptyTitle")}</h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[var(--sm-muted)]">
            {t("history.emptyDesc")}
          </p>
          {onStartTranslating && (
            <button
              type="button"
              onClick={onStartTranslating}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[var(--sm-primary-btn)] px-5 py-2.5 text-sm font-semibold text-[var(--sm-primary-text)] transition-colors hover:bg-[var(--sm-primary-btn-hover)]"
            >
              {t("history.emptyCta")}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="history-table-caption"
          className="table-wrapper shadow-xs"
        >
          <table className="history-table">
            <caption id="history-table-caption" className="sr-only">
              {t("history.tableCaption")}
            </caption>
            <thead>
              <tr className="text-xs font-semibold uppercase tracking-wider text-[var(--sm-muted)]">
                <th scope="col">{t("history.colDate")}</th>
                <th scope="col">{t("history.colWords")}</th>
                <th scope="col">{t("history.colOutput")}</th>
                <th scope="col">{t("history.colSource")}</th>
                <th scope="col">{t("history.colAudio")}</th>
              </tr>
            </thead>
            <tbody className="text-[var(--sm-text)]">
              {historyItems.map((item) => (
                <tr key={item.id} className="transition-colors hover:bg-[var(--sm-surface-alt)]">
                  <th
                    scope="row"
                    className="whitespace-nowrap text-xs font-medium text-[var(--sm-muted)]"
                  >
                    {formatDate(item.timestamp)}
                  </th>
                  <td data-label={t("history.colWords")}>
                    <div className="flex flex-wrap gap-1.5">
                      {(item.gloss_sequence || []).map((tok, idx) => (
                        <span
                          key={`${item.id}-${idx}`}
                          className="rounded-md border border-[var(--sm-indigo-border)] bg-[var(--sm-indigo-bg)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--sm-indigo-text)]"
                        >
                          {tok}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td data-label={t("history.colOutput")} className="text-base font-semibold text-[var(--sm-text)]">
                    {item.text}
                  </td>
                  <td
                    data-label={t("history.colSource")}
                    className="whitespace-nowrap font-mono text-xs text-[var(--sm-muted)]"
                  >
                    <span className="rounded-md border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] px-2 py-0.5">
                      {item.source || "web"}
                    </span>
                  </td>
                  <td data-label={t("history.colAudio")}>
                    <button
                      type="button"
                      onClick={() => handleSpeak(item.text)}
                      aria-label={t("history.speakAria", { text: item.text })}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] px-3 py-1.5 text-xs font-semibold text-[var(--sm-text)] transition-colors hover:border-[var(--sm-accent)] hover:bg-[var(--sm-accent-bg)]"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-[var(--sm-accent)]" aria-hidden="true" />
                      {t("history.speak")}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
