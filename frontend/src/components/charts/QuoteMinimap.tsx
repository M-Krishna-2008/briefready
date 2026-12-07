import React from "react";
import {
  normalizeQuoteForSearch,
  safeArray,
  safeDiv,
  safeNum,
  safeStr,
  type EvidenceSpan,
} from "../../utils/evidenceMap";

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
  const safeLen = Math.max(1, safeNum(textLength, 1));
  const safeSpans = safeArray(spans);
  const normActive = normalizeQuoteForSearch(activeQuote);

  return (
    <div className="flex flex-col items-center gap-1">
      <span className="font-mono text-[9px] uppercase tracking-wider text-[var(--muted-text)]">
        MAP
      </span>
      <svg
        viewBox={`0 0 24 ${height}`}
        className="h-[220px] w-6 shrink-0 border border-[var(--rule)] bg-[var(--bg)]"
        role="img"
        aria-label={`Quote minimap showing ${safeSpans.length} evidence spans across ${safeNum(textLength, 0)} characters`}
      >
        {safeSpans.map((span, idx) => {
          const quote = safeStr(span?.quote);
          if (!quote) return null;
          const start = Math.max(0, Math.min(safeLen, safeNum(span?.start, 0)));
          const end = Math.max(start, Math.min(safeLen, safeNum(span?.end, start)));
          if (end <= start) return null;

          const y = safeDiv(start, safeLen) * height;
          const h = Math.max(5, safeDiv(end - start, safeLen) * height);
          const normSpan = normalizeQuoteForSearch(quote);
          const isActive = Boolean(normActive) && normActive === normSpan;
          const color = safeStr(span?.color, "#83958b") || "#83958b";
          const quotePreview =
            quote.length > 140 ? quote.slice(0, 137) + "..." : quote;

          return (
            <rect
              key={safeStr(span?.key, `span_${idx}`)}
              x={isActive ? 2 : 5}
              y={Math.min(height - h, Math.max(0, y))}
              width={isActive ? 20 : 14}
              height={h}
              fill={color}
              fillOpacity={isActive ? 1 : 0.65}
              stroke={isActive ? "#c8d3cc" : "none"}
              strokeWidth={isActive ? 1 : 0}
              className="cursor-pointer"
              onClick={() => onSelectQuote(isActive ? null : quote)}
            >
              <title>{`[${safeStr(span?.tag, "EVIDENCE")}] "${quotePreview}"`}</title>
            </rect>
          );
        })}
      </svg>
    </div>
  );
};
