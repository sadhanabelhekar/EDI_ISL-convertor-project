import React, { useState } from "react";
import { AlertCircle, History, RefreshCw, Trash2, Volume2 } from "lucide-react";
import { api } from "../api";

export default function HistoryPage({
  historyItems,
  loading,
  error,
  onRefresh,
  onCleared,
  onNotify,
}) {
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
          <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
            Translation History
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Saved ISL gloss sequences and translated English outputs from Live Translate or Extension.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-[#2E415E] bg-[#1D2A3D] px-3.5 py-2 text-sm font-medium text-[#F8FAFC] transition-colors hover:bg-[#24344B] disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            {loading ? "Refreshing..." : "Refresh"}
          </button>

          <button
            type="button"
            onClick={handleClear}
            disabled={clearing || historyItems.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 text-sm font-medium text-rose-200 transition-colors hover:bg-rose-500/25 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            {clearing ? "Clearing..." : "Clear History"}
          </button>
        </div>
      </div>

      {(error || actionError) && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-rose-500/40 bg-rose-950/50 p-4 text-sm text-rose-100"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
          <span>{error || actionError}</span>
        </div>
      )}

      {loading && historyItems.length === 0 ? (
        <div
          aria-busy="true"
          className="sb-card rounded-2xl border border-[#2E415E] bg-[#1D2A3D] p-10 text-center"
        >
          <RefreshCw className="mx-auto h-6 w-6 animate-spin text-[#14B8A6]" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-[#F8FAFC]">Loading translation history...</p>
        </div>
      ) : historyItems.length === 0 ? (
        <div className="sb-card rounded-2xl border border-[#2E415E] bg-[#1D2A3D] p-10 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-[#2E415E] bg-[#142033]">
            <History className="h-5 w-5 text-[#94A3B8]" aria-hidden="true" />
          </div>
          <p className="mt-3 text-sm font-semibold text-[#F8FAFC]">No saved translations yet</p>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Recognize signs on Live Translate and click Save to store completed sentences here.
          </p>
        </div>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="history-table-caption"
          className="table-wrapper shadow-md"
        >
          <table className="history-table">
            <caption id="history-table-caption" className="sr-only">
              Saved Indian Sign Language to English translation history
            </caption>
            <thead>
              <tr className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                <th scope="col">Date &amp; Time</th>
                <th scope="col">Recognized Words</th>
                <th scope="col">Final English Output</th>
                <th scope="col">Source</th>
                <th scope="col">Audio</th>
              </tr>
            </thead>
            <tbody className="text-[#CBD5E1]">
              {historyItems.map((item) => (
                <tr key={item.id} className="transition-colors hover:bg-[#23334B]/70">
                  <th scope="row" className="whitespace-nowrap font-normal text-[#94A3B8]">
                    {formatDate(item.timestamp)}
                  </th>
                  <td data-label="Recognized Words">
                    <div className="flex flex-wrap gap-1.5">
                      {(item.gloss_sequence || []).map((tok, idx) => (
                        <span
                          key={`${item.id}-${idx}`}
                          className="rounded-md border border-[#14B8A6]/35 bg-[#142033] px-2 py-0.5 font-mono text-xs font-medium text-[#5EEAD4]"
                        >
                          {tok}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td data-label="Final English Output" className="font-semibold text-[#F8FAFC]">
                    {item.text}
                  </td>
                  <td data-label="Source" className="whitespace-nowrap font-mono text-xs text-[#94A3B8]">
                    {item.source || "web"}
                  </td>
                  <td data-label="Audio">
                    <button
                      type="button"
                      onClick={() => handleSpeak(item.text)}
                      aria-label={`Speak sentence: ${item.text}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#2E415E] bg-[#142033] px-3 py-1.5 text-xs font-medium text-[#F8FAFC] transition-colors hover:border-[#6366F1] hover:bg-[#6366F1]/20"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-[#14B8A6]" aria-hidden="true" />
                      Speak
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
