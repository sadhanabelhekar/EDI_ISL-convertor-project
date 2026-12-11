import React, { useEffect, useId, useRef, useState } from "react";
import {
  Accessibility,
  AlignJustify,
  Contrast,
  EyeOff,
  Link2,
  MousePointer,
  RotateCcw,
  Space,
  X,
} from "lucide-react";
import {
  countActiveA11ySettings,
  DEFAULT_A11Y_SETTINGS,
  FONT_STEP_SCALES,
} from "../a11y/a11ySettings";
import { useI18n } from "../i18n/I18nContext";

/**
 * Accessible popover toolbar providing global font sizing, visual contrast,
 * reading spacing, cursor enlargement, image hiding, and one-click reset.
 * Uses native button controls with role="toolbar", roving tabindex fallback,
 * aria-pressed states, and polite status announcements outside the toolbar.
 */
export default function AccessibilityToolbar({ settings, onChangeSettings, onResetSettings }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const toolbarRef = useRef(null);
  const panelId = useId();
  const headingId = useId();

  const activeCount = countActiveA11ySettings(settings);

  // Close on outside click or Escape (restoring focus to trigger when closed via Escape)
  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  // Roving tabindex arrow-key fallback for browsers without native HTML focusgroup
  useEffect(() => {
    if (!open) return undefined;
    const toolbar = toolbarRef.current;
    if (!toolbar) return undefined;

    const items = Array.from(toolbar.querySelectorAll("button"));
    if (items.length === 0) return undefined;

    const supportsFocusGroup = "focusGroup" in HTMLElement.prototype;
    if (!supportsFocusGroup) {
      items.forEach((item, index) => {
        item.tabIndex = index === 0 ? 0 : -1;
      });
    }

    const focusItem = (target) => {
      if (!supportsFocusGroup) {
        items.forEach((item) => {
          item.tabIndex = item === target ? 0 : -1;
        });
      }
      target.focus();
    };

    const handleKeyDown = (event) => {
      const idx = items.indexOf(document.activeElement);
      if (idx === -1) return;

      let nextIndex = -1;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        nextIndex = (idx + 1) % items.length;
      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        nextIndex = (idx - 1 + items.length) % items.length;
      } else if (event.key === "Home") {
        nextIndex = 0;
      } else if (event.key === "End") {
        nextIndex = items.length - 1;
      }

      if (nextIndex !== -1) {
        event.preventDefault();
        focusItem(items[nextIndex]);
      }
    };

    const handleFocusIn = (event) => {
      if (supportsFocusGroup) return;
      const btn = event.target?.closest?.("button");
      if (btn && items.includes(btn)) {
        items.forEach((item) => {
          item.tabIndex = item === btn ? 0 : -1;
        });
      }
    };

    toolbar.addEventListener("keydown", handleKeyDown);
    toolbar.addEventListener("focusin", handleFocusIn);
    return () => {
      toolbar.removeEventListener("keydown", handleKeyDown);
      toolbar.removeEventListener("focusin", handleFocusIn);
    };
  }, [open]);

  const handleFontDecrease = () => {
    const nextStep = Math.max(-1, settings.fontStep - 1);
    onChangeSettings({ ...settings, fontStep: nextStep });
    setStatusMessage(t("a11y.statusTextSmaller"));
  };

  const handleFontDefault = () => {
    onChangeSettings({ ...settings, fontStep: 0 });
    setStatusMessage(t("a11y.statusTextDefault"));
  };

  const handleFontIncrease = () => {
    const nextStep = Math.min(2, settings.fontStep + 1);
    const meta = FONT_STEP_SCALES[String(nextStep)] || FONT_STEP_SCALES["0"];
    onChangeSettings({ ...settings, fontStep: nextStep });
    setStatusMessage(t("a11y.statusTextLarger", { percent: meta.percent }));
  };

  const handleToggleOption = (key, label) => {
    const nextVal = !settings[key];
    onChangeSettings({ ...settings, [key]: nextVal });
    setStatusMessage(
      t(nextVal ? "a11y.statusOptionOn" : "a11y.statusOptionOff", { label })
    );
  };

  const handleReset = () => {
    if (onResetSettings) {
      onResetSettings();
    } else {
      onChangeSettings({ ...DEFAULT_A11Y_SETTINGS });
    }
    setStatusMessage(t("a11y.statusReset"));
  };

  const toggleControls = [
    {
      key: "highContrast",
      label: t("a11y.highContrast"),
      icon: Contrast,
    },
    {
      key: "highlightLinks",
      label: t("a11y.highlightLinks"),
      icon: Link2,
    },
    {
      key: "textSpacing",
      label: t("a11y.textSpacing"),
      icon: Space,
    },
    {
      key: "lineHeight",
      label: t("a11y.lineHeight"),
      icon: AlignJustify,
    },
    {
      key: "bigCursor",
      label: t("a11y.bigCursor"),
      icon: MousePointer,
    },
    {
      key: "hideImages",
      label: t("a11y.hideImages"),
      icon: EyeOff,
    },
  ];

  const baseToolbarBtnClass =
    "sm-a11y-btn inline-flex min-h-[36px] min-w-[44px] items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors";

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={t("a11y.toggleLabel")}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
          open || activeCount > 0
            ? "border-[var(--sm-accent)] bg-[var(--sm-accent-bg)] text-[var(--sm-text)]"
            : "border-[var(--sm-border)] bg-[var(--sm-surface-alt)] text-[var(--sm-text)] hover:border-[var(--sm-accent)] hover:bg-[var(--sm-surface-elevated)]"
        }`}
      >
        <Accessibility className="h-3.5 w-3.5 text-[var(--sm-accent)]" aria-hidden="true" />
        <span className="hidden sm:inline">{t("a11y.toggleButton")}</span>
        {activeCount > 0 && (
          <span
            aria-hidden="true"
            className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--sm-accent)] px-1 text-[10px] font-bold text-white"
          >
            {activeCount}
          </span>
        )}
      </button>

      {open && (
        <div
          id={panelId}
          role="region"
          aria-labelledby={headingId}
          className="fixed inset-x-3 top-14 z-50 rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-4 shadow-xl sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-[25rem]"
        >
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--sm-border-subtle)] pb-2.5">
            <div className="flex items-center gap-2">
              <Accessibility className="h-4 w-4 text-[var(--sm-accent)]" aria-hidden="true" />
              <h2 id={headingId} className="text-sm font-bold text-[var(--sm-text)]">
                {t("a11y.panelTitle")}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                triggerRef.current?.focus();
              }}
              aria-label={t("a11y.closePanel")}
              className="rounded-lg p-1.5 text-[var(--sm-muted)] hover:bg-[var(--sm-surface-alt)] hover:text-[var(--sm-text)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div
            ref={toolbarRef}
            role="toolbar"
            aria-label={t("a11y.toolbarLabel")}
            focusgroup="toolbar wrap"
            className="space-y-3"
          >
            {/* Text size group (A-, A, A+) */}
            <div className="space-y-1.5">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--sm-muted)]">
                {t("a11y.textSizeGroup")}
              </span>
              <div
                role="group"
                aria-label={t("a11y.textSizeGroup")}
                className="grid grid-cols-3 gap-2"
              >
                <button
                  type="button"
                  aria-label={t("a11y.decreaseTextLabel")}
                  aria-pressed={settings.fontStep < 0}
                  aria-disabled={settings.fontStep <= -1}
                  onClick={handleFontDecrease}
                  className={baseToolbarBtnClass}
                >
                  <span>{t("a11y.decreaseText")}</span>
                </button>
                <button
                  type="button"
                  aria-label={t("a11y.defaultTextLabel")}
                  aria-pressed={settings.fontStep === 0}
                  onClick={handleFontDefault}
                  className={baseToolbarBtnClass}
                >
                  <span>{t("a11y.defaultText")}</span>
                </button>
                <button
                  type="button"
                  aria-label={t("a11y.increaseTextLabel")}
                  aria-pressed={settings.fontStep > 0}
                  aria-disabled={settings.fontStep >= 2}
                  onClick={handleFontIncrease}
                  className={baseToolbarBtnClass}
                >
                  <span>{t("a11y.increaseText")}</span>
                </button>
              </div>
            </div>

            <div role="separator" aria-orientation="horizontal" className="border-t border-[var(--sm-border-subtle)]" />

            {/* Visual & Reading Adjustments */}
            <div className="space-y-1.5">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--sm-muted)]">
                {t("a11y.displayGroup")}
              </span>
              <div
                role="group"
                aria-label={t("a11y.displayGroup")}
                className="grid grid-cols-2 gap-2"
              >
                {toggleControls.map((ctrl) => {
                  const Icon = ctrl.icon;
                  const pressed = Boolean(settings[ctrl.key]);
                  return (
                    <button
                      key={ctrl.key}
                      type="button"
                      aria-pressed={pressed}
                      onClick={() => handleToggleOption(ctrl.key, ctrl.label)}
                      className={`${baseToolbarBtnClass} justify-start px-3 text-left`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{ctrl.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div role="separator" aria-orientation="horizontal" className="border-t border-[var(--sm-border-subtle)]" />

            {/* One-shot Reset action (no aria-pressed per ARIA toolbar pattern) */}
            <button
              type="button"
              aria-label={t("a11y.resetLabel")}
              onClick={handleReset}
              className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] px-3 py-2 text-xs font-semibold text-[var(--sm-text)] transition-colors hover:border-[var(--sm-accent)] hover:bg-[var(--sm-surface-elevated)]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("a11y.reset")}</span>
            </button>
          </div>

          {/* Polite live status region outside toolbar */}
          <div role="status" aria-live="polite" className="sr-only">
            {statusMessage}
          </div>
        </div>
      )}
    </div>
  );
}
