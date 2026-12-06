import type { FindingLabel, ImpactLevel, ReadinessBand } from "../../types";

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
