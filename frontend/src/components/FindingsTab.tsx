import React, { useState } from "react";
import { ArrowRight } from "lucide-react";
import { clsx } from "clsx";
import type { Finding, FindingLabel } from "../types";
import {
  getLabelColor,
  normalizeQuoteForSearch,
  normalizeStatus,
  resolveImpactKey,
  resolveLabelKey,
  safeArray,
  safeStr,
} from "../utils/evidenceMap";
import { CategoryChip, LabelBadge, SeverityChip } from "./ui/LabelBadge";

interface FindingsTabProps {
  findings: Finding[];
  selectedQuote: string | null;
  onSelectQuote: (quote: string | null, sourceKey?: string | null) => void;
  onGoToLedger?: () => void;
}

const FILTER_OPTIONS: Array<{ value: "ALL" | FindingLabel; label: string }> = [
  { value: "ALL", label: "ALL" },
  { value: "STATED", label: "STATED" },
  { value: "ASSUMED", label: "ASSUMED" },
  { value: "SUGGESTED_CONFIRM", label: "SUGGESTED_CONFIRM" },
  { value: "UNKNOWN", label: "UNKNOWN" },
];

export const FindingsTab: React.FC<FindingsTabProps> = ({
  findings,
  selectedQuote,
  onSelectQuote,
  onGoToLedger,
}) => {
  const [filter, setFilter] = useState<"ALL" | FindingLabel>("ALL");
  const safeFindings = safeArray(findings);

  const filtered =
    filter === "ALL"
      ? safeFindings
      : safeFindings.filter(
          (item) => (resolveLabelKey(item?.label) ?? "UNKNOWN") === filter
        );

  return (
    <div className="space-y-3">
      <div
        className="flex flex-wrap gap-1.5"
        role="group"
        aria-label="Filter findings by label"
      >
        {FILTER_OPTIONS.map((opt) => {
          const count =
            opt.value === "ALL"
              ? safeFindings.length
              : safeFindings.filter(
                  (f) => (resolveLabelKey(f?.label) ?? "UNKNOWN") === opt.value
                ).length;
          const active = filter === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => setFilter(opt.value)}
              className={clsx(
                "min-h-[40px] rounded-[2px] border px-2.5 font-mono text-[11px] font-medium uppercase tracking-wider transition-colors",
                active
                  ? "border-[var(--accent)] bg-[#3ddc84]/10 text-[var(--accent)]"
                  : "border-[var(--rule)] bg-[var(--surface)] text-[var(--muted-text)] hover:border-[var(--muted)] hover:text-[var(--text)]"
              )}
            >
              {opt.label} ({count})
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="panel border-dashed p-6 text-center font-mono text-xs text-[var(--muted-text)]">
          No findings match this filter.
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((finding, idx) => {
            const id = safeStr(finding?.id, `f_${idx + 1}`);
            const displayText =
              safeStr(finding?.user_edited_text) || safeStr(finding?.text);
            const rationale = safeStr(finding?.rationale);
            const quote = safeStr(finding?.source_quote).trim()
              ? safeStr(finding?.source_quote)
              : null;
            const verificationNote = safeStr(finding?.verification_note).trim()
              ? safeStr(finding?.verification_note)
              : null;
            const status = normalizeStatus(finding?.status);
            const resolvedLabel = resolveLabelKey(finding?.label);

            const normSelected = normalizeQuoteForSearch(selectedQuote);
            const normQuote = normalizeQuoteForSearch(quote);
            const isHighlighted =
              Boolean(normQuote) &&
              Boolean(normSelected) &&
              normSelected === normQuote;
            const borderColor = getLabelColor(finding?.label);
            const needsDecision =
              resolvedLabel === "SUGGESTED_CONFIRM" && status === "pending";

            return (
              <div
                key={id}
                data-finding-card={id}
                data-evidence-source={`finding:${id}`}
                data-evidence-selected={isHighlighted ? "true" : undefined}
                onClick={() =>
                  quote
                    ? onSelectQuote(
                        isHighlighted ? null : quote,
                        isHighlighted ? null : `finding:${id}`
                      )
                    : undefined
                }
                style={{ borderLeft: `3px solid ${borderColor}` }}
                className={clsx(
                  "panel p-3 transition-colors",
                  quote && "cursor-pointer hover:border-[var(--muted)]",
                  isHighlighted && "border-[var(--accent)] bg-[var(--surface-2)]",
                  status === "rejected" && "opacity-55"
                )}
              >
                <div className="mb-2 flex flex-wrap items-center gap-1.5">
                  <LabelBadge
                    label={finding?.label}
                    blocking={resolveImpactKey(finding?.impact) === "high"}
                  />
                  <CategoryChip category={finding?.category} />
                  <SeverityChip level={finding?.impact} />

                  <div className="ml-auto flex items-center gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--muted-text)]">
                      STATUS: {status}
                    </span>

                    {needsDecision && onGoToLedger && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onGoToLedger();
                        }}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-[2px] border border-[#ffb454] bg-[#ffb454]/10 px-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#ffb454] transition-colors hover:bg-[#ffb454] hover:text-[#07090a]"
                      >
                        DECIDE
                        <ArrowRight className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                <p className="font-mono text-xs font-medium leading-snug text-[var(--text)]">
                  {displayText}
                </p>

                {rationale && (
                  <p
                    className={clsx(
                      "mt-1.5 text-xs leading-relaxed text-[var(--muted-text)]",
                      rationale.length > 140 && "font-prose"
                    )}
                  >
                    {rationale}
                  </p>
                )}

                {quote && (
                  <div className="mt-2.5 flex items-start gap-2 border border-[#3ddc84]/35 bg-[#3ddc84]/5 px-2.5 py-1.5 font-mono text-[11px] text-[#3ddc84]">
                    <span className="shrink-0 font-semibold uppercase tracking-wider">
                      QUOTE:
                    </span>
                    <span className="min-w-0 break-words">&ldquo;{quote}&rdquo;</span>
                  </div>
                )}

                {verificationNote && (
                  <p className="mt-2 border-l-2 border-[#ffb454] pl-2 font-mono text-[11px] text-[#ffb454]">
                    VERIFICATION: {verificationNote}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
