import React, { useId, useState } from "react";
import { ChevronDown, HelpCircle } from "lucide-react";
import { useI18n } from "../i18n/I18nContext";

const FAQ_IDS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

export default function FaqPage() {
  const { t } = useI18n();
  const [openMap, setOpenMap] = useState({ "1": true });
  const baseId = useId();

  const toggleItem = (id) => {
    setOpenMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const setAll = (state) => {
    const next = {};
    for (const id of FAQ_IDS) next[id] = state;
    setOpenMap(next);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-[var(--sm-text)]">
            <HelpCircle className="h-6 w-6 text-[var(--sm-accent)]" aria-hidden="true" />
            <span>{t("faq.title")}</span>
          </h1>
          <p className="mt-1 text-sm text-[var(--sm-muted)]">{t("faq.subtitle")}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAll(true)}
            className="rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--sm-text)] hover:border-[var(--sm-accent)]"
          >
            {t("faq.expandAll")}
          </button>
          <button
            type="button"
            onClick={() => setAll(false)}
            className="rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--sm-text)] hover:border-[var(--sm-accent)]"
          >
            {t("faq.collapseAll")}
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {FAQ_IDS.map((id) => {
          const isOpen = Boolean(openMap[id]);
          const headingId = `${baseId}-faq-h-${id}`;
          const panelId = `${baseId}-faq-p-${id}`;

          return (
            <section
              key={id}
              className="sm-card overflow-hidden rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] shadow-xs"
            >
              <h2 className="text-sm font-bold">
                <button
                  id={headingId}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => toggleItem(id)}
                  className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left text-sm font-bold text-[var(--sm-text)] transition-colors hover:bg-[var(--sm-surface-alt)]"
                >
                  <span>{t(`faq.items.q${id}`)}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[var(--sm-accent)] transition-transform ${
                      isOpen ? "rotate-180" : ""
                    }`}
                    aria-hidden="true"
                  />
                </button>
              </h2>

              {isOpen && (
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={headingId}
                  className="border-t border-[var(--sm-border-subtle)] bg-[var(--sm-surface-alt)] px-5 py-4 text-sm leading-relaxed text-[var(--sm-muted)]"
                >
                  {t(`faq.items.a${id}`)}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
