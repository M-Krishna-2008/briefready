import React from "react";
import { clsx } from "clsx";
import type { AnalyzeResponse, Brief, HealthResponse, ReadinessBand } from "../types";
import {
  normalizeStatus,
  resolveBandKey,
  resolveLabelKey,
  safeArray,
  safeNum,
  safeStr,
} from "../utils/evidenceMap";

interface StatusBarProps {
  page: "input" | "analysis" | "brief" | "history";
  health: HealthResponse | null;
  analysisData: AnalyzeResponse | null;
  briefData: Brief | null;
  briefDirty?: boolean;
  inputCharCount: number;
  maxChars: number;
}

const BAND_TEXT: Record<ReadinessBand, string> = {
  "Not ready": "text-[#ff5c5c]",
  "Needs decisions": "text-[#ffb454]",
  "Almost ready": "text-[#5aa9ff]",
  Ready: "text-[#3ddc84]",
};

function getBandTextClass(band: unknown): string {
  const key = resolveBandKey(band);
  return key ? BAND_TEXT[key] : "text-[var(--muted-text)]";
}

export const StatusBar: React.FC<StatusBarProps> = ({
  page,
  health,
  analysisData,
  briefData,
  briefDirty = false,
  inputCharCount,
  maxChars,
}) => {
  const modelLabel = analysisData
    ? analysisData.mock_used
      ? "MOCK"
      : safeStr(analysisData.model_used, "LIVE")
    : health
      ? health.mock_ai
        ? "MOCK"
        : safeStr(health.model, "LIVE")
      : "CONNECTING";

  const pendingApprovals = analysisData
    ? safeArray(analysisData?.analysis?.findings).filter(
        (f) =>
          resolveLabelKey(f?.label) === "SUGGESTED_CONFIRM" &&
          normalizeStatus(f?.status) === "pending"
      ).length
    : null;

  const readinessScore = analysisData
    ? Math.max(0, Math.min(100, safeNum(analysisData?.readiness?.score, 0)))
    : 0;
  const readinessBand = analysisData
    ? safeStr(analysisData?.readiness?.band).trim() || "UNKNOWN"
    : "";

  return (
    <footer
      aria-label="Console status bar"
      className="fixed bottom-0 left-0 right-0 z-40 h-[26px] border-t border-[var(--rule)] bg-[var(--surface)] font-mono text-[11px] tabular-nums text-[var(--muted-text)]"
    >
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-3 px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <span className="inline-flex shrink-0 items-center gap-1.5 font-semibold text-[var(--text)]">
            <span aria-hidden="true" className="h-1.5 w-1.5 bg-[var(--accent)]" />
            VIEW:{safeStr(page, "input").toUpperCase()}
          </span>

          <span aria-hidden="true" className="text-[var(--rule)]">|</span>

          <span className="hidden truncate sm:inline">
            MODEL:{" "}
            <span
              className={clsx(
                modelLabel === "MOCK" ? "text-[#ffb454]" : "text-[var(--text)]"
              )}
            >
              {modelLabel}
            </span>
          </span>
        </div>

        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          {page === "input" && (
            <span
              className={clsx(
                "shrink-0",
                inputCharCount > maxChars
                  ? "font-semibold text-[#ff5c5c]"
                  : "text-[var(--text)]"
              )}
            >
              CHARS:{inputCharCount}/{maxChars}
            </span>
          )}

          {analysisData && (
            <>
              <span className="shrink-0">
                SCORE:{" "}
                <span className={clsx("font-semibold", getBandTextClass(readinessBand))}>
                  {readinessScore}/100 ({readinessBand.toUpperCase()})
                </span>
              </span>

              <span aria-hidden="true" className="hidden text-[var(--rule)] sm:inline">|</span>

              <span className="hidden shrink-0 sm:inline">
                PENDING:{" "}
                <span
                  className={clsx(
                    "font-semibold",
                    pendingApprovals && pendingApprovals > 0
                      ? "text-[#ffb454]"
                      : "text-[var(--accent)]"
                  )}
                >
                  {pendingApprovals}
                </span>
              </span>
            </>
          )}

          {page === "brief" && briefData && (
            <>
              <span aria-hidden="true" className="hidden text-[var(--rule)] md:inline">|</span>
              <span className="hidden shrink-0 md:inline">
                ID: <span className="text-[var(--text)]">{safeStr(briefData.brief_id)}</span>{" "}
                <span className={briefDirty ? "text-[#ffb454]" : "text-[#3ddc84]"}>
                  {briefDirty ? "[UNSAVED]" : "[SAVED]"}
                </span>
              </span>
            </>
          )}
        </div>
      </div>
    </footer>
  );
};
