import React from "react";
import { ArrowRight } from "lucide-react";
import { clsx } from "clsx";
import type { Rewrite } from "../types";
import { normalizeQuoteForSearch } from "../utils/evidenceMap";

interface RewritesTabProps {
  rewrites: Rewrite[];
  selectedQuote: string | null;
  onSelectQuote: (quote: string | null, sourceKey?: string | null) => void;
}

export const RewritesTab: React.FC<RewritesTabProps> = ({
  rewrites,
  selectedQuote,
  onSelectQuote,
}) => {
  if (rewrites.length === 0) {
    return (
      <div className="panel border-dashed p-6 text-center font-mono text-xs text-[var(--muted-text)]">
        No vague phrases required rewriting for this request.
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <p className="font-mono text-[11px] text-[var(--muted-text)]">
        Faithful translations from vague client wording into testable statements without adding scope. Click any row to link evidence.
      </p>

      {rewrites.map((rw) => {
        const isHighlighted =
          Boolean(selectedQuote) &&
          normalizeQuoteForSearch(selectedQuote!) ===
            normalizeQuoteForSearch(rw.original_phrase);

        return (
          <div
            key={rw.id}
            data-evidence-source={`rewrite:${rw.id}`}
            data-evidence-selected={isHighlighted ? "true" : undefined}
            onClick={() =>
              onSelectQuote(
                isHighlighted ? null : rw.original_phrase,
                isHighlighted ? null : `rewrite:${rw.id}`
              )
            }
            className={clsx(
              "panel cursor-pointer p-3 transition-colors hover:border-[var(--muted)]",
              isHighlighted && "border-[var(--accent)] bg-[var(--surface-2)]"
            )}
          >
            <div className="mb-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[var(--muted-text)]">
              <span>REWRITE // {rw.id.toUpperCase()}</span>
              <span className="tabular-nums text-[var(--text)]">
                {rw.original_phrase.length} chars -&gt; {rw.clear_text.length} chars
              </span>
            </div>

            <div className="grid gap-2 md:grid-cols-2 md:items-stretch">
              <div className="border border-[#ff5c5c]/40 bg-[#ff5c5c]/5 p-2.5">
                <div className="mb-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#ff5c5c]">
                  ORIGINAL PHRASE
                </div>
                <p className="font-mono text-xs leading-relaxed text-[#ff5c5c] line-through">
                  &ldquo;{rw.original_phrase}&rdquo;
                </p>
              </div>

              <div className="border border-[#3ddc84]/40 bg-[#3ddc84]/5 p-2.5">
                <div className="mb-1 flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#3ddc84]">
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  CLEAR WORDING
                </div>
                <p className="font-mono text-xs leading-relaxed text-[#3ddc84]">
                  {rw.clear_text}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
