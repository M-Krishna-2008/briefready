import React from "react";
import type { AnalysisResult } from "../../types";
import {
  buildEvidenceSpans,
  computeQuoteCoverage,
  safeNum,
} from "../../utils/evidenceMap";

interface CoverageRingProps {
  originalText: string;
  analysis: AnalysisResult;
}

export const CoverageRing: React.FC<CoverageRingProps> = ({
  originalText,
  analysis,
}) => {
  const spans = buildEvidenceSpans(originalText, analysis);
  const { coveredChars, totalChars, pct } = computeQuoteCoverage(
    originalText,
    spans
  );

  const safePct = Math.max(0, Math.min(100, safeNum(pct, 0)));
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (safePct / 100) * circumference;

  return (
    <div className="flex flex-col items-center gap-1.5">
      <svg
        viewBox="0 0 88 88"
        className="h-20 w-20"
        role="img"
        aria-label={`Source quote coverage: ${safePct}% (${coveredChars} of ${totalChars} characters)`}
      >
        <circle
          cx="44"
          cy="44"
          r={radius}
          fill="none"
          stroke="var(--rule)"
          strokeWidth="6"
        />
        <circle
          cx="44"
          cy="44"
          r={radius}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="6"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform="rotate(-90 44 44)"
        />
        <text
          x="44"
          y="44"
          textAnchor="middle"
          dominantBaseline="central"
          fill="var(--text)"
          fontSize="15"
          fontWeight="700"
          fontFamily="JetBrains Mono, monospace"
        >
          {`${safePct}%`}
        </text>
      </svg>
      <div className="text-center font-mono text-[10px] tabular-nums text-[var(--muted-text)]">
        <div className="uppercase tracking-wider text-[var(--text)]">
          QUOTE COVERAGE
        </div>
        <div>
          {coveredChars}/{totalChars} CHARS
        </div>
      </div>
    </div>
  );
};
