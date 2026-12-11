import React from "react";
import {
  AlertTriangle,
  BookOpen,
  Camera,
  CheckCircle2,
  Database,
  History,
  Home,
  Info,
  Radio,
} from "lucide-react";
import Logo from "./Logo";
import { useI18n } from "../i18n/I18nContext";

const NAV_ITEMS = [
  { id: "home", icon: Home },
  { id: "translate", icon: Camera },
  { id: "learn", icon: BookOpen },
  { id: "history", icon: History },
  { id: "collect", icon: Database },
  { id: "about", icon: Info },
];

export default function Navbar({
  activePage,
  onNavigate,
  backendStatus,
  mobileOpen = false,
  onCloseMobileMenu,
}) {
  const { t } = useI18n();
  const isOnline = backendStatus?.status === "ok";
  const v2WordReady = Boolean(backendStatus?.models?.word_v2?.loaded);
  const v1WordReady = Boolean(backendStatus?.models?.word_rf?.loaded);

  const handleSelect = (id) => {
    onNavigate(id);
    onCloseMobileMenu?.();
  };

  const renderNavList = (ariaLabel, listClass = "space-y-1") => (
    <nav aria-label={ariaLabel} className="space-y-1">
      <ul className={listClass}>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const current = activePage === item.id;
          const primaryLabel = t(`nav.items.${item.id}.primary`);
          const secondaryLabel = t(`nav.items.${item.id}.secondary`);
          return (
            <li key={item.id}>
              <button
                type="button"
                aria-current={current ? "page" : undefined}
                onClick={() => handleSelect(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                  current
                    ? "border border-[var(--sm-indigo-border)] bg-[var(--sm-indigo-bg)] text-[var(--sm-text)] shadow-xs"
                    : "border border-transparent text-[var(--sm-muted)] hover:bg-[var(--sm-surface-alt)] hover:text-[var(--sm-text)]"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    current ? "text-[var(--sm-accent)]" : "text-[var(--sm-muted)]"
                  }`}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1 truncate">
                  <span>{primaryLabel}</span>
                  <span aria-hidden="true" className="mx-1 text-[var(--sm-muted)]">
                    /
                  </span>
                  <span className="text-xs text-[var(--sm-muted)]">{secondaryLabel}</span>
                </span>
                {current && (
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0 rounded-full bg-[var(--sm-accent)]"
                  />
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );

  const renderStatusCard = () => (
    <div className="space-y-2.5 rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-3.5 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sm-muted)]">
          {t("nav.systemStatus")}
        </span>
        <Radio
          className={`h-3.5 w-3.5 ${isOnline ? "text-[var(--sm-success-text)]" : "text-amber-500"}`}
          aria-hidden="true"
        />
      </div>
      <div
        className={`inline-flex w-full items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
          isOnline
            ? "border-[var(--sm-success-border)] bg-[var(--sm-success-bg)] text-[var(--sm-success-text)]"
            : "border-[var(--sm-warn-border)] bg-[var(--sm-warn-bg)] text-[var(--sm-warn-text)]"
        }`}
      >
        {isOnline ? (
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        )}
        <span>{isOnline ? t("nav.backendConnected") : t("nav.backendOffline")}</span>
      </div>
      <div className="flex items-center justify-between text-[11px] text-[var(--sm-muted)]">
        <span>{t("nav.activeClassifier")}</span>
        <span className="font-mono font-semibold text-[var(--sm-text)]">
          {v2WordReady
            ? t("nav.v2Ready")
            : v1WordReady
            ? t("nav.v1Fallback")
            : t("nav.unavailable")}
        </span>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden w-72 shrink-0 flex-col justify-between border-r border-[var(--sm-border)] bg-[var(--sm-sidebar)] p-4 lg:flex">
        <div className="space-y-6">
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              handleSelect("home");
            }}
            className="flex items-center gap-3 rounded-xl px-2 py-2 text-[var(--sm-text)] no-underline transition-colors hover:bg-[var(--sm-surface-alt)]"
          >
            <Logo variant="mark" className="h-10 w-10 shrink-0" />
            <div className="min-w-0">
              <div className="flex items-baseline gap-1.5">
                <span className="text-base font-bold tracking-tight text-[var(--sm-text)]">
                  Samwaad
                </span>
                <span className="font-display-hi text-sm font-semibold text-[var(--sm-accent)]">
                  संवाद
                </span>
              </div>
              <div className="truncate text-[11px] font-medium text-[var(--sm-muted)]">
                {t("nav.taglineShort")}
              </div>
            </div>
          </a>

          {renderNavList(t("nav.primaryLabel"))}
        </div>

        {renderStatusCard()}
      </aside>

      {/* Collapsible Mobile Navigation Drawer */}
      {mobileOpen && (
        <div
          id="mobile-nav-menu"
          className="border-b border-[var(--sm-border)] bg-[var(--sm-sidebar)] px-4 py-4 shadow-md lg:hidden"
        >
          <div className="mb-3 flex items-center gap-2.5 px-1">
            <Logo variant="mark" className="h-8 w-8 shrink-0" />
            <div>
              <span className="text-sm font-bold text-[var(--sm-text)]">Samwaad</span>{" "}
              <span className="font-display-hi text-sm font-semibold text-[var(--sm-accent)]">
                संवाद
              </span>
            </div>
          </div>
          {renderNavList(t("nav.mobilePrimaryLabel"), "flex flex-col gap-1")}
          <div className="mt-4">{renderStatusCard()}</div>
        </div>
      )}
    </>
  );
}
