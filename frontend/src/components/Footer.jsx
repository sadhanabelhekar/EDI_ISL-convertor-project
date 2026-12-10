import React from "react";
import { ExternalLink } from "lucide-react";
import Logo from "./Logo";

const USEFUL_LINKS = [
  { id: "faq", label: "FAQ" },
  { id: "privacy", label: "Privacy" },
  { id: "disclaimer", label: "Disclaimer" },
  { id: "feedback", label: "Feedback" },
  { id: "sitemap", label: "Sitemap" },
  { id: "contact", label: "Contact" },
];

export default function Footer({ onNavigate }) {
  return (
    <footer className="mt-12 border-t border-[var(--sm-border)] bg-[var(--sm-sidebar)] text-[var(--sm-text)]">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand Summary */}
          <div className="space-y-3 lg:col-span-2">
            <div className="flex items-center gap-3">
              <Logo variant="mark" className="h-9 w-9 shrink-0" />
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="text-base font-bold text-[var(--sm-text)]">Samwaad</span>
                  <span className="font-display-hi text-sm font-semibold text-[var(--sm-accent)]">
                    संवाद
                  </span>
                </div>
                <p className="text-xs text-[var(--sm-muted)]">
                  Indian Sign Language to English &amp; Speech
                </p>
                <p className="font-devanagari text-xs text-[var(--sm-muted)]">
                  भारतीय सांकेतिक भाषा से अंग्रेज़ी और वाणी तक
                </p>
              </div>
            </div>
            <p className="max-w-md text-xs leading-relaxed text-[var(--sm-muted)]">
              Samwaad is an independent student project and is not an official product of ISLRTC or
              the Government of India.
            </p>
          </div>

          {/* Useful Links */}
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--sm-text)]">
              Useful Links
            </h2>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              {USEFUL_LINKS.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate?.(item.id)}
                    className="text-left text-[var(--sm-muted)] transition-colors hover:text-[var(--sm-accent)] hover:underline"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Credits & External Resources */}
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--sm-text)]">
              Credits &amp; Resources
            </h2>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <a
                  href="https://islrtc.nic.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[var(--sm-muted)] transition-colors hover:text-[var(--sm-accent)] hover:underline"
                >
                  <span>ISLRTC Official Portal</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </li>
              <li>
                <a
                  href="https://divyangjan.depwd.gov.in/islrtc/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[var(--sm-muted)] transition-colors hover:text-[var(--sm-accent)] hover:underline"
                >
                  <span>ISLRTC ISL Dictionary</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--sm-border-subtle)] pt-4 text-[11px] text-[var(--sm-muted)]">
          <span>Samwaad (संवाद) • Independent Academic &amp; Accessibility Project</span>
          <span>Last updated: December 2026</span>
        </div>
      </div>
    </footer>
  );
}
