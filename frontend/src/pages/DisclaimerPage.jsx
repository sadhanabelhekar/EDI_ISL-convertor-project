import React from "react";
import { AlertTriangle } from "lucide-react";
import { useI18n } from "../i18n/I18nContext";

const DISCLAIMER_KEYS = [
  "interpreter",
  "accuracy",
  "environment",
  "vocabulary",
  "verify",
];

export default function DisclaimerPage() {
  const { t } = useI18n();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-[var(--sm-text)]">
          <AlertTriangle className="h-6 w-6 text-[var(--sm-accent)]" aria-hidden="true" />
          <span>{t("disclaimer.title")}</span>
        </h1>
        <p className="mt-1 text-sm text-[var(--sm-muted)]">{t("disclaimer.subtitle")}</p>
      </div>

      <section className="sm-card rounded-xl border border-[var(--sm-warn-border)] bg-[var(--sm-warn-bg)] p-5">
        <h2 className="text-base font-bold text-[var(--sm-warn-text)]">
          {t("disclaimer.primaryTitle")}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[var(--sm-text)]">
          {t("disclaimer.primaryBody")}
        </p>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        {DISCLAIMER_KEYS.map((key) => (
          <section
            key={key}
            className="sm-card rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-5 shadow-xs"
          >
            <h2 className="text-sm font-bold text-[var(--sm-text)]">
              {t(`disclaimer.items.${key}Title`)}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[var(--sm-muted)]">
              {t(`disclaimer.items.${key}Body`)}
            </p>
          </section>
        ))}
      </div>
    </div>
  );
}
