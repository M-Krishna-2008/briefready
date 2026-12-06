import React from "react";
import { clsx } from "clsx";
import type { ClarificationPoint, GapItem } from "../types";
import { SeverityChip } from "./ui/LabelBadge";

interface GapsTabProps {
  gaps: GapItem[];
  clarificationPoints: ClarificationPoint[];
}

export const GapsTab: React.FC<GapsTabProps> = ({
  gaps,
  clarificationPoints,
}) => {
  return (
    <div className="space-y-4">
      <section aria-label="Identified gaps" className="panel">
        <div className="panel-header">
          <span>01 // DETECTED GAPS &amp; AMBIGUITIES ({gaps.length})</span>
        </div>

        {gaps.length === 0 ? (
          <div className="p-4 font-mono text-xs text-[var(--muted-text)]">
            No missing, ambiguous, or vague gaps flagged.
          </div>
        ) : (
          <ul className="divide-y divide-[var(--rule)]">
            {gaps.map((gap) => (
              <li
                key={gap.id}
                className="flex flex-col gap-1.5 p-3 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-[2px] border border-[var(--rule)] bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text)]">
                      {gap.kind}
                    </span>
                    <SeverityChip level={gap.severity} />
                  </div>
                  <p className="font-mono text-xs leading-relaxed text-[var(--text)]">
                    {gap.description}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Clarification points" className="panel">
        <div className="panel-header">
          <span>
            02 // CLARIFICATION POINTS ({clarificationPoints.length})
          </span>
        </div>

        {clarificationPoints.length === 0 ? (
          <div className="p-4 font-mono text-xs text-[var(--muted-text)]">
            No unresolved clarification points recorded.
          </div>
        ) : (
          <ul className="divide-y divide-[var(--rule)]">
            {clarificationPoints.map((cp, idx) => (
              <li
                key={cp.id}
                style={{
                  borderLeft: `3px solid ${cp.blocking ? "var(--label-unknown)" : "var(--label-suggested)"}`,
                }}
                className="space-y-1.5 p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--muted-text)]">
                    Q{String(idx + 1).padStart(2, "0")}
                  </span>
                  <span
                    className={clsx(
                      "rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider",
                      cp.blocking
                        ? "border-[#ff5c5c]/60 bg-[#ff5c5c]/10 text-[#ff5c5c]"
                        : "border-[#ffb454]/60 bg-[#ffb454]/10 text-[#ffb454]"
                    )}
                  >
                    {cp.blocking ? "BLOCKING" : "NON-BLOCKING"}
                  </span>
                </div>
                <p className="font-mono text-xs font-medium leading-snug text-[var(--text)]">
                  {cp.question}
                </p>
                <p className="font-prose text-xs leading-relaxed text-[var(--muted-text)]">
                  Why it matters: {cp.why_it_matters}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
