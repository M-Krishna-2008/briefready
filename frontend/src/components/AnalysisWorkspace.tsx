import React, { useRef, useState } from "react";
import { FileCheck2, Loader2 } from "lucide-react";
import { clsx } from "clsx";
import type { AnalyzeResponse } from "../types";
import {
  normalizeStatus,
  resolveImpactKey,
  resolveLabelKey,
  safeArray,
  safeDiv,
  safeStr,
} from "../utils/evidenceMap";
import { CategoryTreemap } from "./charts/CategoryTreemap";
import { ImpactMatrix } from "./charts/ImpactMatrix";
import { LabelCategoryHeatmap } from "./charts/LabelCategoryHeatmap";
import { StackedBar } from "./charts/StackedBar";
import { getLabelMeta, LABEL_ORDER } from "./charts/chartColors";
import { ContradictionsTab } from "./ContradictionsTab";
import { EvidenceLinkOverlay } from "./EvidenceLinkOverlay";
import { FindingsTab } from "./FindingsTab";
import { GapsTab } from "./GapsTab";
import { LedgerTab } from "./LedgerTab";
import { OriginalRequestCard } from "./OriginalRequestCard";
import { ReadinessCard } from "./ReadinessCard";
import { RewritesTab } from "./RewritesTab";
import { ErrorBoundary } from "./ui/ErrorBoundary";
import { MagneticButton } from "./ui/MagneticButton";

export type AnalysisTabId =
  | "findings"
  | "rewrites"
  | "contradictions"
  | "ledger"
  | "gaps";

interface AnalysisWorkspaceProps {
  analysisData: AnalyzeResponse;
  selectedQuote: string | null;
  activeTab: AnalysisTabId;
  busyFindingId: string | null;
  busyContradictionId: string | null;
  buildingBrief: boolean;
  onSelectQuote: (quote: string | null) => void;
  onChangeTab: (tab: AnalysisTabId) => void;
  onFindingAction: (
    findingId: string,
    action: "accept" | "reject" | "edit",
    editedText?: string
  ) => Promise<void>;
  onToggleContradiction: (cid: string, dismissed: boolean) => void;
  onBuildBrief: () => void;
}

export const AnalysisWorkspace: React.FC<AnalysisWorkspaceProps> = ({
  analysisData,
  selectedQuote,
  activeTab,
  busyFindingId,
  busyContradictionId,
  buildingBrief,
  onSelectQuote,
  onChangeTab,
  onFindingAction,
  onToggleContradiction,
  onBuildBrief,
}) => {
  const splitRef = useRef<HTMLDivElement | null>(null);
  const [selectedSourceKey, setSelectedSourceKey] = useState<string | null>(null);

  const analysis = analysisData?.analysis ?? {
    findings: [],
    rewrites: [],
    contradictions: [],
    gaps: [],
    clarification_points: [],
    project_summary: "",
  };
  const readiness = analysisData?.readiness ?? {
    score: 0,
    band: "Not ready" as const,
    missing: [],
    unresolved_decisions: [],
    risks: [],
    explanation: "",
  };

  const findings = safeArray(analysis.findings);
  const rewrites = safeArray(analysis.rewrites);
  const contradictions = safeArray(analysis.contradictions);
  const gaps = safeArray(analysis.gaps);
  const clarificationPoints = safeArray(analysis.clarification_points);
  const ruleHints = safeArray(analysisData?.rule_hints);
  const originalText = safeStr(analysisData?.original_text);
  const analysisId = safeStr(analysisData?.analysis_id, "session");
  const summary = safeStr(analysis.project_summary, "Structured analysis overview");

  const totalFindings = findings.length;
  const verifiedQuoteCount = findings.filter((f) =>
    Boolean(safeStr(f?.source_quote).trim())
  ).length;
  const verifiedPct = Math.round(safeDiv(verifiedQuoteCount, totalFindings) * 100);
  const pendingApprovals = findings.filter(
    (f) =>
      resolveLabelKey(f?.label) === "SUGGESTED_CONFIRM" &&
      normalizeStatus(f?.status) === "pending"
  ).length;
  const activeConflicts = contradictions.filter((c) => !c?.dismissed).length;
  const highImpactCount = findings.filter(
    (f) =>
      resolveImpactKey(f?.impact) === "high" &&
      normalizeStatus(f?.status) !== "rejected"
  ).length;
  const downgradedCount = findings.filter((f) =>
    Boolean(safeStr(f?.verification_note).trim())
  ).length;

  const labelSegments = LABEL_ORDER.map((lbl) => {
    const meta = getLabelMeta(lbl);
    return {
      key: lbl,
      label: meta.short,
      count: findings.filter(
        (f) => (resolveLabelKey(f?.label) ?? "UNKNOWN") === lbl
      ).length,
      color: meta.color,
    };
  });

  const handleSelectEvidence = (quote: string | null, sourceKey?: string | null) => {
    onSelectQuote(quote);
    setSelectedSourceKey(quote ? sourceKey ?? null : null);
  };

  const ledgerCount = findings.filter((f) => {
    const lbl = resolveLabelKey(f?.label);
    return lbl === "ASSUMED" || lbl === "SUGGESTED_CONFIRM";
  }).length;

  const tabs: Array<{ id: AnalysisTabId; label: string }> = [
    { id: "findings", label: `FINDINGS (${findings.length})` },
    { id: "rewrites", label: `REWRITES (${rewrites.length})` },
    { id: "contradictions", label: `CONFLICTS (${contradictions.length})` },
    { id: "ledger", label: `LEDGER (${ledgerCount})` },
    { id: "gaps", label: `GAPS (${gaps.length + clarificationPoints.length})` },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[var(--rule)] pb-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-mono text-lg font-bold tracking-tight text-[var(--text)]">
              00 // ANALYSIS WORKSPACE
            </h1>
            <span className="rounded-[2px] border border-[var(--rule)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--muted-text)]">
              {analysisData?.mock_used
                ? "MODEL: MOCK"
                : `MODEL: ${safeStr(analysisData?.model_used, "UNKNOWN")}`}
            </span>
            <span className="rounded-[2px] border border-[var(--rule)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--muted-text)]">
              ID: {analysisId}
            </span>
          </div>
          <p
            className={clsx(
              "mt-1.5 text-xs leading-relaxed text-[var(--muted-text)]",
              summary.length > 140 ? "font-prose text-sm" : "font-mono"
            )}
          >
            {summary}
          </p>
        </div>

        <MagneticButton
          type="button"
          disabled={buildingBrief}
          onClick={onBuildBrief}
          className="w-full shrink-0 px-4 py-2 text-xs md:w-auto"
        >
          {buildingBrief ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} aria-hidden="true" />
          ) : (
            <FileCheck2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          )}
          {buildingBrief ? "BUILDING BRIEF..." : "BUILD 13-SECTION BRIEF"}
        </MagneticButton>
      </div>

      {/* Row 1: 6-cell STATS STRIP */}
      <section
        aria-label="Analysis key metrics"
        className="grid grid-cols-2 gap-px border border-[var(--rule)] bg-[var(--rule)] sm:grid-cols-3 lg:grid-cols-6"
      >
        <div className="bg-[var(--surface)] p-3">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--muted-text)]">
            TOTAL FINDINGS
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[var(--text)]">
            {totalFindings}
          </div>
        </div>

        <div className="bg-[var(--surface)] p-3">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--muted-text)]">
            QUOTE VERIFIED
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#3ddc84]">
            {verifiedPct}%{" "}
            <span className="text-xs font-normal text-[var(--muted-text)]">
              ({verifiedQuoteCount}/{totalFindings})
            </span>
          </div>
        </div>

        <div className="bg-[var(--surface)] p-3">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--muted-text)]">
            PENDING APPROVALS
          </div>
          <div
            className={clsx(
              "mt-1 font-mono text-xl font-bold tabular-nums",
              pendingApprovals > 0 ? "text-[#ffb454]" : "text-[#3ddc84]"
            )}
          >
            {pendingApprovals}
          </div>
        </div>

        <div className="bg-[var(--surface)] p-3">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--muted-text)]">
            ACTIVE CONFLICTS
          </div>
          <div
            className={clsx(
              "mt-1 font-mono text-xl font-bold tabular-nums",
              activeConflicts > 0 ? "text-[#ff5c5c]" : "text-[#3ddc84]"
            )}
          >
            {activeConflicts}
          </div>
        </div>

        <div className="bg-[var(--surface)] p-3">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--muted-text)]">
            HIGH IMPACT
          </div>
          <div
            className={clsx(
              "mt-1 font-mono text-xl font-bold tabular-nums",
              highImpactCount > 0 ? "text-[#ff5c5c]" : "text-[var(--text)]"
            )}
          >
            {highImpactCount}
          </div>
        </div>

        <div className="bg-[var(--surface)] p-3">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--muted-text)]">
            VERIFIER DOWNGRADES
          </div>
          <div
            className={clsx(
              "mt-1 font-mono text-xl font-bold tabular-nums",
              downgradedCount > 0 ? "text-[#ffb454]" : "text-[var(--text)]"
            )}
          >
            {downgradedCount}
          </div>
        </div>
      </section>

      {/* Row 2: ReadinessGauge + ScoreTrail + CoverageRing + Expandable Triage Lists */}
      <ErrorBoundary panelName="01 // READINESS DIAGNOSTICS" resetKey={analysisId}>
        <ReadinessCard
          readiness={readiness}
          analysisId={analysisId}
          originalText={originalText}
          analysis={analysis}
        />
      </ErrorBoundary>

      {/* Row 3: DISTRIBUTION (4 charts) */}
      <section aria-label="Distribution charts" className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <ErrorBoundary panelName="02 // LABEL DISTRIBUTION" resetKey={analysisId}>
          <div className="panel">
            <div className="panel-header">02 // LABEL DISTRIBUTION</div>
            <div className="p-3">
              <StackedBar
                segments={labelSegments}
                ariaLabel={`Findings by label: ${labelSegments.map((s) => `${s.label} ${s.count}`).join(", ")}`}
                emptyText="No findings extracted."
              />
            </div>
          </div>
        </ErrorBoundary>

        <ErrorBoundary panelName="03 // CATEGORY TREEMAP" resetKey={analysisId}>
          <div className="panel">
            <div className="panel-header">03 // CATEGORY TREEMAP</div>
            <div className="p-3">
              <CategoryTreemap findings={findings} />
            </div>
          </div>
        </ErrorBoundary>

        <ErrorBoundary panelName="04 // CATEGORY × LABEL" resetKey={analysisId}>
          <div className="panel">
            <div className="panel-header">04 // CATEGORY × LABEL</div>
            <div className="p-3">
              <LabelCategoryHeatmap findings={findings} />
            </div>
          </div>
        </ErrorBoundary>

        <ErrorBoundary panelName="05 // IMPACT MATRIX" resetKey={analysisId}>
          <div className="panel">
            <div className="panel-header">05 // IMPACT MATRIX</div>
            <div className="p-3">
              <ImpactMatrix findings={findings} />
            </div>
          </div>
        </ErrorBoundary>
      </section>

      {/* Row 4: Two columns + SVG Evidence Link Overlay */}
      <div ref={splitRef} className="relative grid gap-4 lg:grid-cols-12">
        <ErrorBoundary panelName="EVIDENCE CONNECTOR" resetKey={`${analysisId}:${activeTab}`}>
          <EvidenceLinkOverlay
            containerRef={splitRef}
            selectedQuote={selectedQuote}
            selectedSourceKey={selectedSourceKey}
            activeTab={activeTab}
          />
        </ErrorBoundary>

        <div className="min-w-0 lg:col-span-5">
          <ErrorBoundary panelName="01 // VERBATIM EVIDENCE" resetKey={analysisId}>
            <OriginalRequestCard
              originalText={originalText}
              highlightedQuote={selectedQuote}
              ruleHints={ruleHints}
              analysis={analysis}
              onSelectQuote={handleSelectEvidence}
            />
          </ErrorBoundary>
        </div>

        <div className="min-w-0 space-y-3 lg:col-span-7">
          <div className="min-w-0 border-b border-[var(--rule)] bg-[var(--surface)] px-2">
            <div className="flex gap-3 overflow-x-auto" role="tablist" aria-label="Analysis views">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  onClick={() => onChangeTab(tab.id)}
                  className={clsx(
                    "min-h-[40px] whitespace-nowrap border-b-2 px-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider transition-colors",
                    activeTab === tab.id
                      ? "border-[var(--accent)] text-[var(--accent)]"
                      : "border-transparent text-[var(--muted-text)] hover:text-[var(--text)]"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <ErrorBoundary
            panelName={`TAB // ${activeTab.toUpperCase()}`}
            resetKey={`${analysisId}:${activeTab}`}
          >
            {activeTab === "findings" && (
              <FindingsTab
                findings={findings}
                selectedQuote={selectedQuote}
                onSelectQuote={handleSelectEvidence}
                onGoToLedger={() => onChangeTab("ledger")}
              />
            )}

            {activeTab === "rewrites" && (
              <RewritesTab
                rewrites={rewrites}
                selectedQuote={selectedQuote}
                onSelectQuote={handleSelectEvidence}
              />
            )}

            {activeTab === "contradictions" && (
              <ContradictionsTab
                contradictions={contradictions}
                busyId={busyContradictionId}
                selectedQuote={selectedQuote}
                onToggleDismiss={onToggleContradiction}
                onSelectQuote={handleSelectEvidence}
              />
            )}

            {activeTab === "ledger" && (
              <LedgerTab
                findings={findings}
                busyId={busyFindingId}
                onAction={onFindingAction}
              />
            )}

            {activeTab === "gaps" && (
              <GapsTab
                gaps={gaps}
                clarificationPoints={clarificationPoints}
              />
            )}
          </ErrorBoundary>
        </div>
      </div>
    </div>
  );
};
