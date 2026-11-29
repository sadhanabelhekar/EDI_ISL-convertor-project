import React from "react";
import { ArrowRight, Camera, Cpu, MessageSquareText, Volume2, Video } from "lucide-react";

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Webcam Capture",
    desc: "Captures live video frames in the browser or Google Meet / Zoom extension without hardware lock conflicts.",
    icon: Camera,
  },
  {
    step: "02",
    title: "MediaPipe Hand Landmarks",
    desc: "Detects up to two hands and extracts 21 3D landmarks per hand using MediaPipe Tasks HandLandmarker.",
    icon: Cpu,
  },
  {
    step: "03",
    title: "ISL Sign Recognition & NLP",
    desc: "Predicts ISL word glosses via the trained Random Forest classifier and converts gloss sequences into grammatical English.",
    icon: MessageSquareText,
  },
  {
    step: "04",
    title: "Text & Voice Output",
    desc: "Displays readable English sentences on-screen and reads complete sentences aloud on demand.",
    icon: Volume2,
  },
];

const FEATURES = [
  {
    title: "Real-Time Gesture Debouncing",
    desc: "Stability voting and cooldown filtering avoid duplicate predictions when holding a sign steady.",
    icon: Camera,
  },
  {
    title: "ISL Grammar Reconstruction",
    desc: "Transforms gloss sequences like I + WATER + WANT or YOU + NAME + WHAT into natural English sentences.",
    icon: MessageSquareText,
  },
  {
    title: "Controlled Text-to-Speech",
    desc: "Speaks complete translated sentences rather than interrupting with every individual word.",
    icon: Volume2,
  },
  {
    title: "Meet & Zoom Floating Panel",
    desc: "Includes a Chrome Manifest V3 extension with a draggable, minimizable translation overlay for video calls.",
    icon: Video,
  },
];

export default function HomePage({ onStartTranslating, onOpenAbout, backendStatus }) {
  const wordCount = backendStatus?.models?.word_rf?.num_classes ?? 23;
  const sentCount = backendStatus?.models?.sentence_lstm?.num_classes ?? 16;

  return (
    <div className="space-y-12">
      {/* Hero */}
      <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs sm:p-12">
        <div className="max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
            Engineering Design &amp; Innovation (EDI) Project
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            SignBridge – Real-Time Indian Sign Language to English Translator
          </h1>
          <p className="text-base leading-relaxed text-slate-600 sm:text-lg">
            Bridging communication between Indian Sign Language (ISL) users and non-signers through
            real-time computer vision, ISL-to-English grammar conversion, speech synthesis, and
            online meeting support.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onStartTranslating}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-teal-800"
            >
              Start Translating
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onOpenAbout}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Architecture &amp; Limitations
            </button>
          </div>
          <dl className="grid grid-cols-2 gap-4 border-t border-slate-100 pt-6 sm:grid-cols-3">
            <div>
              <dt className="text-xs font-medium text-slate-500">Word Classifier</dt>
              <dd className="mt-1 text-lg font-semibold text-slate-900">{wordCount} ISL Words</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Sentence LSTM</dt>
              <dd className="mt-1 text-lg font-semibold text-slate-900">{sentCount} Sentences</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Dataset Basis</dt>
              <dd className="mt-1 text-lg font-semibold text-slate-900">ISL-CSLRT Corpus</dd>
            </div>
          </dl>
        </div>
      </section>

      {/* How It Works */}
      <section aria-labelledby="how-it-works-heading" className="space-y-5">
        <div>
          <h2 id="how-it-works-heading" className="text-xl font-semibold text-slate-900">
            How It Works
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            End-to-end pipeline from webcam hand landmarks to spoken English output.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-teal-700">
                    STEP {item.step}
                  </span>
                  <Icon className="h-4 w-4 text-slate-500" aria-hidden="true" />
                </div>
                <h3 className="mt-3 text-sm font-semibold text-slate-900">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Features */}
      <section aria-labelledby="features-heading" className="space-y-5">
        <div>
          <h2 id="features-heading" className="text-xl font-semibold text-slate-900">
            Core Capabilities
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Designed around practical sign-to-speech workflows and honest model evaluation.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="flex gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-teal-700">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{feat.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">{feat.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* About summary */}
      <section
        aria-labelledby="about-summary-heading"
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
      >
        <h2 id="about-summary-heading" className="text-lg font-semibold text-slate-900">
          About the Project
        </h2>
        <p className="mt-2 max-w-4xl text-sm leading-relaxed text-slate-600">
          SignBridge combines a MediaPipe HandLandmarker + Random Forest word classifier and a
          two-hand Keras LSTM sentence classifier trained on the ISL-CSLRT Corpus with a modular
          rule- and corpus-backed NLP sentence generator, a Flask REST backend, and a Manifest V3
          browser extension for Google Meet and Zoom.
        </p>
      </section>
    </div>
  );
}
