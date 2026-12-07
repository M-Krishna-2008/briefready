import React, { useEffect, useState } from "react";
import type { ReadinessBand } from "../../types";
import { safeDiv, safeNum, safeStr } from "../../utils/evidenceMap";
import { getBandColor } from "./chartColors";

interface ScoreTrailProps {
  analysisId: string;
  score: number;
  band: ReadinessBand;
}

export const ScoreTrail: React.FC<ScoreTrailProps> = ({
  analysisId,
  score,
  band,
}) => {
  const safeId = safeStr(analysisId, "session");
  const safeScore = Math.max(0, Math.min(100, safeNum(score, 0)));
  const [points, setPoints] = useState<number[]>([safeScore]);
  const [trackedId, setTrackedId] = useState<string>(safeId);

  useEffect(() => {
    if (safeId !== trackedId) {
      setTrackedId(safeId);
      setPoints([safeScore]);
      return;
    }
    setPoints((prev) => {
      if (prev.length === 0) return [safeScore];
      if (prev[prev.length - 1] === safeScore) return prev;
      return [...prev, safeScore];
    });
  }, [safeId, safeScore, trackedId]);

  const width = 220;
  const height = 64;
  const padX = 10;
  const padY = 10;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const first = safeNum(points[0], safeScore);
  const current = safeNum(points[points.length - 1], safeScore);
  const delta = current - first;
  const bandColor = getBandColor(band);

  const coords = points.map((rawVal, idx) => {
    const val = Math.max(0, Math.min(100, safeNum(rawVal, safeScore)));
    const x =
      points.length <= 1
        ? padX + innerW / 2
        : padX + safeDiv(idx, points.length - 1) * innerW;
    const y = padY + (1 - val / 100) * innerH;
    return { x, y, val };
  });

  const polylinePoints = coords
    .map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`)
    .join(" ");
  const baselineY = padY + (1 - first / 100) * innerH;
  const cap70Y = padY + (1 - 70 / 100) * innerH;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
        <span className="text-[var(--muted-text)]">
          SESSION TRAIL ({points.length} PTS)
        </span>
        <span
          style={{
            color:
              delta > 0
                ? "var(--label-stated)"
                : delta < 0
                  ? "var(--label-unknown)"
                  : "var(--muted-text)",
          }}
          className="font-semibold"
        >
          {delta > 0 ? `+${delta}` : delta === 0 ? "0" : `${delta}`} DELTA
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full border border-[var(--rule)] bg-[var(--bg)]"
        role="img"
        aria-label={`Session score sparkline: initial ${first}, current ${current}, delta ${delta}`}
      >
        {/* 70-cap reference rule */}
        <line
          x1={padX}
          y1={cap70Y}
          x2={width - padX}
          y2={cap70Y}
          stroke="var(--rule)"
          strokeDasharray="2 3"
          strokeWidth="1"
        />
        {/* Baseline from initial score */}
        <line
          x1={padX}
          y1={baselineY}
          x2={width - padX}
          y2={baselineY}
          stroke="var(--muted)"
          strokeDasharray="1 3"
          strokeWidth="1"
          opacity="0.55"
        />

        {coords.length <= 1 ? (
          <line
            x1={padX}
            y1={coords[0]?.y ?? baselineY}
            x2={width - padX}
            y2={coords[0]?.y ?? baselineY}
            stroke={bandColor}
            strokeWidth="1.5"
            opacity="0.6"
          />
        ) : (
          <polyline
            fill="none"
            stroke={bandColor}
            strokeWidth="1.75"
            points={polylinePoints}
          />
        )}

        {coords.map((pt, i) => (
          <g key={i}>
            <rect
              x={pt.x - 2.5}
              y={pt.y - 2.5}
              width="5"
              height="5"
              fill={i === coords.length - 1 ? bandColor : "var(--bg)"}
              stroke={bandColor}
              strokeWidth="1.5"
            />
            <title>{`Step ${i + 1}: ${pt.val}/100`}</title>
          </g>
        ))}

        <text
          x={padX}
          y={height - 2}
          fill="var(--muted-text)"
          fontSize="8"
          fontFamily="JetBrains Mono, monospace"
        >
          {`INIT ${first}`}
        </text>
        <text
          x={width - padX}
          y={height - 2}
          textAnchor="end"
          fill={bandColor}
          fontSize="8"
          fontWeight="600"
          fontFamily="JetBrains Mono, monospace"
        >
          {`NOW ${current}`}
        </text>
      </svg>
    </div>
  );
};
