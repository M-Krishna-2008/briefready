import React, { useEffect, useState } from "react";

interface ConnectorCoords {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  height: number;
  color: string;
}

interface EvidenceLinkOverlayProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  selectedQuote: string | null;
  selectedSourceKey: string | null;
  activeTab: string;
}

export const EvidenceLinkOverlay: React.FC<EvidenceLinkOverlayProps> = ({
  containerRef,
  selectedQuote,
  selectedSourceKey,
  activeTab,
}) => {
  const [coords, setCoords] = useState<ConnectorCoords | null>(null);

  useEffect(() => {
    const compute = () => {
      const root = containerRef.current;
      if (!root || !selectedQuote) {
        setCoords(null);
        return;
      }

      const target = root.querySelector<HTMLElement>(
        '[data-evidence-active="true"]'
      );
      if (!target) {
        setCoords(null);
        return;
      }

      let source: HTMLElement | null = null;
      if (selectedSourceKey) {
        source = root.querySelector<HTMLElement>(
          `[data-evidence-source="${CSS.escape(selectedSourceKey)}"]`
        );
      }
      if (!source) {
        source = root.querySelector<HTMLElement>(
          '[data-evidence-selected="true"]'
        );
      }
      if (!source) {
        setCoords(null);
        return;
      }

      const wrapRect = root.getBoundingClientRect();
      const tRect = target.getBoundingClientRect();
      const sRect = source.getBoundingClientRect();

      // Only draw horizontally when columns sit side-by-side (desktop >= lg)
      if (sRect.left <= tRect.right + 8) {
        setCoords(null);
        return;
      }

      // Skip when either anchor is scrolled out of container vertical span
      if (
        tRect.bottom < wrapRect.top ||
        tRect.top > wrapRect.bottom ||
        sRect.bottom < wrapRect.top ||
        sRect.top > wrapRect.bottom
      ) {
        setCoords(null);
        return;
      }

      const x1 = tRect.right - wrapRect.left + 2;
      const y1 = tRect.top + tRect.height / 2 - wrapRect.top;
      const x2 = sRect.left - wrapRect.left - 2;
      const y2 = sRect.top + Math.min(28, sRect.height / 2) - wrapRect.top;
      const color =
        target.style.borderBottomColor ||
        "var(--accent)";

      setCoords({
        x1,
        y1,
        x2,
        y2,
        width: wrapRect.width,
        height: wrapRect.height,
        color,
      });
    };

    const rafId = window.requestAnimationFrame(compute);
    window.addEventListener("scroll", compute, { passive: true });
    window.addEventListener("resize", compute, { passive: true });

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && containerRef.current) {
      ro = new ResizeObserver(compute);
      ro.observe(containerRef.current);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", compute);
      window.removeEventListener("resize", compute);
      ro?.disconnect();
    };
  }, [containerRef, selectedQuote, selectedSourceKey, activeTab]);

  if (
    !coords ||
    !Number.isFinite(coords.x1) ||
    !Number.isFinite(coords.y1) ||
    !Number.isFinite(coords.x2) ||
    !Number.isFinite(coords.y2) ||
    !Number.isFinite(coords.width) ||
    !Number.isFinite(coords.height) ||
    coords.width <= 0 ||
    coords.height <= 0
  ) {
    return null;
  }

  const midX = coords.x1 + (coords.x2 - coords.x1) * 0.5;
  const d = `M ${coords.x1.toFixed(1)} ${coords.y1.toFixed(1)} L ${midX.toFixed(1)} ${coords.y1.toFixed(1)} L ${midX.toFixed(1)} ${coords.y2.toFixed(1)} L ${coords.x2.toFixed(1)} ${coords.y2.toFixed(1)}`;

  return (
    <svg
      aria-hidden="true"
      width={coords.width}
      height={coords.height}
      viewBox={`0 0 ${coords.width} ${coords.height}`}
      className="pointer-events-none absolute inset-0 z-20 hidden overflow-visible lg:block"
    >
      <path
        key={`${coords.x1}-${coords.y1}-${coords.x2}-${coords.y2}`}
        d={d}
        fill="none"
        stroke={coords.color}
        strokeWidth="1.25"
        pathLength={1}
        className="evidence-line-draw"
      />
      <rect
        x={coords.x1 - 2.5}
        y={coords.y1 - 2.5}
        width="5"
        height="5"
        fill={coords.color}
      />
      <rect
        x={coords.x2 - 2.5}
        y={coords.y2 - 2.5}
        width="5"
        height="5"
        fill={coords.color}
      />
    </svg>
  );
};
