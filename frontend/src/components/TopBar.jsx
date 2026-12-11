import React from "react";
import { Menu, Moon, Sun, X } from "lucide-react";
import { useI18n } from "../i18n/I18nContext";
import AccessibilityToolbar from "./AccessibilityToolbar";

/**
 * Shared top utility header across all Samwaad screens.
 * Houses the bilingual platform title, mobile drawer trigger, accessibility tools,
 * EN | हिन्दी language switcher, and Light/Dark theme toggle.
 */
export default function TopBar({
  resolvedTheme = "light",
  onToggleTheme,
  mobileOpen = false,
  onToggleMobileMenu,
  a11ySettings,
  onChangeA11ySettings,
  onResetA11ySettings,
}) {
  const { lang, setLang, t } = useI18n();
  const isDark = resolvedTheme === "dark";

  return (
    <div className="sticky top-0 z-40">
      <header className="border-b border-[var(--sm-border)] bg-[var(--sm-surface)]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-menu"
              aria-label={mobileOpen ? t("topbar.closeMenu") : t("topbar.openMenu")}
              onClick={onToggleMobileMenu}
              className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] p-1.5 text-[var(--sm-text)] hover:bg-[var(--sm-surface-elevated)] lg:hidden"
            >
              {mobileOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <p className="truncate text-xs font-semibold tracking-tight text-[var(--sm-text)] sm:text-sm">
              <span className="font-devanagari text-[var(--sm-indigo-text)]">संवाद</span>
              <span aria-hidden="true" className="mx-1.5 text-[var(--sm-accent)]">
                |
              </span>
              <span>Samwaad</span>
              <span className="hidden text-[var(--sm-muted)] md:inline">
                {" "}
                {t("topbar.platformSubtitle")}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <AccessibilityToolbar
              settings={a11ySettings}
              onChangeSettings={onChangeA11ySettings}
              onResetSettings={onResetA11ySettings}
            />

            {/* Interface Language Switcher: EN | हिन्दी */}
            <div
              role="group"
              aria-label={t("topbar.languageGroupLabel")}
              className="inline-flex min-h-[34px] items-center rounded-lg border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] p-0.5"
            >
              <button
                type="button"
                onClick={() => setLang("en")}
                aria-pressed={lang === "en"}
                aria-label={t("topbar.switchToEnglish")}
                className={`rounded-md px-2 py-1 text-xs font-semibold transition-colors ${
                  lang === "en"
                    ? "bg-[var(--sm-primary-btn)] text-[var(--sm-primary-text)] shadow-xs"
                    : "text-[var(--sm-muted)] hover:text-[var(--sm-text)]"
                }`}
              >
                {t("topbar.langEn")}
              </button>
              <button
                type="button"
                onClick={() => setLang("hi")}
                aria-pressed={lang === "hi"}
                aria-label={t("topbar.switchToHindi")}
                className={`font-devanagari rounded-md px-2 py-1 text-xs font-semibold transition-colors ${
                  lang === "hi"
                    ? "bg-[var(--sm-primary-btn)] text-[var(--sm-primary-text)] shadow-xs"
                    : "text-[var(--sm-muted)] hover:text-[var(--sm-text)]"
                }`}
              >
                {t("topbar.langHi")}
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? t("topbar.switchToLight") : t("topbar.switchToDark")}
              aria-pressed={isDark}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] px-2.5 py-1.5 text-xs font-semibold text-[var(--sm-text)] transition-colors hover:border-[var(--sm-accent)] hover:bg-[var(--sm-surface-elevated)] sm:px-3"
            >
              {isDark ? (
                <Sun className="h-3.5 w-3.5 text-[var(--sm-accent)]" aria-hidden="true" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-[var(--sm-indigo-text)]" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {isDark ? t("topbar.lightMode") : t("topbar.darkMode")}
              </span>
            </button>
          </div>
        </div>
      </header>
      <div className="samwaad-tricolor-bar" role="presentation" aria-hidden="true" />
    </div>
  );
}
