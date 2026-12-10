import React from "react";
import { ArrowRight, Map } from "lucide-react";
import { useI18n } from "../i18n/I18nContext";

const PRIMARY_ROUTES = ["home", "translate", "learn", "history", "collect"];
const INFO_ROUTES = ["about", "faq", "feedback", "privacy", "disclaimer", "contact"];

export default function SitemapPage({ onNavigate }) {
  const { t } = useI18n();

  const renderSection = (title, ids) => (
    <section className="sm-card space-y-4 rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-5 shadow-xs">
      <h2 className="text-base font-bold text-[var(--sm-text)]">{title}</h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ids.map((id) => (
          <li key={id}>
            <button
              type="button"
              onClick={() => onNavigate?.(id)}
              className="flex h-full w-full flex-col justify-between rounded-xl border border-[var(--sm-border-subtle)] bg-[var(--sm-surface-alt)] p-4 text-left transition-colors hover:border-[var(--sm-accent)]"
            >
              <div>
                <div className="flex items-center justify-between text-sm font-bold text-[var(--sm-text)]">
                  <span>{t(`sitemap.routes.${id}.label`)}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[var(--sm-accent)]" aria-hidden="true" />
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--sm-muted)]">
                  {t(`sitemap.routes.${id}.desc`)}
                </p>
              </div>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-[var(--sm-text)]">
          <Map className="h-6 w-6 text-[var(--sm-accent)]" aria-hidden="true" />
          <span>{t("sitemap.title")}</span>
        </h1>
        <p className="mt-1 text-sm text-[var(--sm-muted)]">{t("sitemap.subtitle")}</p>
      </div>

      {renderSection(t("sitemap.primaryGroup"), PRIMARY_ROUTES)}
      {renderSection(t("sitemap.infoGroup"), INFO_ROUTES)}
    </div>
  );
}
