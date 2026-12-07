import React from "react";
import { clsx } from "clsx";
import type { FindingLabel, ImpactLevel } from "../../types";
import {
  formatCategory,
  resolveImpactKey,
  resolveLabelKey,
  safeStr,
} from "../../utils/evidenceMap";

interface LabelConfigEntry {
  text: string;
  classes: string;
  blockingClasses?: string;
  square: string;
  title: string;
}

const LABEL_CONFIG: Record<FindingLabel, LabelConfigEntry> = {
  STATED: {
    text: "STATED",
    classes: "border-[#3ddc84]/50 bg-[#3ddc84]/10 text-[#3ddc84]",
    square: "bg-[#3ddc84]",
    title: "Directly stated by the client with verbatim evidence",
  },
  ASSUMED: {
    text: "ASSUMED",
    classes: "border-[#5aa9ff]/50 bg-[#5aa9ff]/10 text-[#5aa9ff]",
    square: "bg-[#5aa9ff]",
    title: "Low-impact baseline reasonably filled in by AI",
  },
  SUGGESTED_CONFIRM: {
    text: "SUGGESTED_CONFIRM",
    classes: "border-[#ffb454]/50 bg-[#ffb454]/10 text-[#ffb454]",
    square: "bg-[#ffb454]",
    title: "Affects cost, scope, or responsibility — requires your approval",
  },
  UNKNOWN: {
    text: "UNKNOWN",
    classes: "border-[#ff5c5c]/50 bg-[#ff5c5c]/10 text-[#ff5c5c]",
    blockingClasses: "border-[#ff5c5c] bg-[#ff5c5c]/20 text-[#ff5c5c]",
    square: "bg-[#ff5c5c]",
    title: "Cannot be safely determined from client request",
  },
};

function getLabelConfig(label: unknown): LabelConfigEntry {
  const key = resolveLabelKey(label);
  if (key) return LABEL_CONFIG[key];
  const raw = safeStr(label).trim().toUpperCase();
  return {
    text: raw || "UNKNOWN",
    classes: "border-[#83958b]/50 bg-[#83958b]/10 text-[#83958b]",
    square: "bg-[#83958b]",
    title: "Unrecognized classification label",
  };
}

export const LabelBadge: React.FC<{
  label: FindingLabel;
  blocking?: boolean;
  className?: string;
}> = ({ label, blocking = false, className }) => {
  const key = resolveLabelKey(label);
  const cfg = getLabelConfig(label);
  const unknownBlocking = key === "UNKNOWN" && blocking;

  return (
    <span
      title={cfg.title}
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em]",
        unknownBlocking && cfg.blockingClasses ? cfg.blockingClasses : cfg.classes,
        className
      )}
    >
      <span
        aria-hidden="true"
        className={clsx("h-1.5 w-1.5 shrink-0 rounded-none", cfg.square)}
      />
      <span>[{cfg.text}]</span>
    </span>
  );
};

const SEVERITY_CONFIG: Record<ImpactLevel, { text: string; classes: string }> = {
  low: {
    text: "low",
    classes: "border-[#66766d]/60 bg-[#111a17] text-[#83958b]",
  },
  medium: {
    text: "medium",
    classes: "border-[#ffb454]/50 bg-[#ffb454]/10 text-[#ffb454]",
  },
  high: {
    text: "high",
    classes: "border-[#ff5c5c]/50 bg-[#ff5c5c]/10 text-[#ff5c5c]",
  },
};

function getSeverityConfig(level: unknown): { text: string; classes: string } {
  const key = resolveImpactKey(level);
  if (key) return SEVERITY_CONFIG[key];
  const raw = safeStr(level).trim().toLowerCase();
  return {
    text: raw || "medium",
    classes: "border-[#83958b]/50 bg-[#111a17] text-[#83958b]",
  };
}

export const SeverityChip: React.FC<{
  level: ImpactLevel;
  className?: string;
}> = ({ level, className }) => {
  const cfg = getSeverityConfig(level);
  return (
    <span
      className={clsx(
        "inline-flex items-center rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.06em]",
        cfg.classes,
        className
      )}
    >
      {cfg.text}
    </span>
  );
};

export const CategoryChip: React.FC<{ category: string | null | undefined }> = ({
  category,
}) => {
  const label = formatCategory(category);
  return (
    <span className="inline-flex items-center rounded-[2px] border border-[var(--rule)] bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-[var(--muted-text)]">
      {label}
    </span>
  );
};
