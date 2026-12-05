import React from "react";
import { AlertTriangle, Cpu, Layers } from "lucide-react";

const TECH_STACK = [
  { layer: "Computer Vision", tech: "OpenCV + MediaPipe Tasks HandLandmarker (21 3D landmarks per hand)" },
  { layer: "ML / DL Models", tech: "V2 ExtraTrees/RandomForest normalized word models & V2/V1 2-hand Keras LSTM sentence models" },
  { layer: "NLP Engine", tech: "ISL gloss normalizer, corpus matcher, SOV/Wh-question, negation, and meeting grammar rules" },
  { layer: "Text-to-Speech", tech: "Offline pyttsx3 backend synthesizer with browser Web Speech API fallback" },
  { layer: "Backend & Web UI", tech: "Python Flask REST API + React, Vite, and Tailwind CSS" },
  { layer: "Browser Extension", tech: "Chrome Manifest V3 floating Shadow DOM panel targeting Google Meet & Zoom tabs" },
];

export default function AboutPage() {
  return (
    <div className="space-y-7">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
          About SignBridge
        </h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          System architecture, workflow stages, and honest scope for real-world ISL translation.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <section className="sb-card rounded-2xl border border-[#2E415E] bg-[#1D2A3D] p-6">
          <h2 className="text-base font-semibold text-[#F8FAFC]">Problem Statement</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">
            Individuals who communicate using Indian Sign Language (ISL) face daily communication
            barriers with non-signers in classrooms, workplaces, and online meetings. Many tools
            focus only on isolated fingerspelling or stop at disconnected word labels instead of
            grammatical English sentences.
          </p>
        </section>

        <section className="sb-card rounded-2xl border border-[#2E415E] bg-[#1D2A3D] p-6">
          <h2 className="text-base font-semibold text-[#F8FAFC]">Proposed Solution</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">
            SignBridge extracts hand landmarks from a standard webcam, predicts stabilized ISL word
            glosses or multi-frame sentence sequences, translates gloss sequences into grammatical
            English, and outputs optional speech on the web dashboard and meeting overlay.
          </p>
        </section>
      </div>

      <section className="sb-card rounded-2xl border border-[#2E415E] bg-[#1D2A3D] p-6">
        <h2 className="flex items-center gap-2 text-base font-semibold text-[#F8FAFC]">
          <Layers className="h-4 w-4 text-[#14B8A6]" aria-hidden="true" />
          Pipeline Flow
        </h2>
        <div className="mt-4 flex flex-wrap items-center gap-2 font-mono text-xs font-semibold">
          {[
            "Webcam",
            "MediaPipe Landmarks",
            "Word V2 / Sentence Model",
            "Gloss Buffer & Boundary",
            "NLP Grammar Engine",
            "English Text & Speech",
          ].map((node, idx, arr) => (
            <React.Fragment key={node}>
              <span className="rounded-lg border border-[#14B8A6]/40 bg-[#142033] px-3 py-1.5 text-[#5EEAD4]">
                {node}
              </span>
              {idx < arr.length - 1 && (
                <span aria-hidden="true" className="text-[#94A3B8]">
                  →
                </span>
              )}
            </React.Fragment>
          ))}
        </div>
      </section>

      <section className="sb-card rounded-2xl border border-[#2E415E] bg-[#1D2A3D] p-6">
        <h2 className="flex items-center gap-2 text-base font-semibold text-[#F8FAFC]">
          <Cpu className="h-4 w-4 text-[#818CF8]" aria-hidden="true" />
          Technologies Used
        </h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          {TECH_STACK.map((item) => (
            <div key={item.layer} className="rounded-xl border border-[#2B3B54] bg-[#142033] p-4">
              <dt className="text-xs font-semibold uppercase tracking-wider text-[#5EEAD4]">
                {item.layer}
              </dt>
              <dd className="mt-1.5 text-sm text-[#CBD5E1]">{item.tech}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="rounded-2xl border border-amber-500/40 bg-amber-950/25 p-6">
        <h2 className="flex items-center gap-2 text-base font-semibold text-amber-200">
          <AlertTriangle className="h-4 w-4 text-amber-400" aria-hidden="true" />
          Current Scope &amp; Practical Limitations
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[#E2E8F0]">
          <li>
            <strong>Vocabulary &amp; Pose Coverage:</strong> Word accuracy depends on hand-shape
            distinctness and recorded training coverage; similar hand postures or motion-heavy signs
            benefit from clear lighting and balanced webcam takes.
          </li>
          <li>
            <strong>Sentence Boundary Behavior:</strong> Live word mode accumulates glosses until an
            inactivity pause (~5s) finalizes and preserves the completed sentence before starting the
            next one, or until manually cleared.
          </li>
          <li>
            <strong>Chrome Extension Capture Scope:</strong> The MV3 extension runs on matching{" "}
            <code className="text-[#5EEAD4]">meet.google.com</code> and{" "}
            <code className="text-[#5EEAD4]">*.zoom.us</code> tabs using the local webcam stream; it
            does not intercept remote participants&apos; WebRTC streams.
          </li>
        </ul>
      </section>
    </div>
  );
}
