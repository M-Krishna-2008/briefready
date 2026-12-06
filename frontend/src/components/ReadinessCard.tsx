import React, { useState } from "react";
import { clsx } from "clsx";
import type { AnalysisResult, ReadinessBand, ReadinessScore } from "../types";
import { CoverageRing } from "./charts/CoverageRing";
import { ReadinessGauge } from "./charts/ReadinessGauge";
import { ScoreTrail } from "./charts/ScoreTrail";

interface ReadinessCardProps {
  readiness: ReadinessScore;
  analysisId?: string;
  originalText?: string;
  analysis?: AnalysisResult;
}

const BAND_TEXT_CLASS: Record<ReadinessBand, string> = {
  "Not ready": "border-[#ff5c5c]/50 bg-[#ff5c5c]/10 text-[#ff5c5c]",
  "Needs decisions": "border-[#ffb454]/50 bg-[#ffb454]/10 text-[#ffb454]",
  "Almost ready": "border-[#5aa9ff]/50 bg-[#5aa9ff]/10 text-[#5aa9ff]",
  Ready: "border-[#3ddc84]/50 bg-[#3ddc84]/10 text-[#3ddc84]",
};

const ExpandableTriageList: React.FC<{
  title: string;
  items: string[];
  emptyText: string;
  accentClass: string;
}> = ({ title, items, emptyText, accentClass }) => {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? items : items.slice(0, 3);
  const hiddenCount = items.length - 3;

  return (
    <div className="space-y-1.5 border border-[var(--rule)] bg-[var(--bg)] p-2.5">
      <div className={clsx("font-mono text-[10px] font-semibold uppercase tracking-wider", accentClass)}>
        {title} ({items.length})
      </div>
      {items.length === 0 ? (
        <p className="font-mono text-[11px] text-[var(--muted-text)]">{emptyText}</p>
      ) : (
        <>
          <ul className="space-y-1 font-mono text-[11px] leading-snug text-[var(--text)]">
            {visible.map((item, idx) => (
              <li key={idx} className="flex gap-1.5">
                <span className="shrink-0 text-[var(--muted-text)]">-</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
          {hiddenCount > 0 && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="mt-1 inline-flex min-h-[28px] items-center font-mono text-[10px] uppercase tracking-wider text-[var(--accent)] hover:underline"
            >
              {expanded ? "Show less" : `+${hiddenCount} more`}
            </button>
          )}
        </>
      )}
    </div>
  );
};

export const ReadinessCard: React.FC<ReadinessCardProps> = ({
  readiness,
  analysisId = "session",
  originalText = "",
  analysis,
}) => {
  return (
    <section aria-label="Readiness diagnostics" className="panel">
      <div className="panel-header">
        <span>01 // READINESS DIAGNOSTICS</span>
        <span
          className={clsx(
            "rounded-[2px] border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
            BAND_TEXT_CLASS[readiness.band]
          )}
        >
          {readiness.band}
        </span>
      </div>

      <div className="grid gap-4 p-4 md:grid-cols-12 md:items-center">
        <div className="md:col-span-4">
          <ReadinessGauge score={readiness.score} band={readiness.band} />
        </div>

        <div className="space-y-3 md:col-span-5">
          <ScoreTrail
            analysisId={analysisId}
            score={readiness.score}
            band={readiness.band}
          />
          <p
            className={clsx(
              "text-xs leading-relaxed text-[var(--muted-text)]",
              readiness.explanation.length > 140 ? "font-prose" : "font-mono"
            )}
          >
            {readiness.explanation}
          </p>
        </div>

        <div className="flex items-center justify-center border-t border-[var(--rule)] pt-3 md:col-span-3 md:border-l md:border-t-0 md:pl-3 md:pt-0">
          {analysis ? (
            <CoverageRing originalText={originalText} analysis={analysis} />
          ) : (
            <div className="font-mono text-[11px] text-[var(--muted-text)]">
              NO QUOTE MAP
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-2 border-t border-[var(--rule)] bg-[var(--surface-2)] p-3 md:grid-cols-3">
        <ExpandableTriageList
          title="MISSING"
          items={readiness.missing}
          emptyText="None flagged"
          accentClass="text-[#ff5c5c]"
        />
        <ExpandableTriageList
          title="NEEDS APPROVAL"
          items={readiness.unresolved_decisions}
          emptyText="All decisions resolved"
          accentClass="text-[#ffb454]"
        />
        <ExpandableTriageList
          title="RISKS & CONFLICTS"
          items={readiness.risks}
          emptyText="No active conflicts"
          accentClass="text-[#ff5c5c]"
        />
      </div>
    </section>
  );
};
