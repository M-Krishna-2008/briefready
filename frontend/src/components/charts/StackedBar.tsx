import React from "react";
import { safeArray, safeDiv, safeNum, safeStr } from "../../utils/evidenceMap";

export interface StackedSegment {
  key: string;
  label: string;
  count: number;
  color: string;
}

interface StackedBarProps {
  segments: StackedSegment[];
  ariaLabel: string;
  emptyText?: string;
}

export const StackedBar: React.FC<StackedBarProps> = ({
  segments,
  ariaLabel,
  emptyText = "No items",
}) => {
  const safeSegments = safeArray(segments).map((seg, idx) => ({
    key: safeStr(seg?.key, `seg_${idx}`),
    label: safeStr(seg?.label, "ITEM"),
    count: Math.max(0, safeNum(seg?.count, 0)),
    color: safeStr(seg?.color, "#83958b") || "#83958b",
  }));

  const total = safeSegments.reduce((acc, s) => acc + s.count, 0);

  if (!Number.isFinite(total) || total <= 0) {
    return (
      <div
        aria-label={ariaLabel}
        className="border border-dashed border-[var(--rule)] bg-[var(--bg)] px-2.5 py-2 font-mono text-[11px] text-[var(--muted-text)]"
      >
        {emptyText}
      </div>
    );
  }

  let cursor = 0;
  const width = 320;
  const barHeight = 16;

  return (
    <div className="space-y-2">
      <svg
        viewBox={`0 0 ${width} ${barHeight}`}
        preserveAspectRatio="none"
        className="h-4 w-full border border-[var(--rule)] bg-[var(--bg)]"
        role="img"
        aria-label={ariaLabel}
      >
        {safeSegments.map((seg) => {
          const count = seg.count;
          if (count <= 0) return null;
          const segWidth = safeDiv(count, total) * width;
          const x = cursor;
          cursor += segWidth;
          const pct = Math.round(safeDiv(count, total) * 100);
          return (
            <rect
              key={seg.key}
              x={x}
              y={0}
              width={Math.max(1, segWidth)}
              height={barHeight}
              fill={seg.color}
              className="chart-bar-x"
            >
              <title>{`${seg.label}: ${count} (${pct}%)`}</title>
            </rect>
          );
        })}
      </svg>

      <div className="grid grid-cols-1 gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums min-[420px]:grid-cols-2">
        {safeSegments.map((seg) => {
          const pct = Math.round(safeDiv(seg.count, total) * 100);
          return (
            <div key={seg.key} className="flex items-center justify-between gap-1.5">
              <span className="flex min-w-0 items-center gap-1.5 truncate text-[var(--muted-text)]">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="truncate">{seg.label}</span>
              </span>
              <span className="shrink-0 text-[var(--text)]">
                {seg.count} <span className="text-[var(--muted-text)]">({pct}%)</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
