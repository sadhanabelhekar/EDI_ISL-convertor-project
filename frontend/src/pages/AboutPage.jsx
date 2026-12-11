import React from "react";
import {
  AlertTriangle,
  Cpu,
  ExternalLink,
  Layers,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useI18n } from "../i18n/I18nContext";

export default function AboutPage() {
  const { t } = useI18n();

  const pipelineNodes = [
    t("about.pipelineNodes.n1"),
    t("about.pipelineNodes.n2"),
    t("about.pipelineNodes.n3"),
    t("about.pipelineNodes.n4"),
    t("about.pipelineNodes.n5"),
    t("about.pipelineNodes.n6"),
  ];

  const techItems = [
    { layer: t("about.tech.mpTitle"), desc: t("about.tech.mpDesc") },
    { layer: t("about.tech.etTitle"), desc: t("about.tech.etDesc") },
    { layer: t("about.tech.lstmTitle"), desc: t("about.tech.lstmDesc") },
    { layer: t("about.tech.flaskTitle"), desc: t("about.tech.flaskDesc") },
    { layer: t("about.tech.reactTitle"), desc: t("about.tech.reactDesc") },
    { layer: t("about.tech.extTitle"), desc: t("about.tech.extDesc") },
  ];

  return (
    <div className="space-y-7">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--sm-text)]">
          {t("about.title")}
        </h1>
        <p className="mt-1 text-sm text-[var(--sm-muted)]">{t("about.subtitle")}</p>
      </div>

      {/* Independent Student Project Disclaimer */}
      <section className="sm-card rounded-xl border border-[var(--sm-accent-border)] bg-[var(--sm-accent-bg)] p-5">
        <h2 className="text-sm font-bold text-[var(--sm-accent-text)]">
          {t("about.noticeTitle")}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--sm-text)]">
          {t("about.noticeBody")}
        </p>
      </section>

      {/* Problem & Solution + Illustration */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="grid gap-5 sm:grid-cols-2 lg:col-span-8">
          <section className="sm-card rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-5 shadow-xs">
            <h2 className="text-base font-bold text-[var(--sm-text)]">
              {t("about.problemTitle")}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--sm-muted)]">
              {t("about.problemBody")}
            </p>
          </section>

          <section className="sm-card rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-5 shadow-xs">
            <h2 className="text-base font-bold text-[var(--sm-text)]">
              {t("about.solutionTitle")}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--sm-muted)]">
              {t("about.solutionBody")}
            </p>
          </section>
        </div>

        <div className="sm-card flex items-center justify-center rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-4 shadow-xs lg:col-span-4">
          <img
            src="/images/about/problem-solution.svg"
            alt={t("about.problemSolutionAlt")}
            data-samwaad-illustration="true"
            className="w-full max-w-xs object-contain"
          />
        </div>
      </div>

      {/* How It Works & Pipeline Flow */}
      <section className="sm-card rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-6 shadow-xs">
        <div className="grid items-center gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 className="flex items-center gap-2 text-base font-bold text-[var(--sm-text)]">
              <Layers className="h-4 w-4 text-[var(--sm-accent)]" aria-hidden="true" />
              {t("about.howTitle")}
            </h2>
            <div className="mt-4 flex flex-wrap items-center gap-2 font-mono text-xs font-semibold">
              {pipelineNodes.map((node, idx, arr) => (
                <React.Fragment key={node}>
                  <span className="rounded-lg border border-[var(--sm-indigo-border)] bg-[var(--sm-indigo-bg)] px-3 py-1.5 text-[var(--sm-indigo-text)]">
                    {node}
                  </span>
                  {idx < arr.length - 1 && (
                    <span aria-hidden="true" className="text-[var(--sm-accent)]">
                      →
                    </span>
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>
          <div className="flex justify-center lg:col-span-5">
            <img
              src="/images/about/architecture-flow.svg"
              alt={t("about.howAlt")}
              data-samwaad-illustration="true"
              className="w-full max-w-sm object-contain"
            />
          </div>
        </div>
      </section>

      {/* Technology Stack */}
      <section className="sm-card rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-6 shadow-xs">
        <h2 className="flex items-center gap-2 text-base font-bold text-[var(--sm-text)]">
          <Cpu className="h-4 w-4 text-[var(--sm-accent)]" aria-hidden="true" />
          {t("about.techTitle")}
        </h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {techItems.map((item) => (
            <div
              key={item.layer}
              className="rounded-xl border border-[var(--sm-border-subtle)] bg-[var(--sm-surface-alt)] p-4"
            >
              <dt className="text-xs font-bold uppercase tracking-wider text-[var(--sm-indigo-text)]">
                {item.layer}
              </dt>
              <dd className="mt-1.5 text-xs leading-relaxed text-[var(--sm-muted)]">
                {item.desc}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Accuracy, Limitations & Privacy */}
      <section className="sm-card rounded-xl border border-[var(--sm-warn-border)] bg-[var(--sm-warn-bg)] p-6">
        <h2 className="flex items-center gap-2 text-base font-bold text-[var(--sm-warn-text)]">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          {t("about.limitsTitle")}
        </h2>
        <ul className="mt-3 list-disc space-y-2.5 pl-5 text-sm leading-relaxed text-[var(--sm-text)]">
          <li>
            <strong>{t("about.limitsItems.l1Title")}</strong> {t("about.limitsItems.l1Body")}
          </li>
          <li>
            <strong>{t("about.limitsItems.l2Title")}</strong> {t("about.limitsItems.l2Body")}
          </li>
          <li>
            <strong>{t("about.limitsItems.l3Title")}</strong> {t("about.limitsItems.l3Body")}
          </li>
        </ul>
      </section>

      {/* Team & Mentor + Acknowledgements */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="sm-card rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-6 shadow-xs">
          <h2 className="flex items-center gap-2 text-base font-bold text-[var(--sm-text)]">
            <Users className="h-4 w-4 text-[var(--sm-accent)]" aria-hidden="true" />
            {t("about.teamTitle")}
          </h2>

          <div className="mt-4 space-y-4">
            <div className="rounded-xl border border-[var(--sm-indigo-border)] bg-[var(--sm-indigo-bg)] p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--sm-indigo-text)]">
                {t("about.team.guideHeading")}
              </div>
              <div className="mt-1 text-sm font-bold text-[var(--sm-text)]">
                Prof. Nagaraju Bogiri
              </div>
            </div>

            <div>
              <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[var(--sm-muted)]">
                {t("about.team.devTeamHeading")}
              </div>
              <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {[
                  "Sadhana Belhekar",
                  "Shivani Bankar",
                  "Jiya Barage",
                  "Bhakti Patil",
                ].map((member) => (
                  <li
                    key={member}
                    className="rounded-xl border border-[var(--sm-border-subtle)] bg-[var(--sm-surface-alt)] px-3.5 py-2.5 text-sm font-semibold text-[var(--sm-text)]"
                  >
                    {member}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="sm-card rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-6 shadow-xs">
          <h2 className="flex items-center gap-2 text-base font-bold text-[var(--sm-text)]">
            <ShieldCheck className="h-4 w-4 text-[var(--sm-success-text)]" aria-hidden="true" />
            {t("about.ackTitle")}
          </h2>
          <div className="mt-4 space-y-3">
            <a
              href="https://islrtc.nic.in"
              target="_blank"
              rel="noopener noreferrer"
              className="block rounded-xl border border-[var(--sm-border-subtle)] bg-[var(--sm-surface-alt)] p-3.5 transition-colors hover:border-[var(--sm-accent)]"
            >
              <div className="flex items-center justify-between text-xs font-bold text-[var(--sm-text)]">
                <span>{t("about.ackIslrtcTitle")}</span>
                <ExternalLink className="h-3.5 w-3.5 text-[var(--sm-accent)]" aria-hidden="true" />
              </div>
              <p className="mt-1 text-xs text-[var(--sm-muted)]">{t("about.ackIslrtcDesc")}</p>
            </a>

            <a
              href="https://divyangjan.depwd.gov.in/islrtc/"
              target="_blank"
              rel="noopener noreferrer"
              className="block rounded-xl border border-[var(--sm-border-subtle)] bg-[var(--sm-surface-alt)] p-3.5 transition-colors hover:border-[var(--sm-accent)]"
            >
              <div className="flex items-center justify-between text-xs font-bold text-[var(--sm-text)]">
                <span>{t("about.ackDictTitle")}</span>
                <ExternalLink className="h-3.5 w-3.5 text-[var(--sm-accent)]" aria-hidden="true" />
              </div>
              <p className="mt-1 text-xs text-[var(--sm-muted)]">{t("about.ackDictDesc")}</p>
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}
