import type { FindingLabel, ImpactLevel, ReadinessBand } from "../../types";
import {
  resolveBandKey,
  resolveImpactKey,
  resolveLabelKey,
  safeStr,
} from "../../utils/evidenceMap";

export const LABEL_META: Record<
  FindingLabel,
  { short: string; color: string; cssVar: string }
> = {
  STATED: { short: "STATED", color: "#3ddc84", cssVar: "var(--label-stated)" },
  ASSUMED: { short: "ASSUMED", color: "#5aa9ff", cssVar: "var(--label-assumed)" },
  SUGGESTED_CONFIRM: {
    short: "CONFIRM",
    color: "#ffb454",
    cssVar: "var(--label-suggested)",
  },
  UNKNOWN: { short: "UNKNOWN", color: "#ff5c5c", cssVar: "var(--label-unknown)" },
};

export const LABEL_ORDER: FindingLabel[] = [
  "STATED",
  "ASSUMED",
  "SUGGESTED_CONFIRM",
  "UNKNOWN",
];

export const IMPACT_COLOR: Record<ImpactLevel, string> = {
  low: "var(--sev-low)",
  medium: "var(--sev-medium)",
  high: "var(--sev-high)",
};

export const BAND_COLOR: Record<ReadinessBand, string> = {
  "Not ready": "var(--label-unknown)",
  "Needs decisions": "var(--label-suggested)",
  "Almost ready": "var(--label-assumed)",
  Ready: "var(--label-stated)",
};

export function getLabelMeta(label: unknown): {
  short: string;
  color: string;
  cssVar: string;
} {
  const key = resolveLabelKey(label);
  if (key) return LABEL_META[key];
  const raw = safeStr(label).trim().toUpperCase();
  return {
    short: raw || "UNKNOWN",
    color: "#83958b",
    cssVar: "var(--muted-text)",
  };
}

export function getImpactColor(impact: unknown): string {
  const key = resolveImpactKey(impact);
  return key ? IMPACT_COLOR[key] : "var(--muted-text)";
}

export function getBandColor(band: unknown): string {
  const key = resolveBandKey(band);
  return key ? BAND_COLOR[key] : "var(--muted-text)";
}
