import React from "react";
import type { Finding, FindingLabel } from "../../types";
import { LABEL_META, LABEL_ORDER } from "./chartColors";

interface CategoryTreemapProps {
  findings: Finding[];
}

interface CatNode {
  category: string;
  count: number;
  dominant: FindingLabel;
}

interface RectNode extends CatNode {
  x: number;
  y: number;
  w: number;
  h: number;
}

function layoutTreemap(
  items: CatNode[],
  x: number,
  y: number,
  w: number,
  h: number
): RectNode[] {
  if (items.length === 0 || w <= 0 || h <= 0) return [];
  if (items.length === 1) {
    return [{ ...items[0], x, y, w, h }];
  }

  const total = items.reduce((s, item) => s + item.count, 0);
  if (total === 0) return [];

  let acc = 0;
  let splitIdx = 1;
  const half = total / 2;
  for (let i = 0; i < items.length - 1; i++) {
    acc += items[i].count;
    splitIdx = i + 1;
    if (acc >= half) break;
  }

  const left = items.slice(0, splitIdx);
  const right = items.slice(splitIdx);
  const leftSum = left.reduce((s, item) => s + item.count, 0);
  const ratio = leftSum / total;

  if (w >= h) {
    const lw = w * ratio;
    return [
      ...layoutTreemap(left, x, y, lw, h),
      ...layoutTreemap(right, x + lw, y, w - lw, h),
    ];
  }

  const lh = h * ratio;
  return [
    ...layoutTreemap(left, x, y, w, lh),
    ...layoutTreemap(right, x, y + lh, w, h - lh),
  ];
}

export const CategoryTreemap: React.FC<CategoryTreemapProps> = ({ findings }) => {
  if (findings.length === 0) {
    return (
      <div
        aria-label="Category treemap: no findings"
        className="border border-dashed border-[var(--rule)] bg-[var(--bg)] px-2.5 py-6 text-center font-mono text-[11px] text-[var(--muted-text)]"
      >
        No categories to display (0 findings)
      </div>
    );
  }

  const byCat = new Map<string, Record<FindingLabel, number>>();
  for (const f of findings) {
    const entry = byCat.get(f.category) ?? {
      STATED: 0,
      ASSUMED: 0,
      SUGGESTED_CONFIRM: 0,
      UNKNOWN: 0,
    };
    entry[f.label] += 1;
    byCat.set(f.category, entry);
  }

  const nodes: CatNode[] = Array.from(byCat.entries())
    .map(([category, counts]) => {
      const total = LABEL_ORDER.reduce((sum, lbl) => sum + counts[lbl], 0);
      let dominant: FindingLabel = "STATED";
      let best = -1;
      for (const lbl of LABEL_ORDER) {
        if (counts[lbl] > best) {
          best = counts[lbl];
          dominant = lbl;
        }
      }
      return { category, count: total, dominant };
    })
    .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category));

  const rects = layoutTreemap(nodes, 1, 1, 358, 154);

  return (
    <div className="space-y-1.5">
      <svg
        viewBox="0 0 360 156"
        className="w-full border border-[var(--rule)] bg-[var(--bg)]"
        role="img"
        aria-label={`Category treemap of ${findings.length} findings across ${nodes.length} categories`}
      >
        {rects.map((tile) => {
          const meta = LABEL_META[tile.dominant];
          const label = tile.category.replace(/_/g, " ");
          const pad = 1.5;
          const rw = Math.max(0, tile.w - pad * 2);
          const rh = Math.max(0, tile.h - pad * 2);
          const showText = rw >= 38 && rh >= 24;
          const shortName =
            label.length > Math.floor((rw - 8) / 5.6)
              ? label.slice(0, Math.max(3, Math.floor((rw - 8) / 5.6) - 1)) + "…"
              : label;

          return (
            <g key={tile.category}>
              <rect
                x={tile.x + pad}
                y={tile.y + pad}
                width={rw}
                height={rh}
                fill={meta.color}
                fillOpacity={0.14}
                stroke={meta.color}
                strokeOpacity={0.65}
                strokeWidth="1"
              />
              {showText ? (
                <>
                  <text
                    x={tile.x + pad + 5}
                    y={tile.y + pad + 13}
                    fill="var(--text)"
                    fontSize="8.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {shortName}
                  </text>
                  <text
                    x={tile.x + pad + 5}
                    y={tile.y + pad + 24}
                    fill={meta.color}
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {tile.count}
                  </text>
                </>
              ) : (
                rw >= 16 &&
                rh >= 14 && (
                  <text
                    x={tile.x + pad + rw / 2}
                    y={tile.y + pad + rh / 2}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={meta.color}
                    fontSize="8.5"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {tile.count}
                  </text>
                )
              )}
              <title>{`${label}: ${tile.count} (${tile.dominant})`}</title>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
