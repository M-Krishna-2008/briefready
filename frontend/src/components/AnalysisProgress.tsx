import React, { useEffect, useState } from "react";
import { clsx } from "clsx";
import { safeStr } from "../utils/evidenceMap";

const STEPS = [
  { key: "READ", label: "Reading", detail: "Sanitizing control chars and normalizing line boundaries" },
  { key: "RULES", label: "Checking rules", detail: "Running deterministic regex heuristics & conflict traps" },
  { key: "MODEL", label: "Analysing", detail: "Extracting structured findings, rewrites, and conflicts" },
  { key: "VERIFY", label: "Verifying", detail: "Verifying verbatim quotes & enforcing protected fields" },
  { key: "DONE", label: "Done", detail: "Readiness score computed and saved to store" },
] as const;

export const AnalysisProgress: React.FC<{
  previewText?: string;
  isFinishing?: boolean;
}> = ({ previewText = "", isFinishing = false }) => {
  const [activeIndex, setActiveIndex] = useState(isFinishing ? STEPS.length - 1 : 0);

  useEffect(() => {
    if (isFinishing) {
      setActiveIndex(STEPS.length - 1);
      return;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev < STEPS.length - 2 ? prev + 1 : prev));
    }, 650);
    return () => window.clearInterval(timer);
  }, [isFinishing]);

  const progressPct = Math.round(((activeIndex + 1) / STEPS.length) * 100);
  const trimmedPreview = safeStr(previewText).trim();
  const excerpt =
    trimmedPreview.length > 180
      ? trimmedPreview.slice(0, 177) + "..."
      : trimmedPreview || "Awaiting payload...";

  return (
    <div className="panel" aria-live="polite" aria-busy={!isFinishing}>
      <div className="panel-header">
        <span>01 // ANALYSIS RUN LOG</span>
        <span className="font-mono tabular-nums text-[var(--accent)]">
          {progressPct}% ({activeIndex + 1}/{STEPS.length})
        </span>
      </div>

      <div className="space-y-4 p-4">
        {/* Thin flat progress bar */}
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progressPct}
          aria-label="Analysis pipeline progress"
          className="h-1.5 w-full border border-[var(--rule)] bg-[var(--bg)]"
        >
          <div
            className="h-full bg-[var(--accent)] transition-[width] duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Payload echo */}
        <div className="border border-[var(--rule)] bg-[var(--bg)] p-2.5 font-mono text-[11px] text-[var(--muted-text)]">
          <div className="mb-1 text-[10px] uppercase tracking-wider text-[var(--muted-text)]">
            INPUT STREAM ({trimmedPreview.length} CHARS)
          </div>
          <pre className="max-h-20 overflow-hidden whitespace-pre-wrap break-words text-[var(--text)]">
            {excerpt}
          </pre>
        </div>

        {/* Terminal run log lines */}
        <ol className="divide-y divide-[var(--rule)] border border-[var(--rule)] bg-[var(--bg)] font-mono text-xs tabular-nums">
          {STEPS.map((step, idx) => {
            const isComplete =
              idx < activeIndex || (isFinishing && idx === STEPS.length - 1);
            const isActive = idx === activeIndex && !isFinishing;

            return (
              <li
                key={step.key}
                className={clsx(
                  "flex flex-wrap items-center justify-between gap-2 px-3 py-2",
                  isActive && "bg-[var(--surface-2)]",
                  !isComplete && !isActive && "opacity-55"
                )}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={clsx(
                      "w-14 shrink-0 text-[11px] font-semibold",
                      isComplete && "text-[#3ddc84]",
                      isActive && "text-[#ffb454]",
                      !isComplete && !isActive && "text-[var(--muted-text)]"
                    )}
                  >
                    {isComplete ? "[ OK ]" : isActive ? "[RUN ]" : "[WAIT]"}
                  </span>
                  <span className="font-semibold text-[var(--text)]">
                    {step.label}
                  </span>
                  <span className="hidden text-[11px] text-[var(--muted-text)] sm:inline">
                    — {step.detail}
                  </span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="inline-block h-3.5 w-2 bg-[var(--accent)]"
                    />
                  )}
                </div>

                <span className="text-[10px] text-[var(--muted-text)]">
                  0{idx + 1}/0{STEPS.length}
                </span>
              </li>
            );
          })}
        </ol>

        {isFinishing && (
          <div className="flex items-center gap-2 border border-[#3ddc84]/50 bg-[#3ddc84]/10 px-3 py-2 font-mono text-xs text-[#3ddc84]">
            <span>[DONE] Pipeline verified and persisted.</span>
            <span
              aria-hidden="true"
              className="inline-block h-3.5 w-2 bg-[var(--accent)]"
            />
          </div>
        )}
      </div>
    </div>
  );
};
