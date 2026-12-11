import React from "react";
import { Shield } from "lucide-react";
import { useI18n } from "../i18n/I18nContext";

const SECTIONS = [
  { keyTitle: "cameraTitle", keyBody: "cameraBody" },
  { keyTitle: "recordingTitle", keyBody: "recordingBody" },
  { keyTitle: "storageTitle", keyBody: "storageBody" },
  { keyTitle: "historyTitle", keyBody: "historyBody" },
  { keyTitle: "guaranteesTitle", keyBody: "guaranteesBody" },
];

export default function PrivacyPage() {
  const { t } = useI18n();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-[var(--sm-text)]">
          <Shield className="h-6 w-6 text-[var(--sm-accent)]" aria-hidden="true" />
          <span>{t("privacy.title")}</span>
        </h1>
        <p className="mt-1 text-sm text-[var(--sm-muted)]">{t("privacy.subtitle")}</p>
      </div>

      <section className="sm-card rounded-xl border border-[var(--sm-indigo-border)] bg-[var(--sm-indigo-bg)] p-5">
        <h2 className="text-sm font-bold text-[var(--sm-indigo-text)]">
          {t("privacy.projectNoticeTitle")}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--sm-text)]">
          {t("privacy.projectNoticeBody")}
        </p>
      </section>

      <div className="space-y-4">
        {SECTIONS.map((sec) => (
          <section
            key={sec.keyTitle}
            className="sm-card rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-5 shadow-xs"
          >
            <h2 className="text-base font-bold text-[var(--sm-text)]">
              {t(`privacy.sections.${sec.keyTitle}`)}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--sm-muted)]">
              {t(`privacy.sections.${sec.keyBody}`)}
            </p>
          </section>
        ))}
      </div>
    </div>
  );
}
