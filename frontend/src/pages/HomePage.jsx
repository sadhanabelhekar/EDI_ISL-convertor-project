import React from "react";
import {
  ArrowRight,
  BookOpen,
  Camera,
  Database,
  ExternalLink,
  History,
  Info,
  MessageSquareText,
  Sparkles,
  Video,
} from "lucide-react";
import { useI18n } from "../i18n/I18nContext";

export default function HomePage({
  onStartTranslating,
  onOpenAbout,
  onOpenCollect,
  onOpenLearn,
  backendStatus,
}) {
  const { t } = useI18n();
  const isOnline = backendStatus?.status === "ok";
  const wordCount = backendStatus?.models?.word_v2?.num_classes ?? 64;
  const sentenceCount = backendStatus?.models?.sentence_v2?.num_classes ?? 16;

  const howSteps = [
    {
      num: "01",
      title: t("home.steps.step1Title"),
      desc: t("home.steps.step1Desc"),
      img: "/images/how-it-works/step-1-sign.svg",
      alt: t("home.steps.step1Alt"),
    },
    {
      num: "02",
      title: t("home.steps.step2Title"),
      desc: t("home.steps.step2Desc"),
      img: "/images/how-it-works/step-2-detect.svg",
      alt: t("home.steps.step2Alt"),
    },
    {
      num: "03",
      title: t("home.steps.step3Title"),
      desc: t("home.steps.step3Desc"),
      img: "/images/how-it-works/step-3-english.svg",
      alt: t("home.steps.step3Alt"),
    },
    {
      num: "04",
      title: t("home.steps.step4Title"),
      desc: t("home.steps.step4Desc"),
      img: "/images/how-it-works/step-4-speak.svg",
      alt: t("home.steps.step4Alt"),
    },
  ];

  const featureCards = [
    {
      id: "live",
      title: t("home.features.liveTitle"),
      desc: t("home.features.liveDesc"),
      icon: Camera,
      action: onStartTranslating,
    },
    {
      id: "vocab",
      title: t("home.features.vocabTitle"),
      desc: t("home.features.vocabDesc"),
      icon: Sparkles,
      action: onStartTranslating,
    },
    {
      id: "history",
      title: t("home.features.historyTitle"),
      desc: t("home.features.historyDesc"),
      icon: History,
      action: null,
    },
    {
      id: "ext",
      title: t("home.features.extTitle"),
      desc: t("home.features.extDesc"),
      icon: Video,
      action: onOpenAbout,
    },
  ];

  const updatesList = [
    {
      title: t("home.updatesItems.u1Title"),
      desc: t("home.updatesItems.u1Desc"),
    },
    {
      title: t("home.updatesItems.u2Title"),
      desc: t("home.updatesItems.u2Desc"),
    },
    {
      title: t("home.updatesItems.u3Title"),
      desc: t("home.updatesItems.u3Desc"),
    },
  ];

  return (
    <div className="space-y-10">
      {/* Hero Section with subtle jali/arch pattern */}
      <section className="sm-card samwaad-hero-pattern relative overflow-hidden rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-6 shadow-sm sm:p-9">
        <div className="grid items-center gap-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--sm-accent-border)] bg-[var(--sm-accent-bg)] px-3 py-1 text-xs font-semibold text-[var(--sm-accent-text)]">
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${
                  isOnline ? "bg-[var(--sm-success)]" : "bg-[var(--sm-accent)]"
                }`}
              />
              <span>{t("home.badge")}</span>
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-[var(--sm-text)] sm:text-4xl">
              {t("home.heroHeading")}
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-[var(--sm-muted)]">
              {t("home.heroSubtitle")}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onStartTranslating}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--sm-primary-btn)] px-5 py-2.5 text-sm font-semibold text-[var(--sm-primary-text)] shadow-xs transition-colors hover:bg-[var(--sm-primary-btn-hover)]"
              >
                {t("home.ctaStart")}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onOpenLearn}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--sm-accent-border)] bg-[var(--sm-accent-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--sm-accent-text)] transition-colors hover:border-[var(--sm-accent)]"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                {t("home.ctaLearn")}
              </button>

              <button
                type="button"
                onClick={onOpenCollect}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] px-4 py-2.5 text-sm font-semibold text-[var(--sm-text)] transition-colors hover:border-[var(--sm-accent)] hover:bg-[var(--sm-surface-elevated)]"
              >
                <Database className="h-4 w-4 text-[var(--sm-accent)]" aria-hidden="true" />
                {t("home.ctaContribute")}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-center lg:col-span-5">
            <img
              src="/images/hero/samwaad-communication.svg"
              alt={t("home.heroImgAlt")}
              data-samwaad-illustration="true"
              className="w-full max-w-md rounded-xl object-contain"
            />
          </div>
        </div>

        {/* Verified Statistics Bar */}
        <dl className="mt-7 grid grid-cols-1 gap-4 border-t border-[var(--sm-border-subtle)] pt-6 sm:grid-cols-3">
          <div className="rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] p-4">
            <dt className="text-xs font-medium text-[var(--sm-muted)]">
              {t("home.stats.wordsLabel")}
            </dt>
            <dd className="mt-1 text-lg font-bold text-[var(--sm-text)]">
              {t("home.stats.wordsValue", { count: wordCount })}
            </dd>
          </div>
          <div className="rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] p-4">
            <dt className="text-xs font-medium text-[var(--sm-muted)]">
              {t("home.stats.sentencesLabel")}
            </dt>
            <dd className="mt-1 text-lg font-bold text-[var(--sm-text)]">
              {t("home.stats.sentencesValue", { count: sentenceCount })}
            </dd>
          </div>
          <div className="rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] p-4">
            <dt className="text-xs font-medium text-[var(--sm-muted)]">
              {t("home.stats.backendLabel")}
            </dt>
            <dd
              className={`mt-1 text-lg font-bold ${
                isOnline ? "text-[var(--sm-success-text)]" : "text-[var(--sm-warn-text)]"
              }`}
            >
              {isOnline ? t("home.stats.backendReady") : t("home.stats.backendOffline")}
            </dd>
          </div>
        </dl>
      </section>

      {/* How It Works */}
      <section aria-labelledby="how-it-works-heading" className="space-y-4">
        <div>
          <h2 id="how-it-works-heading" className="text-xl font-bold text-[var(--sm-text)]">
            {t("home.howTitle")}
          </h2>
          <p className="mt-1 text-sm text-[var(--sm-muted)]">{t("home.howSubtitle")}</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {howSteps.map((item) => (
            <article
              key={item.num}
              className="sm-card flex flex-col rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-4 shadow-xs"
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="rounded-md border border-[var(--sm-indigo-border)] bg-[var(--sm-indigo-bg)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--sm-indigo-text)]">
                  {item.num}
                </span>
              </div>
              <div className="mb-3 flex items-center justify-center rounded-lg bg-[var(--sm-surface-alt)] p-2">
                <img
                  src={item.img}
                  alt={item.alt}
                  data-samwaad-illustration="true"
                  className="h-28 w-auto object-contain"
                />
              </div>
              <h3 className="text-sm font-bold text-[var(--sm-text)]">{item.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--sm-muted)]">{item.desc}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Feature Highlights */}
      <section aria-labelledby="features-heading" className="space-y-4">
        <div>
          <h2 id="features-heading" className="text-xl font-bold text-[var(--sm-text)]">
            {t("home.featuresTitle")}
          </h2>
          <p className="mt-1 text-sm text-[var(--sm-muted)]">{t("home.featuresSubtitle")}</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {featureCards.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.id}
                className="sm-card flex gap-4 rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-5 shadow-xs transition-colors hover:border-[var(--sm-accent)]"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--sm-indigo-border)] bg-[var(--sm-indigo-bg)] text-[var(--sm-indigo-text)]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[var(--sm-text)]">{feat.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--sm-muted)]">{feat.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Latest Updates + Important Links */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section
          aria-labelledby="updates-heading"
          className="sm-card rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-5 shadow-xs"
        >
          <div className="flex items-center gap-2">
            <MessageSquareText className="h-4 w-4 text-[var(--sm-accent)]" aria-hidden="true" />
            <h2 id="updates-heading" className="text-base font-bold text-[var(--sm-text)]">
              {t("home.updatesTitle")}
            </h2>
          </div>
          <ul className="mt-4 space-y-3">
            {updatesList.map((upd) => (
              <li
                key={upd.title}
                className="rounded-xl border border-[var(--sm-border-subtle)] bg-[var(--sm-surface-alt)] p-3.5"
              >
                <div className="text-xs font-bold text-[var(--sm-text)]">{upd.title}</div>
                <p className="mt-1 text-xs leading-relaxed text-[var(--sm-muted)]">{upd.desc}</p>
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-labelledby="resources-heading"
          className="sm-card flex flex-col justify-between rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-5 shadow-xs"
        >
          <div>
            <div className="flex items-center gap-2">
              <Info className="h-4 w-4 text-[var(--sm-accent)]" aria-hidden="true" />
              <h2 id="resources-heading" className="text-base font-bold text-[var(--sm-text)]">
                {t("home.resourcesTitle")}
              </h2>
            </div>
            <p className="mt-1 text-xs text-[var(--sm-muted)]">{t("home.resourcesSubtitle")}</p>

            <ul className="mt-4 space-y-2.5">
              <li>
                <button
                  type="button"
                  onClick={onOpenAbout}
                  className="flex w-full items-center justify-between rounded-xl border border-[var(--sm-border-subtle)] bg-[var(--sm-surface-alt)] px-3.5 py-2.5 text-left transition-colors hover:border-[var(--sm-accent)]"
                >
                  <div>
                    <div className="text-xs font-bold text-[var(--sm-text)]">
                      {t("home.resources.aboutLink")}
                    </div>
                    <div className="text-[11px] text-[var(--sm-muted)]">
                      {t("home.resources.aboutHint")}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[var(--sm-accent)]" aria-hidden="true" />
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenCollect}
                  className="flex w-full items-center justify-between rounded-xl border border-[var(--sm-border-subtle)] bg-[var(--sm-surface-alt)] px-3.5 py-2.5 text-left transition-colors hover:border-[var(--sm-accent)]"
                >
                  <div>
                    <div className="text-xs font-bold text-[var(--sm-text)]">
                      {t("home.resources.contributeLink")}
                    </div>
                    <div className="text-[11px] text-[var(--sm-muted)]">
                      {t("home.resources.contributeHint")}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[var(--sm-accent)]" aria-hidden="true" />
                </button>
              </li>
              <li>
                <a
                  href="https://islrtc.nic.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-between rounded-xl border border-[var(--sm-border-subtle)] bg-[var(--sm-surface-alt)] px-3.5 py-2.5 transition-colors hover:border-[var(--sm-accent)]"
                >
                  <div>
                    <div className="text-xs font-bold text-[var(--sm-text)]">
                      {t("home.resources.islrtcLink")}
                    </div>
                    <div className="text-[11px] text-[var(--sm-muted)]">
                      {t("home.resources.islrtcHint")}
                    </div>
                  </div>
                  <ExternalLink className="h-4 w-4 shrink-0 text-[var(--sm-accent)]" aria-hidden="true" />
                </a>
              </li>
              <li>
                <a
                  href="https://divyangjan.depwd.gov.in/islrtc/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-between rounded-xl border border-[var(--sm-border-subtle)] bg-[var(--sm-surface-alt)] px-3.5 py-2.5 transition-colors hover:border-[var(--sm-accent)]"
                >
                  <div>
                    <div className="text-xs font-bold text-[var(--sm-text)]">
                      {t("home.resources.dictLink")}
                    </div>
                    <div className="text-[11px] text-[var(--sm-muted)]">
                      {t("home.resources.dictHint")}
                    </div>
                  </div>
                  <ExternalLink className="h-4 w-4 shrink-0 text-[var(--sm-accent)]" aria-hidden="true" />
                </a>
              </li>
            </ul>
          </div>

          <div className="mt-4 border-t border-[var(--sm-border-subtle)] pt-4">
            <button
              type="button"
              onClick={onStartTranslating}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--sm-primary-btn)] px-4 py-2.5 text-sm font-semibold text-[var(--sm-primary-text)] transition-colors hover:bg-[var(--sm-primary-btn-hover)]"
            >
              {t("home.ctaStart")}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
