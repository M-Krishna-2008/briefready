import React, { useEffect, useRef } from "react";
import { clsx } from "clsx";
import type { AnalysisResult } from "../types";
import {
  buildEvidenceSpans,
  normalizeQuoteForSearch,
  safeArray,
  safeStr,
  type EvidenceSpan,
} from "../utils/evidenceMap";
import { QuoteMinimap } from "./charts/QuoteMinimap";

interface OriginalRequestCardProps {
  originalText: string;
  highlightedQuote: string | null;
  ruleHints: string[];
  analysis?: AnalysisResult;
  onSelectQuote?: (quote: string | null, sourceKey?: string | null) => void;
}

interface LineEntry {
  lineNumber: number;
  start: number;
  end: number;
  text: string;
}

function splitLinesWithOffsets(text: string): LineEntry[] {
  const safeText = safeStr(text);
  const lines: LineEntry[] = [];
  let start = 0;
  let lineNumber = 1;
  for (let i = 0; i <= safeText.length; i++) {
    if (i === safeText.length || safeText[i] === "\n") {
      lines.push({
        lineNumber,
        start,
        end: i,
        text: safeText.slice(start, i),
      });
      start = i + 1;
      lineNumber += 1;
    }
  }
  return lines;
}

function renderLineSegments(
  originalText: string,
  line: LineEntry,
  spans: EvidenceSpan[],
  highlightedQuote: string | null,
  onSelectQuote?: (quote: string | null, sourceKey?: string | null) => void
): React.ReactNode {
  if (line.start === line.end) {
    return "\u00A0";
  }

  const intersecting = spans.filter(
    (s) => s.end > line.start && s.start < line.end
  );
  if (intersecting.length === 0) {
    return line.text;
  }

  const normActive = normalizeQuoteForSearch(highlightedQuote);

  const boundaries = new Set<number>([line.start, line.end]);
  for (const s of intersecting) {
    boundaries.add(Math.max(line.start, s.start));
    boundaries.add(Math.min(line.end, s.end));
  }
  const sortedBounds = Array.from(boundaries).sort((a, b) => a - b);

  const nodes: React.ReactNode[] = [];
  let markedFirstActive = false;

  for (let i = 0; i < sortedBounds.length - 1; i++) {
    const segStart = sortedBounds[i];
    const segEnd = sortedBounds[i + 1];
    if (segEnd <= segStart) continue;

    const segText = originalText.slice(segStart, segEnd);
    const covering = intersecting.filter(
      (s) => s.start <= segStart && s.end >= segEnd
    );

    if (covering.length === 0) {
      nodes.push(<React.Fragment key={segStart}>{segText}</React.Fragment>);
      continue;
    }

    const activeMatch = normActive
      ? covering.find(
          (s) => normalizeQuoteForSearch(s.quote) === normActive
        )
      : undefined;
    const primary = activeMatch ?? covering[0];
    const isActive = Boolean(activeMatch);
    const isAnchorTarget = isActive && !markedFirstActive;
    if (isAnchorTarget) markedFirstActive = true;

    const color = safeStr(primary.color, "#83958b") || "#83958b";
    const bgHighlight = color.startsWith("#")
      ? `${color}26`
      : "rgba(131, 149, 139, 0.16)";
    const quoteText = safeStr(primary.quote);
    const quotePreview =
      quoteText.length > 160 ? quoteText.slice(0, 157) + "..." : quoteText;

    nodes.push(
      <mark
        key={`${segStart}-${primary.key}`}
        data-evidence-span={primary.key}
        data-evidence-active={isAnchorTarget ? "true" : undefined}
        onClick={() =>
          onSelectQuote?.(
            isActive ? null : primary.quote,
            isActive ? null : primary.key
          )
        }
        style={{
          borderBottom: `2px solid ${color}`,
          backgroundColor: isActive ? bgHighlight : "transparent",
          outline: isActive ? `1px solid ${color}` : "none",
          color: isActive ? "#ffffff" : "inherit",
        }}
        className={clsx(
          "rounded-[1px] px-[1px] transition-colors",
          onSelectQuote && "cursor-pointer"
        )}
        title={`[${safeStr(primary.tag, "EVIDENCE")}] "${quotePreview}"`}
      >
        {segText}
      </mark>
    );
  }

  return nodes;
}

export const OriginalRequestCard: React.FC<OriginalRequestCardProps> = ({
  originalText,
  highlightedQuote,
  ruleHints,
  analysis,
  onSelectQuote,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const safeText = safeStr(originalText);
  const safeHints = safeArray(ruleHints);
  const safeHighlight =
    typeof highlightedQuote === "string" && highlightedQuote.trim()
      ? highlightedQuote
      : null;

  const spans = analysis ? buildEvidenceSpans(safeText, analysis) : [];
  const lines = splitLinesWithOffsets(safeText);

  useEffect(() => {
    if (!safeHighlight || !containerRef.current) return;
    const target = containerRef.current.querySelector<HTMLElement>(
      '[data-evidence-active="true"]'
    );
    if (!target) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({
      behavior: prefersReduced ? "auto" : "smooth",
      block: "nearest",
    });
  }, [safeHighlight]);

  return (
    <div className="space-y-3 lg:sticky lg:top-[56px]">
      <div className="panel">
        <div className="panel-header">
          <span>01 // VERBATIM EVIDENCE ({lines.length} LINES)</span>
          <div className="flex items-center gap-2">
            {safeHighlight && (
              <>
                <span className="rounded-[2px] border border-[var(--accent)]/50 bg-[#3ddc84]/10 px-1.5 py-0.5 text-[10px] text-[var(--accent)]">
                  LINKED
                </span>
                {onSelectQuote && (
                  <button
                    type="button"
                    onClick={() => onSelectQuote(null, null)}
                    className="rounded-[2px] border border-[var(--rule)] bg-[var(--bg)] px-1.5 py-0.5 text-[10px] text-[var(--muted-text)] hover:border-[var(--accent)] hover:text-[var(--text)]"
                  >
                    CLEAR
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        <div ref={containerRef} className="flex gap-2 p-3">
          <div className="min-w-0 flex-1 overflow-x-auto border border-[var(--rule)] bg-[var(--bg)]">
            <div className="font-mono text-[12px] leading-[1.65] text-[var(--text)]">
              {lines.map((line) => (
                <div
                  key={line.lineNumber}
                  className="flex items-stretch border-b border-[var(--rule)]/40 last:border-b-0"
                >
                  <span
                    aria-hidden="true"
                    className="w-8 shrink-0 select-none border-r border-[var(--rule)] bg-[var(--surface)] px-1.5 py-0.5 text-right text-[11px] tabular-nums text-[var(--muted-text)]"
                  >
                    {String(line.lineNumber).padStart(2, "0")}
                  </span>
                  <span className="min-w-0 flex-1 whitespace-pre-wrap break-words px-2.5 py-0.5">
                    {renderLineSegments(
                      safeText,
                      line,
                      spans,
                      safeHighlight,
                      onSelectQuote
                    )}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {spans.length > 0 && onSelectQuote && (
            <QuoteMinimap
              textLength={safeText.length}
              spans={spans}
              activeQuote={safeHighlight}
              onSelectQuote={(q) => onSelectQuote(q, null)}
            />
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--rule)] bg-[var(--surface-2)] px-3 py-2 font-mono text-[10px] text-[var(--muted-text)]">
          <span>
            Click any finding, rewrite, conflict, or underlined span to trace evidence.
          </span>
          <span>{safeText.length} chars</span>
        </div>
      </div>

      {safeHints.length > 0 && (
        <div className="panel">
          <div className="panel-header">
            <span>02 // DETERMINISTIC PRE-CHECK SIGNALS ({safeHints.length})</span>
          </div>
          <ul className="divide-y divide-[var(--rule)]">
            {safeHints.map((hint, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 px-3 py-2 font-mono text-[11px] leading-relaxed text-[var(--text)]"
              >
                <span className="shrink-0 font-semibold text-[#ffb454]">! RULE</span>
                <span className="min-w-0 flex-1">{safeStr(hint)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
