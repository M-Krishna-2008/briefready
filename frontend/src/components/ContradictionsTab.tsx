import React from "react";
import { AlertTriangle, RotateCcw, XCircle } from "lucide-react";
import { clsx } from "clsx";
import type { Contradiction } from "../types";
import { normalizeQuoteForSearch } from "../utils/evidenceMap";
import { SeverityChip } from "./ui/LabelBadge";

interface ContradictionsTabProps {
  contradictions: Contradiction[];
  busyId: string | null;
  selectedQuote?: string | null;
  onToggleDismiss: (cid: string, dismissed: boolean) => void;
  onSelectQuote: (quote: string | null, sourceKey?: string | null) => void;
}

export const ContradictionsTab: React.FC<ContradictionsTabProps> = ({
  contradictions,
  busyId,
  selectedQuote = null,
  onToggleDismiss,
  onSelectQuote,
}) => {
  if (contradictions.length === 0) {
    return (
      <div className="panel border-dashed p-6 text-center font-mono text-xs text-[var(--muted-text)]">
        No conflicting statements detected in this request.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {contradictions.map((c) => {
        const normSel = selectedQuote ? normalizeQuoteForSearch(selectedQuote) : null;
        const aSelected =
          Boolean(normSel) &&
          normSel === normalizeQuoteForSearch(c.statement_a.quote);
        const bSelected =
          Boolean(normSel) &&
          normSel === normalizeQuoteForSearch(c.statement_b.quote);

        return (
          <div
            key={c.id}
            style={{
              borderLeft: `3px solid ${c.dismissed ? "var(--muted)" : "var(--sev-high)"}`,
            }}
            className={clsx(
              "panel p-3 transition-opacity",
              c.dismissed && "opacity-55"
            )}
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--rule)] pb-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <AlertTriangle
                  className={clsx(
                    "h-3.5 w-3.5",
                    c.dismissed ? "text-[var(--muted-text)]" : "text-[#ff5c5c]"
                  )}
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text)]">
                  CONFLICT // {c.id.toUpperCase()}
                </span>
                <SeverityChip level={c.severity} />
                {c.dismissed && (
                  <span className="rounded-[2px] border border-[var(--rule)] bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[var(--muted-text)]">
                    DISMISSED
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={busyId === c.id}
                onClick={() => onToggleDismiss(c.id, !c.dismissed)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[2px] border border-[var(--rule)] bg-[var(--surface-2)] px-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-45"
              >
                {c.dismissed ? (
                  <>
                    <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    RESTORE
                  </>
                ) : (
                  <>
                    <XCircle className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    DISMISS
                  </>
                )}
              </button>
            </div>

            <div className="grid gap-2 md:grid-cols-[1fr_auto_1fr] md:items-stretch">
              <button
                type="button"
                data-evidence-source={`conflict:${c.id}:a`}
                data-evidence-selected={aSelected ? "true" : undefined}
                onClick={() =>
                  onSelectQuote(
                    aSelected ? null : c.statement_a.quote,
                    aSelected ? null : `conflict:${c.id}:a`
                  )
                }
                className={clsx(
                  "flex h-full w-full flex-col justify-between border border-l-[3px] border-l-[#ff5c5c] p-2.5 text-left transition-colors",
                  aSelected
                    ? "border-[#ff5c5c] bg-[#ff5c5c]/15"
                    : "border-[var(--rule)] bg-[var(--bg)] hover:border-[#ff5c5c]/70"
                )}
              >
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#ff5c5c]">
                  CLAIM A
                </span>
                <p className="mt-1 font-mono text-xs text-[var(--text)]">
                  {c.statement_a.text}
                </p>
                <p className="mt-2 font-mono text-[11px] text-[#ff5c5c]">
                  &ldquo;{c.statement_a.quote}&rdquo;
                </p>
              </button>

              <div className="flex items-center justify-center px-1 py-1">
                <span className="border border-[#ff5c5c]/60 bg-[#ff5c5c]/10 px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-[#ff5c5c]">
                  CONFLICT
                </span>
              </div>

              <button
                type="button"
                data-evidence-source={`conflict:${c.id}:b`}
                data-evidence-selected={bSelected ? "true" : undefined}
                onClick={() =>
                  onSelectQuote(
                    bSelected ? null : c.statement_b.quote,
                    bSelected ? null : `conflict:${c.id}:b`
                  )
                }
                className={clsx(
                  "flex h-full w-full flex-col justify-between border border-l-[3px] border-l-[#ffb454] p-2.5 text-left transition-colors",
                  bSelected
                    ? "border-[#ffb454] bg-[#ffb454]/15"
                    : "border-[var(--rule)] bg-[var(--bg)] hover:border-[#ffb454]/70"
                )}
              >
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#ffb454]">
                  CLAIM B
                </span>
                <p className="mt-1 font-mono text-xs text-[var(--text)]">
                  {c.statement_b.text}
                </p>
                <p className="mt-2 font-mono text-[11px] text-[#ffb454]">
                  &ldquo;{c.statement_b.quote}&rdquo;
                </p>
              </button>
            </div>

            <p className="font-prose mt-3 text-xs leading-relaxed text-[var(--text)]">
              {c.explanation}
            </p>

            <div className="mt-2.5 border border-[#ffb454]/40 bg-[#ffb454]/5 px-2.5 py-2 font-mono text-[11px] text-[#ffb454]">
              <span className="font-semibold uppercase">RECOMMENDED ACTION: </span>
              <span className="text-[var(--text)]">{c.suggested_action}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
};
