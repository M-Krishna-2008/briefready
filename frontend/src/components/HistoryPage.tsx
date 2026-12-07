import React from "react";
import { ArrowRight, Clock, FileCheck2 } from "lucide-react";
import { clsx } from "clsx";
import type { HistoryItem, ReadinessBand } from "../types";
import {
  resolveBandKey,
  safeArray,
  safeDiv,
  safeNum,
  safeStr,
} from "../utils/evidenceMap";
import { getBandColor } from "./charts/chartColors";
import { ScoreHistoryBars } from "./charts/ScoreHistoryBars";
import { StackedBar } from "./charts/StackedBar";
import { ErrorBoundary } from "./ui/ErrorBoundary";
import { MagneticButton } from "./ui/MagneticButton";

interface HistoryPageProps {
  items: HistoryItem[];
  loading: boolean;
  onOpenAnalysis: (analysisId: string) => void;
  onOpenBrief: (briefId: string) => void;
  onNewRequest: () => void;
}

const BAND_PILL: Record<ReadinessBand, string> = {
  "Not ready": "border-[#ff5c5c]/50 bg-[#ff5c5c]/10 text-[#ff5c5c]",
  "Needs decisions": "border-[#ffb454]/50 bg-[#ffb454]/10 text-[#ffb454]",
  "Almost ready": "border-[#5aa9ff]/50 bg-[#5aa9ff]/10 text-[#5aa9ff]",
  Ready: "border-[#3ddc84]/50 bg-[#3ddc84]/10 text-[#3ddc84]",
};

function getBandPillClass(band: unknown): string {
  const key = resolveBandKey(band);
  return key
    ? BAND_PILL[key]
    : "border-[var(--rule)] bg-[var(--surface-2)] text-[var(--muted-text)]";
}

const BAND_ORDER: ReadinessBand[] = [
  "Ready",
  "Almost ready",
  "Needs decisions",
  "Not ready",
];

export const HistoryPage: React.FC<HistoryPageProps> = ({
  items,
  loading,
  onOpenAnalysis,
  onOpenBrief,
  onNewRequest,
}) => {
  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-56 skeleton-shimmer" />
        <div className="grid gap-3 md:grid-cols-3">
          <div className="h-24 skeleton-shimmer" />
          <div className="h-24 skeleton-shimmer" />
          <div className="h-24 skeleton-shimmer" />
        </div>
        {[0, 1, 2].map((n) => (
          <div key={n} className="h-20 w-full skeleton-shimmer" />
        ))}
      </div>
    );
  }

  const safeItems = safeArray(items);

  if (safeItems.length === 0) {
    return (
      <div className="panel mx-auto max-w-xl border-dashed p-8 text-center">
        <Clock
          className="mx-auto mb-3 h-5 w-5 text-[var(--muted-text)]"
          strokeWidth={1.5}
          aria-hidden="true"
        />
        <h1 className="font-mono text-base font-bold text-[var(--text)]">
          No saved analyses yet
        </h1>
        <p className="mt-1.5 font-mono text-xs text-[var(--muted-text)]">
          Analyze a vague client request to start building your brief history.
        </p>
        <MagneticButton
          type="button"
          onClick={onNewRequest}
          className="mt-5 px-4 py-2 text-xs"
        >
          ANALYZE A REQUEST
        </MagneticButton>
      </div>
    );
  }

  const totalAnalyses = safeItems.length;
  const totalScoreSum = safeItems.reduce(
    (sum, item) => sum + Math.max(0, Math.min(100, safeNum(item?.score, 0))),
    0
  );
  const avgScore = Math.round(safeDiv(totalScoreSum, totalAnalyses));

  const bandSegments = BAND_ORDER.map((band) => ({
    key: band,
    label: band.toUpperCase(),
    count: safeItems.filter((i) => resolveBandKey(i?.band) === band).length,
    color: getBandColor(band),
  }));

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--rule)] pb-3">
        <div>
          <h1 className="font-mono text-lg font-bold tracking-tight text-[var(--text)]">
            00 // ANALYSIS HISTORY
          </h1>
          <p className="mt-0.5 font-mono text-xs text-[var(--muted-text)]">
            Persisted across sessions.
          </p>
        </div>

        <MagneticButton
          type="button"
          onClick={onNewRequest}
          className="px-3.5 py-1.5 text-xs"
        >
          NEW ANALYSIS
        </MagneticButton>
      </div>

      {/* Summary Metrics + Band StackedBar */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="grid grid-cols-2 gap-px border border-[var(--rule)] bg-[var(--rule)] lg:col-span-4">
          <div className="bg-[var(--surface)] p-4">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--muted-text)]">
              TOTAL ANALYSES
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[var(--text)]">
              {totalAnalyses}
            </div>
          </div>

          <div className="bg-[var(--surface)] p-4">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--muted-text)]">
              AVERAGE SCORE
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[var(--accent)]">
              {avgScore}
              <span className="text-xs font-normal text-[var(--muted-text)]">
                /100
              </span>
            </div>
          </div>
        </div>

        <div className="panel lg:col-span-8">
          <div className="panel-header">
            <span>01 // READINESS BAND DISTRIBUTION</span>
            <span className="tabular-nums">{totalAnalyses} RECORDS</span>
          </div>
          <div className="p-3">
            <ErrorBoundary panelName="READINESS BAND DISTRIBUTION">
              <StackedBar
                segments={bandSegments}
                ariaLabel={`Readiness band distribution across ${totalAnalyses} analyses`}
              />
            </ErrorBoundary>
          </div>
        </div>
      </div>

      {/* ScoreHistoryBars */}
      <div className="panel">
        <div className="panel-header">
          <span>02 // READINESS TREND (OLDEST -&gt; NEWEST)</span>
          <span>CLICK BAR TO OPEN</span>
        </div>
        <div className="p-3">
          <ErrorBoundary panelName="READINESS TREND">
            <ScoreHistoryBars items={safeItems} onOpenAnalysis={onOpenAnalysis} />
          </ErrorBoundary>
        </div>
      </div>

      {/* Dense Table-Style Rows */}
      <section aria-label="Saved analyses table" className="panel">
        <div className="panel-header">
          <span>03 // SAVED SESSION RECORDS ({safeItems.length})</span>
        </div>

        <div className="divide-y divide-[var(--rule)]">
          {/* Desktop table column labels */}
          <div className="hidden bg-[var(--surface-2)] px-3 py-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--muted-text)] lg:grid lg:grid-cols-12 lg:gap-3">
            <div className="lg:col-span-2">SCORE &amp; BAND</div>
            <div className="lg:col-span-2">TIMESTAMP</div>
            <div className="lg:col-span-5">SUMMARY &amp; INPUT PREVIEW</div>
            <div className="text-right lg:col-span-3">ACTIONS</div>
          </div>

          {safeItems.map((item, idx) => {
            const id = safeStr(item?.analysis_id, `hist_${idx}`);
            const score = Math.max(0, Math.min(100, safeNum(item?.score, 0)));
            const bandText = safeStr(item?.band, "Unknown");
            const barColor = getBandColor(item?.band);

            return (
              <div
                key={id}
                className="grid gap-3 bg-[var(--surface)] p-3 transition-colors hover:bg-[var(--surface-2)] lg:grid-cols-12 lg:items-center"
              >
                {/* Score bar + Band tag */}
                <div className="space-y-1.5 lg:col-span-2">
                  <div className="flex items-center justify-between gap-2 font-mono text-xs tabular-nums">
                    <span className="font-bold text-[var(--text)]">
                      {score}/100
                    </span>
                    <span
                      className={clsx(
                        "rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider",
                        getBandPillClass(item?.band)
                      )}
                    >
                      {bandText}
                    </span>
                  </div>
                  <div className="h-1.5 w-full border border-[var(--rule)] bg-[var(--bg)]">
                    <div
                      className="h-full"
                      style={{
                        width: `${score}%`,
                        backgroundColor: barColor,
                      }}
                    />
                  </div>
                </div>

                {/* Timestamp */}
                <div className="font-mono text-[11px] tabular-nums text-[var(--muted-text)] lg:col-span-2">
                  {item?.created_at ? new Date(item.created_at).toLocaleString() : "—"}
                </div>

                {/* Summary + Preview */}
                <div className="min-w-0 space-y-1 lg:col-span-5">
                  <p className="font-mono text-xs font-medium text-[var(--text)]">
                    {safeStr(item?.project_summary)}
                  </p>
                  <p className="truncate font-mono text-[11px] text-[var(--muted-text)]">
                    {safeStr(item?.original_text_preview)}
                  </p>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2 lg:col-span-3 lg:justify-end">
                  {item?.brief_id && (
                    <MagneticButton
                      type="button"
                      variant="secondary"
                      onClick={() => onOpenBrief(item.brief_id!)}
                      className="px-2.5 py-1.5 text-[11px]"
                    >
                      <FileCheck2
                        className="h-3.5 w-3.5 text-[var(--accent)]"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      OPEN BRIEF
                    </MagneticButton>
                  )}
                  <MagneticButton
                    type="button"
                    onClick={() => onOpenAnalysis(id)}
                    className="px-3 py-1.5 text-[11px]"
                  >
                    OPEN ANALYSIS
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  </MagneticButton>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
