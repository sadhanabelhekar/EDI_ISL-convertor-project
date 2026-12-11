import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Info,
  Search,
  Sparkles,
} from "lucide-react";
import { api } from "../api";
import { useI18n } from "../i18n/I18nContext";
import canonicalVocab from "../../../shared/vocabulary_v2.json";
import wordV2Metadata from "../../../cv-module/models/v2/word_v2_metadata.json";
import learnMediaIndex from "../utils/learnMediaIndex.json";

const CATEGORY_ORDER = ["greetings", "meetings", "questions", "actions", "daily", "other"];

/**
 * Presentation-only enrichment (readable English display form, accurate Hindi meaning,
 * and beginner-friendly topic category) keyed by canonical gloss labels.
 * The word list itself comes directly from shared/vocabulary_v2.json,
 * cv-module/models/v2/word_v2_metadata.json, and live /api/dataset/summary data.
 */
const WORD_PRESENTATION = {
  ANGRY: { en: "Angry", hi: "गुस्सा / क्रोधित", cat: "daily" },
  COLLEGE_SCHOOL: { en: "College / School", hi: "कॉलेज / विद्यालय", cat: "daily" },
  CRYING: { en: "Crying", hi: "रोना", cat: "daily" },
  DO: { en: "Do", hi: "करना", cat: "actions" },
  FOOD: { en: "Food", hi: "भोजन / खाना", cat: "daily" },
  GO: { en: "Go", hi: "जाना", cat: "actions" },
  HELP: { en: "Help", hi: "मदद / सहायता", cat: "actions" },
  HOW: { en: "How", hi: "कैसे", cat: "questions" },
  HURT: { en: "Hurt", hi: "चोट / दर्द", cat: "daily" },
  I_ME_MINE_MY: { en: "I / Me / Mine / My", hi: "मैं / मुझे / मेरा", cat: "daily" },
  NICE: { en: "Nice", hi: "अच्छा / बढ़िया", cat: "daily" },
  NOT: { en: "Not", hi: "नहीं", cat: "actions" },
  OLD_AGE: { en: "Old Age", hi: "बुढ़ापा / वृद्धावस्था", cat: "daily" },
  REALLY: { en: "Really", hi: "सचमुच / वास्तव में", cat: "actions" },
  ROOM: { en: "Room", hi: "कमरा", cat: "daily" },
  "SOME ONE": { en: "Someone", hi: "कोई व्यक्ति", cat: "daily" },
  "TAKE CARE": { en: "Take Care", hi: "ध्यान रखना", cat: "greetings" },
  TELL: { en: "Tell", hi: "बताना / कहना", cat: "actions" },
  THANK: { en: "Thank", hi: "धन्यवाद", cat: "greetings" },
  THAT: { en: "That", hi: "वह", cat: "daily" },
  WATER: { en: "Water", hi: "पानी / जल", cat: "daily" },
  WHAT: { en: "What", hi: "क्या", cat: "questions" },
  YOU: { en: "You", hi: "आप / तुम", cat: "daily" },

  HELLO: { en: "Hello", hi: "नमस्ते / हेलो", cat: "greetings" },
  GOOD: { en: "Good", hi: "अच्छा / शुभ", cat: "greetings" },
  MORNING: { en: "Morning", hi: "सुबह / प्रातः", cat: "meetings" },
  MEETING: { en: "Meeting", hi: "बैठक / मीटिंग", cat: "meetings" },
  START: { en: "Start", hi: "शुरू करना / आरंभ", cat: "actions" },
  STOP: { en: "Stop", hi: "रुकना / बंद करना", cat: "actions" },
  JOIN: { en: "Join", hi: "जुड़ना / शामिल होना", cat: "meetings" },
  WAIT: { en: "Wait", hi: "प्रतीक्षा करना / रुकिए", cat: "actions" },
  PLEASE: { en: "Please", hi: "कृपया", cat: "greetings" },
  REPEAT: { en: "Repeat", hi: "दोहराना", cat: "actions" },
  SLOWER: { en: "Slower", hi: "धीरे / धीमी गति से", cat: "actions" },
  HEAR: { en: "Hear", hi: "सुनना", cat: "meetings" },
  SCREEN: { en: "Screen", hi: "स्क्रीन / पर्दा", cat: "meetings" },
  SHARE: { en: "Share", hi: "साझा करना / शेयर", cat: "meetings" },
  SLIDE: { en: "Slide", hi: "स्लाइड", cat: "meetings" },
  MUTE: { en: "Mute", hi: "म्यूट / आवाज़ बंद", cat: "meetings" },
  UNMUTE: { en: "Unmute", hi: "अनम्यूट / आवाज़ चालू", cat: "meetings" },
  AUDIO: { en: "Audio", hi: "ऑडियो / ध्वनि", cat: "meetings" },
  VIDEO: { en: "Video", hi: "वीडियो", cat: "meetings" },
  QUESTION: { en: "Question", hi: "प्रश्न / सवाल", cat: "questions" },
  ANSWER: { en: "Answer", hi: "उत्तर / जवाब", cat: "actions" },
  AGREE: { en: "Agree", hi: "सहमत होना", cat: "actions" },
  DISAGREE: { en: "Disagree", hi: "असहमत होना", cat: "actions" },
  PROJECT: { en: "Project", hi: "परियोजना / प्रोजेक्ट", cat: "meetings" },
  TEAM: { en: "Team", hi: "टीम / दल", cat: "meetings" },
  DEADLINE: { en: "Deadline", hi: "अंतिम समय-सीमा", cat: "meetings" },
  REPORT: { en: "Report", hi: "रिपोर्ट / प्रतिवेदन", cat: "meetings" },
  UPDATE: { en: "Update", hi: "अद्यतन / अपडेट", cat: "meetings" },
  WORK: { en: "Work", hi: "कार्य / काम", cat: "meetings" },
  UNDERSTAND: { en: "Understand", hi: "समझना", cat: "actions" },
  YES: { en: "Yes", hi: "हाँ", cat: "actions" },
  NO: { en: "No", hi: "नहीं / ना", cat: "actions" },
  SORRY: { en: "Sorry", hi: "माफ़ कीजिए / खेद है", cat: "greetings" },
  WELCOME: { en: "Welcome", hi: "स्वागत है", cat: "greetings" },
  DONE: { en: "Done", hi: "पूर्ण / हो गया", cat: "actions" },
  TODAY: { en: "Today", hi: "आज", cat: "meetings" },
  TOMORROW: { en: "Tomorrow", hi: "कल (आने वाला)", cat: "meetings" },
  WHO: { en: "Who", hi: "कौन", cat: "questions" },
  WHERE: { en: "Where", hi: "कहाँ", cat: "questions" },
  WHEN: { en: "When", hi: "कब", cat: "questions" },
  WHY: { en: "Why", hi: "क्यों", cat: "questions" },
};

function formatEnglishFallback(gloss) {
  return String(gloss || "")
    .replace(/_/g, " / ")
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export default function LearnPage({ backendStatus, onStartTranslating }) {
  const { t } = useI18n();
  const [liveSummaryMap, setLiveSummaryMap] = useState(null);
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  useEffect(() => {
    let active = true;
    api
      .getDatasetSummary()
      .then((data) => {
        if (!active || !Array.isArray(data?.words)) return;
        const map = {};
        for (const item of data.words) {
          if (item?.label) map[item.label] = item;
        }
        setLiveSummaryMap(map);
      })
      .catch(() => {
        if (active) setLiveSummaryMap(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const canonicalWords = useMemo(() => {
    const baselineSet = new Set(canonicalVocab.baseline_words || []);
    const metadataV2Set = new Set(wordV2Metadata.classes || []);

    const liveV2Classes = backendStatus?.models?.word_v2?.classes;
    const liveV1Classes = backendStatus?.models?.word_rf?.classes;
    const v2RecognizedSet = new Set(
      Array.isArray(liveV2Classes) && liveV2Classes.length > 0
        ? liveV2Classes
        : metadataV2Set
    );
    const v1RecognizedSet = new Set(
      Array.isArray(liveV1Classes) && liveV1Classes.length > 0
        ? liveV1Classes
        : baselineSet
    );

    // Build canonical list preserving every supported word from vocabulary_v2.json + word_v2_metadata.json + any live extras
    const orderedLabels = [];
    const seen = new Set();
    const pushLabel = (lbl) => {
      if (lbl && !seen.has(lbl)) {
        seen.add(lbl);
        orderedLabels.push(lbl);
      }
    };

    (canonicalVocab.baseline_words || []).forEach(pushLabel);
    (canonicalVocab.meeting_words || []).forEach(pushLabel);
    (wordV2Metadata.classes || []).forEach(pushLabel);
    if (liveSummaryMap) {
      Object.keys(liveSummaryMap).forEach(pushLabel);
    }

    return orderedLabels
      .filter((label) => {
        const media = learnMediaIndex[label];
        return Boolean(media && (media.video || media.image));
      })
      .map((label) => {
        const pres = WORD_PRESENTATION[label];
        const live = liveSummaryMap?.[label];
        const inV2 = v2RecognizedSet.has(label);
        const inV1 = v1RecognizedSet.has(label);
        const category = pres?.cat || "other";

        return {
          label,
          english: pres?.en || formatEnglishFallback(label),
          hindi: pres?.hi || "—",
          category,
          pack: live?.category || (baselineSet.has(label) ? "baseline" : "meeting"),
          inV2,
          inV1,
          totalSamples:
            typeof live?.total_samples === "number" ? live.total_samples : null,
        };
      })
      .sort((a, b) => a.english.localeCompare(b.english));
  }, [backendStatus, liveSummaryMap]);

  const categories = useMemo(() => {
    const counts = {};
    for (const item of canonicalWords) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return CATEGORY_ORDER.filter((id) => counts[id] > 0).map((id) => ({
      id,
      count: counts[id],
    }));
  }, [canonicalWords]);

  const filteredWords = useMemo(() => {
    const q = query.trim().toLowerCase();
    return canonicalWords.filter((item) => {
      const catMatch = selectedCategory === "all" || item.category === selectedCategory;
      const catText = t(`learn.categories.${item.category}`).toLowerCase();
      const textMatch =
        !q ||
        item.english.toLowerCase().includes(q) ||
        item.label.toLowerCase().includes(q) ||
        item.hindi.toLowerCase().includes(q) ||
        catText.includes(q);
      return catMatch && textMatch;
    });
  }, [canonicalWords, query, selectedCategory, t]);

  const customAdditionsCount = useMemo(() => {
    if (!liveSummaryMap) return 0;
    const baseSet = new Set([
      ...(canonicalVocab.baseline_words || []),
      ...(canonicalVocab.meeting_words || []),
    ]);
    return Object.keys(liveSummaryMap).filter((k) => !baseSet.has(k)).length;
  }, [liveSummaryMap]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--sm-text)]">
            {t("learn.title")}
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-[var(--sm-muted)]">
            {t("learn.subtitle")}
          </p>
        </div>

        <a
          href="https://divyangjan.depwd.gov.in/islrtc/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-xl border border-[var(--sm-accent-border)] bg-[var(--sm-accent-bg)] px-4 py-2 text-xs font-bold text-[var(--sm-accent-text)] transition-colors hover:border-[var(--sm-accent)]"
        >
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          <span>{t("learn.dictionaryCta")}</span>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>

      {/* Progressive Reference & Data Source Status */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="sm-card flex items-start gap-3 rounded-xl border border-[var(--sm-indigo-border)] bg-[var(--sm-indigo-bg)] p-4">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sm-accent)]" aria-hidden="true" />
          <p className="text-xs leading-relaxed text-[var(--sm-text)]">
            {t("learn.progressiveNote")}
          </p>
        </div>

        <div
          role="status"
          className={`sm-card flex items-start gap-3 rounded-xl border p-4 ${
            liveSummaryMap
              ? "border-[var(--sm-success-border)] bg-[var(--sm-success-bg)] text-[var(--sm-success-text)]"
              : "border-[var(--sm-border)] bg-[var(--sm-surface)] text-[var(--sm-text)]"
          }`}
        >
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sm-accent)]" aria-hidden="true" />
          <p className="text-xs font-medium leading-relaxed">
            {liveSummaryMap
              ? t("learn.syncStatusOnline", {
                  count: canonicalWords.length,
                  custom: customAdditionsCount,
                })
              : t("learn.syncStatusOffline", { count: canonicalWords.length })}
          </p>
        </div>
      </div>

      {/* Search & Category Filters */}
      <section className="sm-card space-y-4 rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-4 shadow-xs">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-8">
            <label
              htmlFor="learn-search-input"
              className="block text-xs font-semibold text-[var(--sm-text)]"
            >
              {t("learn.searchLabel")}
            </label>
            <div className="relative mt-1.5">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--sm-muted)]"
                aria-hidden="true"
              />
              <input
                id="learn-search-input"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("learn.searchPlaceholder")}
                className="w-full rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] py-2 pr-3 pl-9 text-sm text-[var(--sm-text)] placeholder:text-[var(--sm-muted)]"
              />
            </div>
          </div>

          <div className="flex items-end justify-between md:col-span-4 md:justify-end">
            <p className="text-xs font-semibold text-[var(--sm-muted)]">
              {t("learn.showingCount", {
                shown: filteredWords.length,
                total: canonicalWords.length,
              })}
            </p>
          </div>
        </div>

        <div
          role="group"
          aria-label={t("learn.categoryLabel")}
          className="flex flex-wrap gap-2"
        >
          <button
            type="button"
            aria-pressed={selectedCategory === "all"}
            onClick={() => setSelectedCategory("all")}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              selectedCategory === "all"
                ? "border-[var(--sm-accent)] bg-[var(--sm-primary-btn)] text-[var(--sm-primary-text)]"
                : "border-[var(--sm-border)] bg-[var(--sm-surface-alt)] text-[var(--sm-muted)] hover:text-[var(--sm-text)]"
            }`}
          >
            {t("learn.allCategories", { count: canonicalWords.length })}
          </button>

          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              aria-pressed={selectedCategory === cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                selectedCategory === cat.id
                  ? "border-[var(--sm-accent)] bg-[var(--sm-primary-btn)] text-[var(--sm-primary-text)]"
                  : "border-[var(--sm-border)] bg-[var(--sm-surface-alt)] text-[var(--sm-muted)] hover:text-[var(--sm-text)]"
              }`}
            >
              {t(`learn.categories.${cat.id}`)} ({cat.count})
            </button>
          ))}
        </div>
      </section>

      {/* Vocabulary Grid */}
      {filteredWords.length === 0 ? (
        <div className="sm-card rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-8 text-center">
          <h2 className="text-base font-bold text-[var(--sm-text)]">{t("learn.emptyTitle")}</h2>
          <p className="mt-1 text-xs text-[var(--sm-muted)]">{t("learn.emptyDesc")}</p>
          {(query || selectedCategory !== "all") && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setSelectedCategory("all");
              }}
              className="mt-4 inline-flex items-center rounded-xl bg-[var(--sm-primary-btn)] px-4 py-2 text-xs font-semibold text-[var(--sm-primary-text)] hover:bg-[var(--sm-primary-btn-hover)]"
            >
              {t("learn.clearFilters")}
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredWords.map((word) => {
            const categoryLabel = t(`learn.categories.${word.category}`);
            const media = learnMediaIndex[word.label] || null;
            const recognitionText =
              word.inV2 && word.inV1
                ? t("learn.recognitionV1V2")
                : word.inV2
                ? t("learn.recognitionV2")
                : t("learn.recognitionPending");

            return (
              <article
                key={word.label}
                className="sm-card flex flex-col justify-between rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-4 shadow-xs transition-colors hover:border-[var(--sm-accent)]"
              >
                <div className="space-y-3">
                  {/* Visual Sign Reference: Verified Video > Verified Image > Neutral Placeholder */}
                  {media?.video ? (
                    <div className="flex flex-col items-center rounded-lg border border-[var(--sm-border-subtle)] bg-[var(--sm-surface-alt)] p-2">
                      <video
                        src={media.video}
                        poster={media.image || undefined}
                        controls
                        muted
                        playsInline
                        preload="metadata"
                        aria-label={t("learn.videoAlt", { label: word.english })}
                        className="aspect-video w-full rounded-md bg-[#0E1330] object-cover"
                      />
                      <span className="mt-2 rounded-full border border-[var(--sm-accent-border)] bg-[var(--sm-accent-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--sm-accent-text)]">
                        {t("learn.videoBadge")}
                      </span>
                    </div>
                  ) : media?.image ? (
                    <div className="flex flex-col items-center rounded-lg border border-[var(--sm-border-subtle)] bg-[var(--sm-surface-alt)] p-2">
                      <img
                        src={media.image}
                        alt={t("learn.imageAlt", { label: word.english })}
                        loading="lazy"
                        data-samwaad-illustration="true"
                        className="aspect-video w-full rounded-md bg-[#0E1330] object-cover"
                      />
                      <span className="mt-2 rounded-full border border-[var(--sm-indigo-border)] bg-[var(--sm-indigo-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--sm-indigo-text)]">
                        {t("learn.imageBadge")}
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center rounded-lg border border-[var(--sm-border-subtle)] bg-[var(--sm-surface-alt)] p-3 text-center">
                      <img
                        src="/images/learn/reference-placeholder.svg"
                        alt={t("learn.referenceAlt", { label: word.english })}
                        data-samwaad-illustration="true"
                        className="h-16 w-auto object-contain"
                      />
                      <span className="mt-2 rounded-full border border-[var(--sm-border)] bg-[var(--sm-surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--sm-muted)]">
                        {t("learn.referenceComingSoon")}
                      </span>
                    </div>
                  )}

                  {/* English Word + Canonical Gloss + Hindi Meaning */}
                  <div>
                    <div className="flex flex-wrap items-baseline justify-between gap-1.5">
                      <h2 className="text-base font-bold text-[var(--sm-text)]">
                        {word.english}
                      </h2>
                      <span className="rounded bg-[var(--sm-surface-alt)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--sm-muted)]">
                        {word.label}
                      </span>
                    </div>

                    <p className="mt-1 text-sm font-semibold text-[var(--sm-accent-text)] font-devanagari">
                      {word.hindi}
                    </p>
                  </div>

                  {/* Category + Recognition Status */}
                  <div className="space-y-1.5 pt-0.5">
                    <div>
                      <span className="inline-block rounded-md border border-[var(--sm-indigo-border)] bg-[var(--sm-indigo-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--sm-indigo-text)]">
                        {categoryLabel}
                      </span>
                    </div>

                    <div
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                        word.inV2
                          ? "border-[var(--sm-success-border)] bg-[var(--sm-success-bg)] text-[var(--sm-success-text)]"
                          : "border-[var(--sm-warn-border)] bg-[var(--sm-warn-bg)] text-[var(--sm-warn-text)]"
                      }`}
                    >
                      <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>{recognitionText}</span>
                    </div>

                    {word.totalSamples !== null && (
                      <p className="text-[11px] text-[var(--sm-muted)]">
                        {t("learn.samplesCount", { count: word.totalSamples })}
                      </p>
                    )}
                  </div>
                </div>

                {onStartTranslating && (
                  <button
                    type="button"
                    onClick={onStartTranslating}
                    className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] px-3 py-2 text-xs font-semibold text-[var(--sm-text)] transition-colors hover:border-[var(--sm-accent)] hover:bg-[var(--sm-surface-elevated)]"
                  >
                    <span>{t("learn.practiceAction")}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-[var(--sm-accent)]" aria-hidden="true" />
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
