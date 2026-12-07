import React from "react";
import type { Finding, ImpactLevel } from "../../types";
import {
  resolveImpactKey,
  resolveLabelKey,
  safeArray,
  safeDiv,
} from "../../utils/evidenceMap";
import { getImpactColor, getLabelMeta, LABEL_ORDER } from "./chartColors";

interface ImpactMatrixProps {
  findings: Finding[];
}

const IMPACTS: ImpactLevel[] = ["low", "medium", "high"];

export const ImpactMatrix: React.FC<ImpactMatrixProps> = ({ findings }) => {
  const safeFindings = safeArray(findings);
  const counts: Record<string, Record<ImpactLevel, number>> = {};
  let maxCount = 1;

  for (const lbl of LABEL_ORDER) {
    counts[lbl] = { low: 0, medium: 0, high: 0 };
  }

  const totalsByImpact: Record<ImpactLevel, number> = {
    low: 0,
    medium: 0,
    high: 0,
  };

  for (const f of safeFindings) {
    const lbl = resolveLabelKey(f?.label) ?? "UNKNOWN";
    const imp = resolveImpactKey(f?.impact) ?? "medium";
    totalsByImpact[imp] += 1;
    const bucket = counts[lbl];
    if (bucket) {
      bucket[imp] += 1;
      if (bucket[imp] > maxCount) {
        maxCount = bucket[imp];
      }
    }
  }

  const width = 340;
  const height = 148;
  const padL = 24;
  const padR = 10;
  const padT = 18;
  const padB = 28;
  const chartW = width - padL - padR;
  const chartH = height - padT - padB;
  const groupW = safeDiv(chartW, LABEL_ORDER.length, chartW);
  const barW = 14;
  const barGap = 4;

  return (
    <div className="space-y-2">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full border border-[var(--rule)] bg-[var(--bg)]"
        role="img"
        aria-label={`Grouped impact chart across labels: low ${totalsByImpact.low}, medium ${totalsByImpact.medium}, high ${totalsByImpact.high}`}
      >
        {[0, 0.5, 1].map((frac) => {
          const y = padT + chartH * (1 - frac);
          const tickVal = Math.round(maxCount * frac);
          return (
            <g key={frac}>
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
                {tickVal}
              </text>
            </g>
          );
        })}

        {LABEL_ORDER.map((lbl, gIdx) => {
          const gx = padL + gIdx * groupW + (groupW - (barW * 3 + barGap * 2)) / 2;
          const meta = getLabelMeta(lbl);
          return (
            <g key={lbl}>
              {IMPACTS.map((imp, bIdx) => {
                const val = counts[lbl]?.[imp] ?? 0;
                const barH =
                  safeFindings.length === 0 ? 0 : safeDiv(val, maxCount) * chartH;
                const bx = gx + bIdx * (barW + barGap);
                const by = padT + chartH - barH;
                const impColor = getImpactColor(imp);
                return (
                  <g key={imp}>
                    {val > 0 && (
                      <>
                        <rect
                          x={bx}
                          y={by}
                          width={barW}
                          height={Math.max(2, barH)}
                          fill={impColor}
                          className="chart-bar-y"
                        />
                        <text
                          x={bx + barW / 2}
                          y={by - 4}
                          textAnchor="middle"
                          fill={imp === "low" ? "var(--muted-text)" : impColor}
                          fontSize="8.5"
                          fontWeight="600"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {val}
                        </text>
                      </>
                    )}
                    <title>{`${lbl} / ${imp}: ${val}`}</title>
                  </g>
                );
              })}

              <text
                x={padL + gIdx * groupW + groupW / 2}
                y={height - 10}
                textAnchor="middle"
                fill={meta.color}
                fontSize="8.5"
                fontWeight="600"
                fontFamily="JetBrains Mono, monospace"
              >
                {meta.short}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="flex flex-wrap items-center gap-4 font-mono text-[11px] tabular-nums text-[var(--muted-text)]">
        {IMPACTS.map((imp) => (
          <span key={imp} className="inline-flex items-center gap-1.5 uppercase">
            <span
              aria-hidden="true"
              className="h-2 w-2"
              style={{ backgroundColor: getImpactColor(imp) }}
            />
            {imp}: <span className="text-[var(--text)]">{totalsByImpact[imp]}</span>
          </span>
        ))}
      </div>
    </div>
  );
};
