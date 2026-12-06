import React from "react";
import type { EvidenceSpan } from "../../utils/evidenceMap";

interface QuoteMinimapProps {
  textLength: number;
  spans: EvidenceSpan[];
  activeQuote: string | null;
  onSelectQuote: (quote: string | null) => void;
}

export const QuoteMinimap: React.FC<QuoteMinimapProps> = ({
  textLength,
  spans,
  activeQuote,
  onSelectQuote,
}) => {
  const height = 220;
  const safeLen = Math.max(1, textLength);

  return (
    <div className="flex flex-col items-center gap-1">
      <span className="font-mono text-[9px] uppercase tracking-wider text-[var(--muted-text)]">
        MAP
      </span>
      <svg
        viewBox={`0 0 24 ${height}`}
        className="h-[220px] w-6 shrink-0 border border-[var(--rule)] bg-[var(--bg)]"
        role="img"
        aria-label={`Quote minimap showing ${spans.length} evidence spans across ${textLength} characters`}
      >
        {spans.map((span) => {
          const y = (span.start / safeLen) * height;
          const h = Math.max(5, ((span.end - span.start) / safeLen) * height);
          const isActive =
            Boolean(activeQuote) &&
            activeQuote?.trim().toLowerCase() === span.quote.trim().toLowerCase();

          return (
            <rect
              key={span.key}
              x={isActive ? 2 : 5}
              y={Math.min(height - h, Math.max(0, y))}
              width={isActive ? 20 : 14}
              height={h}
              fill={span.color}
              fillOpacity={isActive ? 1 : 0.65}
              stroke={isActive ? "#c8d3cc" : "none"}
              strokeWidth={isActive ? 1 : 0}
              className="cursor-pointer"
              onClick={() => onSelectQuote(isActive ? null : span.quote)}
            >
              <title>{`[${span.tag}] "${span.quote}"`}</title>
            </rect>
          );
        })}
      </svg>
    </div>
  );
};
