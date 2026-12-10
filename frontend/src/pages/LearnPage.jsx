import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  ExternalLink,
  Info,
  RefreshCw,
  Search,
} from "lucide-react";
import { api } from "../api";
import { useI18n } from "../i18n/I18nContext";

export default function LearnPage({ backendStatus, onStartTranslating }) {
  const { t } = useI18n();
  const [words, setWords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [usedHealthFallback, setUsedHealthFallback] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  const healthClasses = useMemo(() => {
    const v2 = backendStatus?.models?.word_v2?.classes;
    const v1 = backendStatus?.models?.word_rf?.classes;
    const list = Array.isArray(v2) && v2.length > 0 ? v2 : Array.isArray(v1) ? v1 : [];
    return list.map((label) => ({
      label,
      category: "",
      total_samples: null,
    }));
  }, [backendStatus]);

  const fetchVocabulary = useCallback(async () => {
    setLoading(true);
    setError("");
    setUsedHealthFallback(false);
    try {
      const data = await api.getDatasetSummary();
      const loaded = Array.isArray(data?.words) ? data.words : [];
      setWords(loaded);
    } catch (err) {
      if (healthClasses.length > 0) {
        setWords(healthClasses);
        setUsedHealthFallback(true);
      } else {
        setWords([]);
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  }, [healthClasses]);

  useEffect(() => {
    fetchVocabulary();
  }, [fetchVocabulary]);

  const categories = useMemo(() => {
    const set = new Set();
    for (const w of words) {
      if (w.category) set.add(w.category);
    }
    return Array.from(set);
  }, [words]);

  const filteredWords = useMemo(() => {
    const q = query.trim().toLowerCase();
    return words.filter((item) => {
      const catMatch = selectedCategory === "all" || item.category === selectedCategory;
      const textMatch =
        !q ||
        item.label.toLowerCase().includes(q) ||
        (item.category && item.category.toLowerCase().includes(q));
      return catMatch && textMatch;
    });
  }, [words, query, selectedCategory]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--sm-text)]">
            {t("learn.title")}
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-[var(--sm-muted)]">{t("learn.subtitle")}</p>
        </div>

        <a
          href="https://divyangjan.depwd.gov.in/islrtc/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-xl border border-[var(--sm-accent-border)] bg-[var(--sm-accent-bg)] px-4 py-2 text-xs font-bold text-[var(--sm-accent-text)] transition-colors hover:border-[var(--sm-accent)]"
        >
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          <span>{t("learn.dictionaryCta")}</span>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>

      {/* Progressive Reference Notice */}
      <div className="sm-card flex items-start gap-3 rounded-xl border border-[var(--sm-indigo-border)] bg-[var(--sm-indigo-bg)] p-4">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sm-accent)]" aria-hidden="true" />
        <p className="text-xs leading-relaxed text-[var(--sm-text)]">
          {t("learn.progressiveNote")}
        </p>
      </div>

      {usedHealthFallback && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-[var(--sm-warn-border)] bg-[var(--sm-warn-bg)] p-3.5 text-xs text-[var(--sm-warn-text)]"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t("learn.offlineFallbackNote")}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--sm-danger-border)] bg-[var(--sm-danger-bg)] p-4 text-sm text-[var(--sm-danger-text)]"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-bold">{t("learn.errorTitle")}</p>
              <p className="mt-0.5 text-xs">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={fetchVocabulary}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--sm-danger-border)] bg-[var(--sm-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--sm-text)]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            {t("common.retry")}
          </button>
        </div>
      )}

      {/* Search & Category Filter Controls */}
      <section className="sm-card space-y-4 rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-4 shadow-xs">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-8">
            <label
              htmlFor="learn-search-input"
              className="block text-xs font-semibold text-[var(--sm-text)]"
            >
              {t("learn.searchLabel")}
            </label>
            <div className="relative mt-1.5">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--sm-muted)]"
                aria-hidden="true"
              />
              <input
                id="learn-search-input"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("learn.searchPlaceholder")}
                className="w-full rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] py-2 pr-3 pl-9 text-sm text-[var(--sm-text)] placeholder:text-[var(--sm-muted)]"
              />
            </div>
          </div>

          <div className="flex items-end justify-between md:col-span-4 md:justify-end">
            <p className="text-xs font-medium text-[var(--sm-muted)]">
              {t("learn.showingCount", {
                shown: filteredWords.length,
                total: words.length,
              })}
            </p>
          </div>
        </div>

        {categories.length > 0 && (
          <div role="group" aria-label={t("learn.categoryLabel")} className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={selectedCategory === "all"}
              onClick={() => setSelectedCategory("all")}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                selectedCategory === "all"
                  ? "border-[var(--sm-accent)] bg-[var(--sm-primary-btn)] text-[var(--sm-primary-text)]"
                  : "border-[var(--sm-border)] bg-[var(--sm-surface-alt)] text-[var(--sm-muted)] hover:text-[var(--sm-text)]"
              }`}
            >
              {t("learn.allCategories", { count: words.length })}
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                aria-pressed={selectedCategory === cat}
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                  selectedCategory === cat
                    ? "border-[var(--sm-accent)] bg-[var(--sm-primary-btn)] text-[var(--sm-primary-text)]"
                    : "border-[var(--sm-border)] bg-[var(--sm-surface-alt)] text-[var(--sm-muted)] hover:text-[var(--sm-text)]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Sign Cards Grid */}
      {loading ? (
        <div
          aria-busy="true"
          className="sm-card rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-10 text-center"
        >
          <RefreshCw
            className="mx-auto h-6 w-6 animate-spin text-[var(--sm-accent)]"
            aria-hidden="true"
          />
          <p className="mt-3 text-sm font-medium text-[var(--sm-text)]">{t("learn.loading")}</p>
        </div>
      ) : filteredWords.length === 0 ? (
        <div className="sm-card rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-8 text-center">
          <h2 className="text-base font-bold text-[var(--sm-text)]">{t("learn.emptyTitle")}</h2>
          <p className="mt-1 text-xs text-[var(--sm-muted)]">{t("learn.emptyDesc")}</p>
          {(query || selectedCategory !== "all") && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setSelectedCategory("all");
              }}
              className="mt-4 inline-flex items-center rounded-xl bg-[var(--sm-primary-btn)] px-4 py-2 text-xs font-semibold text-[var(--sm-primary-text)] hover:bg-[var(--sm-primary-btn-hover)]"
            >
              {t("learn.clearFilters")}
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {filteredWords.map((word) => (
            <article
              key={word.label}
              className="sm-card flex flex-col justify-between rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-4 shadow-xs transition-colors hover:border-[var(--sm-accent)]"
            >
              <div>
                <div className="mb-3 flex flex-col items-center justify-center rounded-lg bg-[var(--sm-surface-alt)] p-3 text-center">
                  <img
                    src="/images/learn/reference-placeholder.svg"
                    alt={t("learn.referenceAlt", { label: word.label })}
                    data-samwaad-illustration="true"
                    className="h-20 w-auto object-contain"
                  />
                  <span className="mt-1.5 rounded-full border border-[var(--sm-border)] bg-[var(--sm-surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--sm-muted)]">
                    {t("learn.referenceComingSoon")}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-mono text-sm font-bold text-[var(--sm-text)]">
                    {word.label}
                  </h2>
                  {word.category && (
                    <span className="rounded-md border border-[var(--sm-indigo-border)] bg-[var(--sm-indigo-bg)] px-2 py-0.5 text-[11px] font-semibold capitalize text-[var(--sm-indigo-text)]">
                      {word.category}
                    </span>
                  )}
                </div>

                {typeof word.total_samples === "number" && (
                  <p className="mt-1 text-xs text-[var(--sm-muted)]">
                    {t("learn.samplesCount", { count: word.total_samples })}
                  </p>
                )}
              </div>

              {onStartTranslating && (
                <button
                  type="button"
                  onClick={onStartTranslating}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] px-3 py-1.5 text-xs font-semibold text-[var(--sm-text)] transition-colors hover:border-[var(--sm-accent)]"
                >
                  <span>{t("learn.practiceAction")}</span>
                  <ArrowRight className="h-3 w-3 text-[var(--sm-accent)]" aria-hidden="true" />
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
