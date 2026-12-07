import React, { useEffect, useRef, useState } from "react";
import type { ReadinessBand } from "../../types";
import { resolveBandKey, safeNum, safeStr } from "../../utils/evidenceMap";
import { getBandColor } from "./chartColors";

interface ReadinessGaugeProps {
  score: number;
  band: ReadinessBand;
}

const SEGMENTS: Array<{ from: number; to: number; color: string; label: string }> = [
  { from: 0, to: 39.2, color: "var(--label-unknown)", label: "Not ready" },
  { from: 40.5, to: 64.2, color: "var(--label-suggested)", label: "Needs decisions" },
  { from: 65.5, to: 84.2, color: "var(--label-assumed)", label: "Almost ready" },
  { from: 85.5, to: 100, color: "var(--label-stated)", label: "Ready" },
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const safeAng = Number.isFinite(angleDeg) ? angleDeg : 180;
  const rad = (safeAng * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startVal: number,
  endVal: number
) {
  const startAngle = 180 + (startVal / 100) * 180;
  const endAngle = 180 + (endVal / 100) * 180;
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, endAngle);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export const ReadinessGauge: React.FC<ReadinessGaugeProps> = ({ score, band }) => {
  const safeScore = Math.max(0, Math.min(100, safeNum(score, 0)));
  const [displayScore, setDisplayScore] = useState(safeScore);
  const prevScoreRef = useRef(safeScore);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      setDisplayScore(safeScore);
      prevScoreRef.current = safeScore;
      return;
    }

    let rafId = 0;
    const from = Number.isFinite(prevScoreRef.current) ? prevScoreRef.current : safeScore;
    const to = safeScore;
    const start = performance.now();
    const duration = 450;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const val = Math.round(from + (to - from) * eased);
      setDisplayScore(val);
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        prevScoreRef.current = to;
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [safeScore]);

  const cx = 110;
  const cy = 104;
  const radius = 82;
  const shown = Number.isFinite(displayScore) ? displayScore : safeScore;
  const needleAngle = 180 + (shown / 100) * 180;
  const needleTip = polarToCartesian(cx, cy, radius - 14, needleAngle);
  const bandKey = resolveBandKey(band);
  const bandColor = getBandColor(band);
  const bandLabel = safeStr(band).trim() || "UNKNOWN";

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox="0 0 220 132"
        className="w-full max-w-[220px]"
        role="img"
        aria-label={`Readiness score ${safeScore} out of 100, status ${bandLabel}`}
      >
        {SEGMENTS.map((seg) => (
          <path
            key={seg.label}
            d={describeArc(cx, cy, radius, seg.from, seg.to)}
            fill="none"
            stroke={seg.color}
            strokeWidth="10"
            strokeLinecap="butt"
            opacity={seg.label === bandKey ? 1 : 0.24}
          />
        ))}

        {/* Threshold tick marks: 0, 40, 65, 85, 100 */}
        {[0, 40, 65, 85, 100].map((val) => {
          const ang = 180 + (val / 100) * 180;
          const inner = polarToCartesian(cx, cy, radius + 7, ang);
          const outer = polarToCartesian(cx, cy, radius + 12, ang);
          const labelPt = polarToCartesian(cx, cy, radius + 19, ang);
          return (
            <g key={val}>
              <line
                x1={inner.x}
                y1={inner.y}
                x2={outer.x}
                y2={outer.y}
                stroke="var(--muted)"
                strokeWidth="1"
              />
              <text
                x={labelPt.x}
                y={labelPt.y}
                textAnchor="middle"
                dominantBaseline="central"
                fill="var(--muted-text)"
                fontSize="8.5"
                fontFamily="JetBrains Mono, monospace"
              >
                {val}
              </text>
            </g>
          );
        })}

        {/* Active needle */}
        <line
          x1={cx}
          y1={cy}
          x2={needleTip.x}
          y2={needleTip.y}
          stroke={bandColor}
          strokeWidth="2"
        />
        <rect
          x={cx - 3.5}
          y={cy - 3.5}
          width="7"
          height="7"
          fill={bandColor}
        />

        <text
          x={cx}
          y={cy - 22}
          textAnchor="middle"
          fill={bandColor}
          fontSize="30"
          fontWeight="700"
          fontFamily="JetBrains Mono, monospace"
        >
          {shown}
        </text>
        <text
          x={cx}
          y={cy + 20}
          textAnchor="middle"
          fill={bandColor}
          fontSize="10"
          fontWeight="600"
          fontFamily="JetBrains Mono, monospace"
        >
          {`${bandLabel.toUpperCase()} · ${safeScore}/100`}
        </text>
      </svg>
    </div>
  );
};
