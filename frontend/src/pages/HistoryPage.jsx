import React, { useState } from "react";
import { AlertCircle, RefreshCw, Trash2, Volume2 } from "lucide-react";
import { api } from "../api";

export default function HistoryPage({ historyItems, loading, error, onRefresh, onCleared }) {
  const [clearing, setClearing] = useState(false);
  const [actionError, setActionError] = useState("");

  const handleClear = async () => {
    setActionError("");
    setClearing(true);
    try {
      await api.clearHistory();
      onCleared?.();
    } catch (err) {
      setActionError(err.message);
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
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Translation History
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Previously translated ISL gloss sequences and English outputs.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            Refresh
          </button>

          <button
            type="button"
            onClick={handleClear}
            disabled={clearing || historyItems.length === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2 text-sm font-medium text-rose-800 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Clear History
          </button>
        </div>
      </div>

      {(error || actionError) && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
          <span>{error || actionError}</span>
        </div>
      )}

      {historyItems.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-xs">
          <p className="text-sm font-medium text-slate-700">No saved translations yet.</p>
          <p className="mt-1 text-xs text-slate-500">
            Translate a sign sequence on the Live Translate page and click Save to record it here.
          </p>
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
              Saved Indian Sign Language to English translation history
            </caption>
            <thead>
              <tr className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th scope="col">Date &amp; Time</th>
                <th scope="col">Recognized Words</th>
                <th scope="col">Final English Output</th>
                <th scope="col">Source</th>
                <th scope="col">Audio</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-700">
              {historyItems.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/75">
                  <th scope="row" className="whitespace-nowrap font-normal text-slate-600">
                    {formatDate(item.timestamp)}
                  </th>
                  <td data-label="Recognized Words">
                    <div className="flex flex-wrap gap-1.5">
                      {(item.gloss_sequence || []).map((tok, idx) => (
                        <span
                          key={`${item.id}-${idx}`}
                          className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-800"
                        >
                          {tok}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td data-label="Final English Output" className="font-medium text-slate-900">
                    {item.text}
                  </td>
                  <td data-label="Source" className="whitespace-nowrap font-mono text-xs text-slate-500">
                    {item.source || "web"}
                  </td>
                  <td data-label="Audio">
                    <button
                      type="button"
                      onClick={() => handleSpeak(item.text)}
                      aria-label={`Speak sentence: ${item.text}`}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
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
