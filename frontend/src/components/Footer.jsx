import React from "react";
import { ExternalLink } from "lucide-react";
import Logo from "./Logo";
import { useI18n } from "../i18n/I18nContext";

const USEFUL_LINK_IDS = ["faq", "privacy", "disclaimer", "feedback", "sitemap", "contact"];

export default function Footer({ onNavigate }) {
  const { t } = useI18n();

  return (
    <footer className="mt-12 border-t border-[var(--sm-border)] bg-[var(--sm-sidebar)] text-[var(--sm-text)]">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand Summary */}
          <div className="space-y-3 lg:col-span-2">
            <div className="flex items-center gap-3">
              <Logo variant="mark" className="h-9 w-9 shrink-0" />
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="text-base font-bold text-[var(--sm-text)]">Samwaad</span>
                  <span className="font-display-hi text-sm font-semibold text-[var(--sm-accent)]">
                    संवाद
                  </span>
                </div>
                <p className="text-xs text-[var(--sm-muted)]">{t("app.tagline")}</p>
                <p className="font-devanagari text-xs text-[var(--sm-muted)]">{t("app.taglineHi")}</p>
              </div>
            </div>
            <p className="max-w-md text-xs leading-relaxed text-[var(--sm-muted)]">
              {t("footer.disclaimer")}
            </p>
          </div>

          {/* Useful Links */}
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--sm-text)]">
              {t("footer.usefulLinksHeading")}
            </h2>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              {USEFUL_LINK_IDS.map((id) => (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => onNavigate?.(id)}
                    className="text-left text-[var(--sm-muted)] transition-colors hover:text-[var(--sm-accent)] hover:underline"
                  >
                    {t(`footer.links.${id}`)}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Credits & External Resources */}
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--sm-text)]">
              {t("footer.creditsHeading")}
            </h2>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <a
                  href="https://islrtc.nic.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[var(--sm-muted)] transition-colors hover:text-[var(--sm-accent)] hover:underline"
                >
                  <span>{t("footer.credits.islrtcPortal")}</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </li>
              <li>
                <a
                  href="https://divyangjan.depwd.gov.in/islrtc/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[var(--sm-muted)] transition-colors hover:text-[var(--sm-accent)] hover:underline"
                >
                  <span>{t("footer.credits.islDictionary")}</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--sm-border-subtle)] pt-4 text-[11px] text-[var(--sm-muted)]">
          <span>{t("footer.bottomTagline")}</span>
          <span>{t("footer.lastUpdated")}</span>
        </div>
      </div>
    </footer>
  );
}
