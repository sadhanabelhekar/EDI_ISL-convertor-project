import React, { useId } from "react";

/**
 * Reusable Samwaad brand mark and lockup derived from the canonical arch SVG.
 * Uses CSS variables so text and secondary arch contrast adapt cleanly to light/dark themes.
 */
export default function Logo({ variant = "full", showTagline = true, className = "" }) {
  const uid = useId().replace(/:/g, "");
  const archId = `samwaad-arch-${uid}`;
  const clipId = `samwaad-clip-${uid}`;

  if (variant === "mark") {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 116 116"
        role="img"
        aria-label="Samwaad emblem"
        className={className || "h-9 w-9 shrink-0"}
      >
        <defs>
          <path id={archId} d="M0 84 V42 C0 24 18 16 28 0 C38 16 56 24 56 42 V84 Z" />
          <clipPath id={clipId}>
            <use href={`#${archId}`} transform="translate(14 10)" />
          </clipPath>
        </defs>
        <use href={`#${archId}`} transform="translate(14 10)" fill="#E8731A" />
        <use href={`#${archId}`} transform="translate(46 22)" fill="var(--sm-arch-indigo, #1B2A6B)" />
        <g clipPath={`url(#${clipId})`}>
          <use href={`#${archId}`} transform="translate(46 22)" fill="#138808" />
        </g>
        <circle cx="42" cy="58" r="4" fill="#FFFFFF" />
      </svg>
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 560 140"
      role="img"
      aria-label="Samwaad — Indian Sign Language to English & Speech"
      className={className || "h-12 w-auto max-w-full shrink-0"}
    >
      <defs>
        <path id={archId} d="M0 84 V42 C0 24 18 16 28 0 C38 16 56 24 56 42 V84 Z" />
        <clipPath id={clipId}>
          <use href={`#${archId}`} transform="translate(14 10)" />
        </clipPath>
      </defs>
      <use href={`#${archId}`} transform="translate(14 10)" fill="#E8731A" />
      <use href={`#${archId}`} transform="translate(46 22)" fill="var(--sm-arch-indigo, #1B2A6B)" />
      <g clipPath={`url(#${clipId})`}>
        <use href={`#${archId}`} transform="translate(46 22)" fill="#138808" />
      </g>
      <circle cx="42" cy="58" r="4" fill="#FFFFFF" />
      <text
        x="132"
        y="78"
        fontFamily="'Tiro Devanagari Hindi', 'Noto Serif Devanagari', serif"
        fontSize="68"
        fontWeight="700"
        fill="var(--sm-logo-primary, #1B2A6B)"
      >
        संवाद
      </text>
      <text
        x="136"
        y="108"
        fontFamily="'Poppins', 'Segoe UI', Arial, sans-serif"
        fontSize="22"
        fontWeight="600"
        letterSpacing="7"
        fill="#E8731A"
      >
        SAMWAAD
      </text>
      {showTagline && (
        <text
          x="136"
          y="128"
          fontFamily="'Poppins', 'Segoe UI', Arial, sans-serif"
          fontSize="11.5"
          letterSpacing="1.2"
          fill="var(--sm-muted, #4B5563)"
        >
          Indian Sign Language to English &amp; Speech
        </text>
      )}
    </svg>
  );
}
