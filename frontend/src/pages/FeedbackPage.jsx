import React, { useState } from "react";
import { AlertCircle, CheckCircle2, Info, MessageSquare } from "lucide-react";
import { useI18n } from "../i18n/I18nContext";

export default function FeedbackPage() {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [category, setCategory] = useState("ui");
  const [rating, setRating] = useState(5);
  const [message, setMessage] = useState("");
  const [formError, setFormError] = useState("");
  const [previewRecord, setPreviewRecord] = useState(null);

  const handleSubmit = (event) => {
    event.preventDefault();
    setFormError("");
    if (!message.trim()) {
      setFormError(t("feedback.validationEmpty"));
      return;
    }
    setPreviewRecord({
      name: name.trim() || null,
      categoryLabel: t(`feedback.categories.${category}`),
      rating,
      message: message.trim(),
    });
  };

  const handleReset = () => {
    setName("");
    setCategory("ui");
    setRating(5);
    setMessage("");
    setFormError("");
    setPreviewRecord(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-[var(--sm-text)]">
          <MessageSquare className="h-6 w-6 text-[var(--sm-accent)]" aria-hidden="true" />
          <span>{t("feedback.title")}</span>
        </h1>
        <p className="mt-1 text-sm text-[var(--sm-muted)]">{t("feedback.subtitle")}</p>
      </div>

      {/* Honest Local/Demo Disclosure */}
      <div className="sm-card flex items-start gap-3 rounded-xl border border-[var(--sm-warn-border)] bg-[var(--sm-warn-bg)] p-4">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sm-warn-text)]" aria-hidden="true" />
        <div className="text-xs leading-relaxed">
          <p className="font-bold text-[var(--sm-warn-text)]">{t("feedback.demoNoticeTitle")}</p>
          <p className="mt-1 text-[var(--sm-text)]">{t("feedback.demoNoticeBody")}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="sm-card space-y-4 rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-6 shadow-xs lg:col-span-7"
        >
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-[var(--sm-danger-border)] bg-[var(--sm-danger-bg)] p-3 text-xs font-semibold text-[var(--sm-danger-text)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="feedback-name"
              className="block text-xs font-semibold text-[var(--sm-text)]"
            >
              {t("feedback.nameLabel")}
            </label>
            <input
              id="feedback-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("feedback.namePlaceholder")}
              className="mt-1.5 w-full rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] px-3 py-2 text-sm text-[var(--sm-text)] placeholder:text-[var(--sm-muted)]"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="feedback-category"
                className="block text-xs font-semibold text-[var(--sm-text)]"
              >
                {t("feedback.categoryLabel")}
              </label>
              <select
                id="feedback-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] px-3 py-2 text-sm text-[var(--sm-text)]"
              >
                <option value="ui">{t("feedback.categories.ui")}</option>
                <option value="recognition">{t("feedback.categories.recognition")}</option>
                <option value="vocabulary">{t("feedback.categories.vocabulary")}</option>
                <option value="bug">{t("feedback.categories.bug")}</option>
                <option value="general">{t("feedback.categories.general")}</option>
              </select>
            </div>

            <div>
              <span className="block text-xs font-semibold text-[var(--sm-text)]">
                {t("feedback.ratingLabel")}
              </span>
              <div
                role="group"
                aria-label={t("feedback.ratingLabel")}
                className="mt-1.5 grid grid-cols-5 gap-1.5"
              >
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    aria-pressed={rating === star}
                    aria-label={t("feedback.ratingOption", { stars: star })}
                    onClick={() => setRating(star)}
                    className={`rounded-xl border py-2 text-xs font-bold transition-colors ${
                      rating === star
                        ? "border-[var(--sm-accent)] bg-[var(--sm-primary-btn)] text-[var(--sm-primary-text)]"
                        : "border-[var(--sm-border)] bg-[var(--sm-surface-alt)] text-[var(--sm-muted)] hover:text-[var(--sm-text)]"
                    }`}
                  >
                    {star}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="feedback-message"
              className="block text-xs font-semibold text-[var(--sm-text)]"
            >
              {t("feedback.messageLabel")}
            </label>
            <textarea
              id="feedback-message"
              rows={5}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t("feedback.messagePlaceholder")}
              className="mt-1.5 w-full rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] px-3 py-2 text-sm text-[var(--sm-text)] placeholder:text-[var(--sm-muted)]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              className="inline-flex items-center justify-center rounded-xl bg-[var(--sm-primary-btn)] px-5 py-2.5 text-sm font-semibold text-[var(--sm-primary-text)] shadow-xs transition-colors hover:bg-[var(--sm-primary-btn-hover)]"
            >
              {t("feedback.submitButton")}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center justify-center rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] px-4 py-2.5 text-sm font-semibold text-[var(--sm-text)] hover:border-[var(--sm-accent)]"
            >
              {t("feedback.resetButton")}
            </button>
          </div>
        </form>

        <div className="space-y-4 lg:col-span-5">
          {previewRecord && (
            <section
              aria-live="polite"
              className="sm-card rounded-xl border border-[var(--sm-success-border)] bg-[var(--sm-success-bg)] p-5"
            >
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--sm-success-text)]">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t("feedback.successTitle")}</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--sm-text)]">
                {t("feedback.successBody")}
              </p>

              <div className="mt-4 space-y-1.5 rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-3.5 text-xs">
                <div className="font-bold text-[var(--sm-text)]">{t("feedback.summaryLabel")}</div>
                {previewRecord.name && (
                  <div className="text-[var(--sm-muted)]">{previewRecord.name}</div>
                )}
                <div className="text-[var(--sm-indigo-text)] font-semibold">
                  {previewRecord.categoryLabel} •{" "}
                  {t("feedback.ratingOption", { stars: previewRecord.rating })}
                </div>
                <p className="text-[var(--sm-text)]">{previewRecord.message}</p>
              </div>
            </section>
          )}

          <section className="sm-card rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-5 shadow-xs">
            <h2 className="text-sm font-bold text-[var(--sm-text)]">
              {t("feedback.alternativeHeading")}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[var(--sm-muted)]">
              {t("feedback.alternativeBody")}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
