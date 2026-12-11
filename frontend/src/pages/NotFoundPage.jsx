import React from "react";
import { ArrowLeft, Home } from "lucide-react";
import { useI18n } from "../i18n/I18nContext";

export default function NotFoundPage({ canGoBack = false, onBackPrevious, onBackDashboard }) {
  const { t } = useI18n();

  return (
    <section className="sm-card mx-auto max-w-2xl rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-8 text-center shadow-xs sm:p-10">
      <span className="inline-block rounded-full border border-[var(--sm-accent-border)] bg-[var(--sm-accent-bg)] px-3 py-1 font-mono text-xs font-bold text-[var(--sm-accent-text)]">
        {t("notFound.codeBadge")}
      </span>

      <img
        src="/images/empty-states/page-not-found.svg"
        alt={t("notFound.imgAlt")}
        data-samwaad-illustration="true"
        className="mx-auto my-5 h-44 w-auto object-contain"
      />

      <h1 className="text-2xl font-bold tracking-tight text-[var(--sm-text)]">
        {t("notFound.title")}
      </h1>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--sm-muted)]">
        {t("notFound.description")}
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onBackDashboard}
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--sm-primary-btn)] px-5 py-2.5 text-sm font-semibold text-[var(--sm-primary-text)] transition-colors hover:bg-[var(--sm-primary-btn-hover)]"
        >
          <Home className="h-4 w-4" aria-hidden="true" />
          {t("notFound.backDashboard")}
        </button>

        {canGoBack && onBackPrevious && (
          <button
            type="button"
            onClick={onBackPrevious}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] px-4 py-2.5 text-sm font-semibold text-[var(--sm-text)] transition-colors hover:border-[var(--sm-accent)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {t("notFound.backPrevious")}
          </button>
        )}
      </div>
    </section>
  );
}
