import React from "react";
import type { HistoryItem } from "../../types";
import { safeArray, safeNum, safeStr } from "../../utils/evidenceMap";
import { getBandColor } from "./chartColors";

interface ScoreHistoryBarsProps {
  items: HistoryItem[];
  onOpenAnalysis?: (analysisId: string) => void;
}

export const ScoreHistoryBars: React.FC<ScoreHistoryBarsProps> = ({
  items,
  onOpenAnalysis,
}) => {
  const safeItems = safeArray(items);

  if (safeItems.length === 0) {
    return (
      <div
        aria-label="Score history chart: no saved analyses"
        className="border border-dashed border-[var(--rule)] bg-[var(--bg)] px-3 py-6 text-center font-mono text-[11px] text-[var(--muted-text)]"
      >
        No history records to chart.
      </div>
    );
  }

  // Sort oldest -> newest chronologically
  const ordered = [...safeItems].sort((a, b) =>
    safeStr(a?.created_at).localeCompare(safeStr(b?.created_at))
  );

  const slotW = 36;
  const padL = 28;
  const padR = 12;
  const padT = 18;
  const padB = 24;
  const width = Math.max(320, padL + padR + ordered.length * slotW);
  const height = 134;
  const chartH = height - padT - padB;
  const barW = 20;

  return (
    <div className="overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ minWidth: `${Math.min(width, 640)}px` }}
        className="h-[134px] w-full border border-[var(--rule)] bg-[var(--bg)]"
        role="img"
        aria-label={`Readiness scores oldest to newest for ${ordered.length} saved analyses`}
      >
        {[0, 40, 65, 85, 100].map((val) => {
          const y = padT + chartH * (1 - val / 100);
          return (
            <g key={val}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="var(--rule)"
                strokeDasharray={val === 0 || val === 100 ? undefined : "2 3"}
                strokeWidth="1"
              />
              <text
                x={padL - 4}
                y={y}
                textAnchor="end"
                dominantBaseline="central"
                fill="var(--muted-text)"
                fontSize="8"
                fontFamily="JetBrains Mono, monospace"
              >
                {val}
              </text>
            </g>
          );
        })}

        {ordered.map((item, idx) => {
          const score = Math.max(0, Math.min(100, safeNum(item?.score, 0)));
          const barH = Math.max(2, (score / 100) * chartH);
          const cx = padL + idx * slotW + slotW / 2;
          const bx = cx - barW / 2;
          const by = padT + chartH - barH;
          const bandLabel = safeStr(item?.band, "Unknown");
          const color = getBandColor(item?.band);
          const id = safeStr(item?.analysis_id, `row_${idx}`);
          const summary = safeStr(item?.project_summary);

          return (
            <g
              key={id}
              className={onOpenAnalysis ? "cursor-pointer" : undefined}
              onClick={() => item?.analysis_id && onOpenAnalysis?.(item.analysis_id)}
            >
              <rect
                x={bx}
                y={by}
                width={barW}
                height={barH}
                fill={color}
                className="chart-bar-y"
              />
              <text
                x={cx}
                y={by - 4}
                textAnchor="middle"
                fill={color}
                fontSize="8.5"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {score}
              </text>
              <text
                x={cx}
                y={height - 8}
                textAnchor="middle"
                fill="var(--muted-text)"
                fontSize="8"
                fontFamily="JetBrains Mono, monospace"
              >
                {`#${idx + 1}`}
              </text>
              <title>{`#${idx + 1} · ${score}/100 (${bandLabel}) · ${summary}`}</title>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
