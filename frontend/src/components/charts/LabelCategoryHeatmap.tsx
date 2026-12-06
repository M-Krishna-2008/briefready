import React from "react";
import type { Finding, FindingLabel } from "../../types";
import { LABEL_META, LABEL_ORDER } from "./chartColors";

interface LabelCategoryHeatmapProps {
  findings: Finding[];
}

export const LabelCategoryHeatmap: React.FC<LabelCategoryHeatmapProps> = ({
  findings,
}) => {
  if (findings.length === 0) {
    return (
      <div
        aria-label="Label by category heatmap: no findings"
        className="border border-dashed border-[var(--rule)] bg-[var(--bg)] px-2.5 py-6 text-center font-mono text-[11px] text-[var(--muted-text)]"
      >
        No matrix data (0 findings)
      </div>
    );
  }

  const categories = Array.from(new Set(findings.map((f) => f.category))).sort();
  const matrix = new Map<string, Record<FindingLabel, number>>();
  let maxVal = 1;

  for (const cat of categories) {
    matrix.set(cat, {
      STATED: 0,
      ASSUMED: 0,
      SUGGESTED_CONFIRM: 0,
      UNKNOWN: 0,
    });
  }
  for (const f of findings) {
    const row = matrix.get(f.category)!;
    row[f.label] += 1;
    if (row[f.label] > maxVal) maxVal = row[f.label];
  }

  const labelColW = 128;
  const cellW = 50;
  const rowH = 20;
  const headerH = 22;
  const width = labelColW + LABEL_ORDER.length * cellW + 4;
  const height = headerH + categories.length * rowH + 4;

  return (
    <div className="overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full min-w-[290px] border border-[var(--rule)] bg-[var(--bg)]"
        role="img"
        aria-label={`Heatmap of ${categories.length} categories across 4 provenance labels`}
      >
        {LABEL_ORDER.map((lbl, cIdx) => {
          const cx = labelColW + cIdx * cellW + cellW / 2;
          return (
            <text
              key={lbl}
              x={cx}
              y={14}
              textAnchor="middle"
              fill={LABEL_META[lbl].color}
              fontSize="8"
              fontWeight="600"
              fontFamily="JetBrains Mono, monospace"
            >
              {LABEL_META[lbl].short}
            </text>
          );
        })}

        {categories.map((cat, rIdx) => {
          const y = headerH + rIdx * rowH;
          const row = matrix.get(cat)!;
          const catText = cat.replace(/_/g, " ");
          const displayCat =
            catText.length > 20 ? catText.slice(0, 19) + "…" : catText;

          return (
            <g key={cat}>
              <text
                x={6}
                y={y + rowH / 2}
                dominantBaseline="central"
                fill="var(--muted-text)"
                fontSize="8.5"
                fontFamily="JetBrains Mono, monospace"
              >
                {displayCat}
              </text>

              {LABEL_ORDER.map((lbl, cIdx) => {
                const count = row[lbl];
                const x = labelColW + cIdx * cellW;
                const intensity = count === 0 ? 0 : 0.12 + (count / maxVal) * 0.28;
                const meta = LABEL_META[lbl];

                return (
                  <g key={lbl}>
                    <rect
                      x={x + 1}
                      y={y + 1}
                      width={cellW - 2}
                      height={rowH - 2}
                      fill={count === 0 ? "var(--surface)" : meta.color}
                      fillOpacity={count === 0 ? 1 : intensity}
                      stroke={count === 0 ? "var(--rule)" : meta.color}
                      strokeOpacity={count === 0 ? 0.65 : 0.55}
                      strokeWidth="1"
                    />
                    <text
                      x={x + cellW / 2}
                      y={y + rowH / 2}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill={count === 0 ? "var(--muted-text)" : "var(--text)"}
                      fontSize="9.5"
                      fontWeight={count === 0 ? "400" : "700"}
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {count}
                    </text>
                    <title>{`${catText} / ${lbl}: ${count}`}</title>
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
    </div>
  );
};
