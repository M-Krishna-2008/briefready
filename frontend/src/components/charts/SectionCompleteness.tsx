import React from "react";
import type { BriefSection } from "../../types";
import {
  resolveLabelKey,
  safeArray,
  safeDiv,
  safeNum,
  safeStr,
} from "../../utils/evidenceMap";
import { getLabelMeta, LABEL_ORDER } from "./chartColors";

interface SectionCompletenessProps {
  sections: BriefSection[];
  onSelectSection?: (sectionKey: string) => void;
}

export const SectionCompleteness: React.FC<SectionCompletenessProps> = ({
  sections,
  onSelectSection,
}) => {
  const safeSections = safeArray(sections);
  const itemCounts = safeSections.map((s) => safeArray(s?.items).length);
  const maxItems = Math.max(1, ...itemCounts);
  const emptyCount = itemCounts.filter((c) => c === 0).length;
  const totalItems = itemCounts.reduce((sum, c) => sum + c, 0);

  const width = 520;
  const height = 118;
  const padL = 22;
  const padR = 10;
  const padT = 18;
  const padB = 24;
  const chartW = width - padL - padR;
  const chartH = height - padT - padB;
  const colW = safeSections.length > 0 ? safeDiv(chartW, safeSections.length, chartW) : chartW;
  const barW = Math.min(22, colW * 0.62);

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
        <span className="text-[var(--muted-text)]">
          {safeSections.length} SECTIONS ·{" "}
          <span className="text-[var(--text)]">{totalItems}</span> ITEMS
        </span>
        <span
          className={
            emptyCount > 0 ? "text-[#ff5c5c]" : "text-[var(--accent)]"
          }
        >
          {emptyCount} EMPTY SECTION{emptyCount === 1 ? "" : "S"}
        </span>
      </div>

      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[420px] border border-[var(--rule)] bg-[var(--bg)]"
          role="img"
          aria-label={`Section completeness across ${safeSections.length} brief sections: ${totalItems} total items, ${emptyCount} empty sections`}
        >
          {[0, maxItems].map((val) => {
            const y = padT + chartH * (1 - safeDiv(val, maxItems));
            return (
              <g key={val}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke="var(--rule)"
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

          {safeSections.map((sec, idx) => {
            const items = safeArray(sec?.items);
            const count = items.length;
            const cx = padL + idx * colW + colW / 2;
            const bx = cx - barW / 2;
            const secNum = String(safeNum(sec?.number, idx + 1)).padStart(2, "0");
            const secKey = safeStr(sec?.key, `sec_${idx}`);
            const secTitle = safeStr(sec?.title, "Section");

            let currentBottom = padT + chartH;

            return (
              <g
                key={secKey}
                className={onSelectSection ? "cursor-pointer" : undefined}
                onClick={() => onSelectSection?.(secKey)}
              >
                {count === 0 ? (
                  <>
                    <rect
                      x={bx}
                      y={padT + chartH - 8}
                      width={barW}
                      height={8}
                      fill="none"
                      stroke="#ff5c5c"
                      strokeDasharray="2 2"
                      strokeWidth="1"
                    />
                    <text
                      x={cx}
                      y={padT + chartH - 12}
                      textAnchor="middle"
                      fill="#ff5c5c"
                      fontSize="8.5"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      0
                    </text>
                  </>
                ) : (
                  <>
                    {LABEL_ORDER.map((lbl) => {
                      const segCount = items.filter(
                        (i) => (resolveLabelKey(i?.label) ?? "UNKNOWN") === lbl
                      ).length;
                      if (segCount === 0) return null;
                      const segH = safeDiv(segCount, maxItems) * chartH;
                      currentBottom -= segH;
                      return (
                        <rect
                          key={lbl}
                          x={bx}
                          y={currentBottom}
                          width={barW}
                          height={segH}
                          fill={getLabelMeta(lbl).color}
                          className="chart-bar-y"
                        />
                      );
                    })}
                    <text
                      x={cx}
                      y={currentBottom - 4}
                      textAnchor="middle"
                      fill="var(--text)"
                      fontSize="8.5"
                      fontWeight="600"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {count}
                    </text>
                  </>
                )}

                <text
                  x={cx}
                  y={height - 8}
                  textAnchor="middle"
                  fill={count === 0 ? "#ff5c5c" : "var(--muted-text)"}
                  fontSize="8.5"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {secNum}
                </text>
                <title>{`${safeNum(sec?.number, idx + 1)}. ${secTitle}: ${count} item(s)`}</title>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
