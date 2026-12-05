import React from "react";
import {
  ArrowRight,
  Camera,
  Cpu,
  Database,
  MessageSquareText,
  Sparkles,
  Video,
  Volume2,
} from "lucide-react";

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Capture Webcam Frames",
    desc: "Streams frames cleanly from your browser or the Chrome meeting overlay without interrupting your video call.",
    icon: Camera,
  },
  {
    step: "02",
    title: "Detect Hand Landmarks",
    desc: "Extracts 21 3D landmarks per hand with scale- and translation-normalized features for single or two-hand signs.",
    icon: Cpu,
  },
  {
    step: "03",
    title: "Reconstruct English Sentences",
    desc: "Accumulates stabilized gloss tokens, handles pause boundaries, and applies ISL grammar rules.",
    icon: MessageSquareText,
  },
  {
    step: "04",
    title: "Display & Speak Output",
    desc: "Shows live readable captions with preserved previous sentences and optional voice synthesis.",
    icon: Volume2,
  },
];

const FEATURE_CARDS = [
  {
    title: "Live Translation",
    desc: "Real-time webcam translation with stability voting, pause-based sentence boundaries, preserved completed captions, and speech playback.",
    icon: Camera,
    accent: "text-[#14B8A6] bg-[#14B8A6]/15 border-[#14B8A6]/30",
  },
  {
    title: "ISL Recognition",
    desc: "Dual-model inference supporting normalized V2 classifiers and V1 baseline fallback across hand-landmark word and sequence models.",
    icon: Sparkles,
    accent: "text-[#818CF8] bg-[#6366F1]/15 border-[#6366F1]/30",
  },
  {
    title: "NLP Translation",
    desc: "Converts ISL glosses into structured English with meeting phrases, negation, possessive pronouns, and Wh-question grammar.",
    icon: MessageSquareText,
    accent: "text-[#14B8A6] bg-[#14B8A6]/15 border-[#14B8A6]/30",
  },
  {
    title: "Meeting Extension",
    desc: "Manifest V3 Chrome extension targeting Google Meet and Zoom tabs with a floating Shadow DOM caption panel for local webcam translation.",
    icon: Video,
    accent: "text-[#818CF8] bg-[#6366F1]/15 border-[#6366F1]/30",
  },
];

export default function HomePage({ onStartTranslating, onOpenAbout, onOpenCollect, backendStatus }) {
  const isOnline = backendStatus?.status === "ok";
  const wordV2Classes = backendStatus?.models?.word_v2?.num_classes;
  const wordV1Classes = backendStatus?.models?.word_rf?.num_classes ?? 23;
  const sentV2Classes = backendStatus?.models?.sentence_v2?.num_classes;
  const sentV1Classes = backendStatus?.models?.sentence_lstm?.num_classes ?? 16;

  return (
    <div className="space-y-10">
      {/* Hero Section */}
      <section className="sb-card rounded-2xl border border-[#2E415E] bg-[#1D2A3D] p-7 shadow-lg sm:p-10">
        <div className="max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#14B8A6]/40 bg-[#14B8A6]/15 px-3 py-1 text-xs font-semibold text-[#5EEAD4]">
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${isOnline ? "bg-[#14B8A6]" : "bg-amber-400"}`}
            />
            <span>SignBridge • Accessible ISL Communication Platform</span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-[#F8FAFC] sm:text-4xl">
            Real-Time Indian Sign Language to English &amp; Speech
          </h1>

          <p className="text-base leading-relaxed text-[#CBD5E1] sm:text-lg">
            SignBridge bridges communication between Indian Sign Language signers and non-signers
            using webcam hand landmarks, stabilized gloss recognition, ISL-to-English grammar
            reconstruction, and a companion browser assistant.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onStartTranslating}
              className="inline-flex items-center gap-2 rounded-xl bg-[#6366F1] px-5 py-2.5 text-sm font-semibold text-[#F8FAFC] shadow-sm transition-colors hover:bg-[#4F46E5]"
            >
              Start Live Translation
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onOpenCollect}
              className="inline-flex items-center gap-2 rounded-xl border border-[#2E415E] bg-[#142033] px-4 py-2.5 text-sm font-semibold text-[#F8FAFC] transition-colors hover:border-[#6366F1]/50 hover:bg-[#22324B]"
            >
              <Database className="h-4 w-4 text-[#14B8A6]" aria-hidden="true" />
              Dataset Studio
            </button>

            <button
              type="button"
              onClick={onOpenAbout}
              className="inline-flex items-center gap-2 rounded-xl border border-[#2E415E] bg-transparent px-4 py-2.5 text-sm font-semibold text-[#CBD5E1] transition-colors hover:bg-[#142033] hover:text-[#F8FAFC]"
            >
              Architecture &amp; Scope
            </button>
          </div>

          <dl className="grid grid-cols-1 gap-4 border-t border-[#2E415E] pt-6 sm:grid-cols-3">
            <div className="rounded-xl border border-[#2B3B54] bg-[#142033] p-4">
              <dt className="text-xs font-medium text-[#94A3B8]">Word Classifier</dt>
              <dd className="mt-1 text-lg font-semibold text-[#F8FAFC]">
                {wordV2Classes ? `${wordV2Classes} Words (V2)` : `${wordV1Classes} Words (V1)`}
              </dd>
            </div>
            <div className="rounded-xl border border-[#2B3B54] bg-[#142033] p-4">
              <dt className="text-xs font-medium text-[#94A3B8]">Sentence Sequence Model</dt>
              <dd className="mt-1 text-lg font-semibold text-[#F8FAFC]">
                {sentV2Classes ? `${sentV2Classes} Sentences (V2)` : `${sentV1Classes} Sentences (V1)`}
              </dd>
            </div>
            <div className="rounded-xl border border-[#2B3B54] bg-[#142033] p-4">
              <dt className="text-xs font-medium text-[#94A3B8]">Backend Connection</dt>
              <dd
                className={`mt-1 text-lg font-semibold ${
                  isOnline ? "text-[#5EEAD4]" : "text-amber-300"
                }`}
              >
                {isOnline ? "Ready" : "Waiting for Flask API"}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Core Feature Cards */}
      <section aria-labelledby="features-heading" className="space-y-4">
        <div>
          <h2 id="features-heading" className="text-xl font-semibold text-[#F8FAFC]">
            Platform Capabilities
          </h2>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Built for clear live captioning, transparent predictions, and dependable meeting workflows.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {FEATURE_CARDS.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="sb-card flex gap-4 rounded-2xl border border-[#2E415E] bg-[#1D2A3D] p-5 shadow-sm transition-colors hover:border-[#3E5579]"
              >
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${feat.accent}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#F8FAFC]">{feat.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#CBD5E1]">{feat.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section aria-labelledby="how-it-works-heading" className="space-y-4">
        <div>
          <h2 id="how-it-works-heading" className="text-xl font-semibold text-[#F8FAFC]">
            How It Works
          </h2>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Four structured stages from webcam hand detection to spoken English output.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="sb-card rounded-2xl border border-[#2E415E] bg-[#1D2A3D] p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-[#142033] px-2 py-0.5 font-mono text-xs font-semibold text-[#5EEAD4]">
                    STEP {item.step}
                  </span>
                  <Icon className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
                </div>
                <h3 className="mt-3.5 text-sm font-semibold text-[#F8FAFC]">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#CBD5E1]">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
