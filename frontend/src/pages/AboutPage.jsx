import React from "react";

const TECH_STACK = [
  { layer: "Computer Vision", tech: "OpenCV, MediaPipe Tasks HandLandmarker (21 3D landmarks/hand)" },
  { layer: "ML / DL Models", tech: "Scikit-Learn Random Forest (23 words), TensorFlow/Keras 2-Hand LSTM (16 sentences)" },
  { layer: "NLP Engine", tech: "Modular ISL gloss normalizer, ISL-CSLRT corpus matcher, SOV/Wh-question grammar rules" },
  { layer: "Text-to-Speech", tech: "Offline pyttsx3 speech engine with Web Speech API fallback" },
  { layer: "Backend & Web UI", tech: "Python Flask REST API + React, Vite, Tailwind CSS" },
  { layer: "Browser Extension", tech: "Chrome Manifest V3 floating overlay for Google Meet & Zoom" },
];

export default function AboutPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          About SignBridge
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          System design, technology stack, workflow, and honest model scope for our EDI demonstration.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">Problem Statement</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Individuals who communicate using Indian Sign Language (ISL) face daily communication
            barriers with non-signers in classrooms, workplaces, healthcare, and online video
            meetings. Most available tools either focus on American Sign Language (ASL) fingerspelling
            or stop at isolated word classification without forming grammatical English sentences.
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">Proposed Solution</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            SignBridge captures hand landmarks via a standard webcam, recognizes ISL glosses using
            trained ML/DL models, converts gloss sequences into grammatically structured English
            sentences, and speaks completed sentences aloud—accessible both as a web dashboard and as
            a floating assistant inside Google Meet and Zoom.
          </p>
        </section>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">Project Workflow</h2>
        <div className="mt-4 flex flex-wrap items-center gap-2 font-mono text-xs font-semibold text-slate-800">
          {[
            "Webcam",
            "MediaPipe Landmarks",
            "Trained ML/DL Model",
            "Word / Gloss Sequence",
            "NLP Grammar Engine",
            "English Text + Speech",
            "Web Dashboard & Meet/Zoom Extension",
          ].map((node, idx, arr) => (
            <React.Fragment key={node}>
              <span className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-teal-900">
                {node}
              </span>
              {idx < arr.length - 1 && (
                <span aria-hidden="true" className="text-slate-400">
                  →
                </span>
              )}
            </React.Fragment>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">Technologies Used</h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          {TECH_STACK.map((item) => (
            <div key={item.layer} className="rounded-xl border border-slate-100 bg-slate-50 p-4">
              <dt className="text-xs font-semibold uppercase tracking-wider text-teal-800">
                {item.layer}
              </dt>
              <dd className="mt-1 text-sm text-slate-700">{item.tech}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6">
        <h2 className="text-base font-semibold text-amber-950">Current Model Limitations</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-amber-900">
          <li>
            <strong>Vocabulary Scope:</strong> The word-level Random Forest model is trained on the
            23 ISL-CSLRT words that have at least 8 extracted landmark samples (51.6% accuracy on an
            80/20 test split). Static hand-shape signs perform best, while motion/pointing signs
            (such as YOU) have higher variance from single frames.
          </li>
          <li>
            <strong>Sentence LSTM Scope:</strong> The two-hand LSTM sentence classifier covers 16
            meeting sentences (40.9% accuracy on an 80/20 split) due to small per-class video sample
            counts (5–7 takes per sentence).
          </li>
          <li>
            <strong>Environmental Sensitivity:</strong> Hand landmark detection depends on adequate
            lighting, clear hand framing, and minimal occlusion.
          </li>
          <li>
            <strong>Extension Scope:</strong> The browser extension captures the local user&apos;s
            webcam feed and renders the translated English panel on Google Meet / Zoom; it does not
            intercept remote participants&apos; encrypted WebRTC video streams.
          </li>
        </ul>
      </section>
    </div>
  );
}
