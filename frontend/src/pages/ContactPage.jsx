import React from "react";
import { ExternalLink, Info, Mail } from "lucide-react";
import { useI18n } from "../i18n/I18nContext";

export default function ContactPage({ onNavigate }) {
  const { t } = useI18n();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-[var(--sm-text)]">
          <Mail className="h-6 w-6 text-[var(--sm-accent)]" aria-hidden="true" />
          <span>{t("contact.title")}</span>
        </h1>
        <p className="mt-1 text-sm text-[var(--sm-muted)]">{t("contact.subtitle")}</p>
      </div>

      <section className="sm-card flex items-start gap-3 rounded-xl border border-[var(--sm-indigo-border)] bg-[var(--sm-indigo-bg)] p-5">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-[var(--sm-accent)]" aria-hidden="true" />
        <div className="space-y-2">
          <h2 className="text-base font-bold text-[var(--sm-indigo-text)]">
            {t("contact.placeholderTitle")}
          </h2>
          <p className="text-sm leading-relaxed text-[var(--sm-text)]">
            {t("contact.placeholderBody")}
          </p>
          <div className="pt-1 text-xs text-[var(--sm-muted)]">
            <strong className="text-[var(--sm-text)]">{t("contact.teamNoteLabel")}:</strong>{" "}
            {t("contact.teamNoteBody")}
          </div>
          {onNavigate && (
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={() => onNavigate("feedback")}
                className="rounded-xl bg-[var(--sm-primary-btn)] px-4 py-2 text-xs font-semibold text-[var(--sm-primary-text)] hover:bg-[var(--sm-primary-btn-hover)]"
              >
                {t("footer.links.feedback")}
              </button>
              <button
                type="button"
                onClick={() => onNavigate("about")}
                className="rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] px-4 py-2 text-xs font-semibold text-[var(--sm-text)] hover:border-[var(--sm-accent)]"
              >
                {t("nav.items.about.primary")}
              </button>
            </div>
          )}
        </div>
      </section>

      <section className="sm-card space-y-4 rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-6 shadow-xs">
        <h2 className="text-base font-bold text-[var(--sm-text)]">
          {t("contact.resourcesTitle")}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <a
            href="https://islrtc.nic.in"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-xl border border-[var(--sm-border-subtle)] bg-[var(--sm-surface-alt)] p-4 transition-colors hover:border-[var(--sm-accent)]"
          >
            <div className="flex items-center justify-between text-sm font-bold text-[var(--sm-text)]">
              <span>{t("contact.islrtcTitle")}</span>
              <ExternalLink className="h-4 w-4 text-[var(--sm-accent)]" aria-hidden="true" />
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--sm-muted)]">
              {t("contact.islrtcDesc")}
            </p>
          </a>

          <a
            href="https://divyangjan.depwd.gov.in/islrtc/"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-xl border border-[var(--sm-border-subtle)] bg-[var(--sm-surface-alt)] p-4 transition-colors hover:border-[var(--sm-accent)]"
          >
            <div className="flex items-center justify-between text-sm font-bold text-[var(--sm-text)]">
              <span>{t("contact.dictTitle")}</span>
              <ExternalLink className="h-4 w-4 text-[var(--sm-accent)]" aria-hidden="true" />
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--sm-muted)]">
              {t("contact.dictDesc")}
            </p>
          </a>
        </div>
      </section>
    </div>
  );
}
