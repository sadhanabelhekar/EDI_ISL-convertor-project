import React from "react";
import { Menu, Moon, Sun, X } from "lucide-react";

/**
 * Shared top utility header across all Samwaad screens.
 * Houses the bilingual platform title, mobile drawer trigger, and theme toggle.
 * Phase 2 will populate the Accessibility toolbar and EN | हिन्दी switcher cleanly alongside.
 */
export default function TopBar({
  resolvedTheme = "light",
  onToggleTheme,
  mobileOpen = false,
  onToggleMobileMenu,
}) {
  const isDark = resolvedTheme === "dark";

  return (
    <div className="sticky top-0 z-40">
      <header className="border-b border-[var(--sm-border)] bg-[var(--sm-surface)]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-menu"
              aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
              onClick={onToggleMobileMenu}
              className="inline-flex items-center justify-center rounded-lg border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] p-1.5 text-[var(--sm-text)] hover:bg-[var(--sm-surface-elevated)] lg:hidden"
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
              <span className="hidden text-[var(--sm-muted)] sm:inline">
                {" "}
                – ISL Communication Platform
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            {/* Slots reserved for Phase 2 Accessibility Toolbar & EN | हिन्दी switcher */}
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              aria-pressed={isDark}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] px-3 py-1.5 text-xs font-semibold text-[var(--sm-text)] transition-colors hover:border-[var(--sm-accent)] hover:bg-[var(--sm-surface-elevated)]"
            >
              {isDark ? (
                <Sun className="h-3.5 w-3.5 text-[var(--sm-accent)]" aria-hidden="true" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-[var(--sm-indigo-text)]" aria-hidden="true" />
              )}
              <span>{isDark ? "Light Mode" : "Dark Mode"}</span>
            </button>
          </div>
        </div>
      </header>
      <div className="samwaad-tricolor-bar" role="presentation" aria-hidden="true" />
    </div>
  );
}
