import type {
  AnalysisResult,
  FindingLabel,
  ImpactLevel,
  ReadinessBand,
} from "../types";

export interface TextRange {
  start: number;
  end: number;
}

export interface EvidenceSpan {
  key: string;
  quote: string;
  start: number;
  end: number;
  color: string;
  tag: FindingLabel | "REWRITE" | "CONFLICT" | string;
}

export function safeArray<T>(val: T[] | null | undefined): T[] {
  return Array.isArray(val) ? val.filter((item): item is T => item != null) : [];
}

export function safeStr(val: unknown, fallback = ""): string {
  if (typeof val === "string") return val;
  if (val == null) return fallback;
  return String(val);
}

export function formatCategory(category: string | null | undefined): string {
  const clean = typeof category === "string" ? category.trim() : "";
  return (clean || "uncategorised").replace(/_/g, " ");
}

export function safeNum(val: unknown, fallback = 0): number {
  if (typeof val === "number") return Number.isFinite(val) ? val : fallback;
  if (typeof val === "string" && val.trim() !== "") {
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

export function safeDiv(numerator: number, denominator: number, fallback = 0): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
    return fallback;
  }
  const result = numerator / denominator;
  return Number.isFinite(result) ? result : fallback;
}

export function resolveLabelKey(val: unknown): FindingLabel | null {
  if (typeof val !== "string") return null;
  const norm = val.trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (norm === "STATED" || norm === "ASSUMED" || norm === "SUGGESTED_CONFIRM" || norm === "UNKNOWN") {
    return norm;
  }
  return null;
}

export function resolveImpactKey(val: unknown): ImpactLevel | null {
  if (typeof val !== "string") return null;
  const norm = val.trim().toLowerCase();
  if (norm === "low" || norm === "medium" || norm === "high") {
    return norm;
  }
  return null;
}

export function resolveBandKey(val: unknown): ReadinessBand | null {
  if (typeof val !== "string") return null;
  const norm = val.trim().toLowerCase();
  if (norm === "not ready") return "Not ready";
  if (norm === "needs decisions") return "Needs decisions";
  if (norm === "almost ready") return "Almost ready";
  if (norm === "ready") return "Ready";
  return null;
}

export function normalizeStatus(val: unknown): string {
  if (typeof val !== "string" || !val.trim()) return "pending";
  return val.trim().toLowerCase();
}

export function normalizeQuoteForSearch(quote: string | null | undefined): string {
  if (typeof quote !== "string") return "";
  return quote
    .trim()
    .replace(/^["'“”‘’`]+|["'“”‘’`]+$/g, "")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

/**
 * Case-insensitive, whitespace-normalized search mapping matched quote
 * back to exact [start, end) character offsets in the unaltered originalText.
 */
export function findQuoteRange(
  originalText: string | null | undefined,
  quote: string | null | undefined
): TextRange | null {
  if (typeof originalText !== "string" || !originalText || typeof quote !== "string" || !quote) {
    return null;
  }
  const clean = normalizeQuoteForSearch(quote);
  if (clean.length < 2) return null;

  const normChars: string[] = [];
  const origIndices: number[] = [];

  for (let i = 0; i < originalText.length; i++) {
    const ch = originalText[i];
    if (/\s/.test(ch)) {
      if (normChars.length > 0 && normChars[normChars.length - 1] !== " ") {
        normChars.push(" ");
        origIndices.push(i);
      }
    } else {
      const lowered = ch.toLowerCase();
      // Keep normChars and origIndices 1:1 even for multi-unit lowercasing (e.g. "İ" -> "i\u0307")
      for (let k = 0; k < lowered.length; k++) {
        normChars.push(lowered[k]);
        origIndices.push(i);
      }
    }
  }

  const normText = normChars.join("");
  const matchIdx = normText.indexOf(clean);
  if (matchIdx === -1) return null;

  const start = origIndices[matchIdx];
  const endPos = origIndices[matchIdx + clean.length - 1];
  if (start === undefined || endPos === undefined) return null;

  const end = endPos + 1;
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  return { start, end };
}

export const LABEL_COLOR_MAP: Record<FindingLabel, string> = {
  STATED: "#3ddc84",
  ASSUMED: "#5aa9ff",
  SUGGESTED_CONFIRM: "#ffb454",
  UNKNOWN: "#ff5c5c",
};

export function getLabelColor(val: unknown): string {
  const key = resolveLabelKey(val);
  return key ? LABEL_COLOR_MAP[key] : "#83958b";
}

export function buildEvidenceSpans(
  originalText: string | null | undefined,
  analysis: Partial<AnalysisResult> | null | undefined
): EvidenceSpan[] {
  const safeText = safeStr(originalText);
  if (!safeText || !analysis) return [];

  const spans: EvidenceSpan[] = [];

  for (const [idx, f] of safeArray(analysis.findings).entries()) {
    const quote = safeStr(f?.source_quote);
    if (!quote) continue;
    const range = findQuoteRange(safeText, quote);
    if (!range) continue;
    const keyLabel = resolveLabelKey(f?.label);
    const id = safeStr(f?.id, `f_${idx + 1}`);
    spans.push({
      key: `finding:${id}`,
      quote,
      start: range.start,
      end: range.end,
      color: getLabelColor(f?.label),
      tag: keyLabel ?? (safeStr(f?.label).toUpperCase() || "UNKNOWN"),
    });
  }

  for (const [idx, rw] of safeArray(analysis.rewrites).entries()) {
    const quote = safeStr(rw?.original_phrase);
    if (!quote) continue;
    const range = findQuoteRange(safeText, quote);
    if (!range) continue;
    const id = safeStr(rw?.id, `rw_${idx + 1}`);
    spans.push({
      key: `rewrite:${id}`,
      quote,
      start: range.start,
      end: range.end,
      color: "#ffb454",
      tag: "REWRITE",
    });
  }

  for (const [idx, c] of safeArray(analysis.contradictions).entries()) {
    const id = safeStr(c?.id, `c_${idx + 1}`);
    const qaQuote = safeStr(c?.statement_a?.quote);
    const ra = findQuoteRange(safeText, qaQuote);
    if (ra && qaQuote) {
      spans.push({
        key: `conflict:${id}:a`,
        quote: qaQuote,
        start: ra.start,
        end: ra.end,
        color: "#ff5c5c",
        tag: "CONFLICT",
      });
    }
    const qbQuote = safeStr(c?.statement_b?.quote);
    const rb = findQuoteRange(safeText, qbQuote);
    if (rb && qbQuote) {
      spans.push({
        key: `conflict:${id}:b`,
        quote: qbQuote,
        start: rb.start,
        end: rb.end,
        color: "#ffb454",
        tag: "CONFLICT",
      });
    }
  }

  return spans;
}

export function computeQuoteCoverage(
  originalText: string | null | undefined,
  spans: TextRange[] | null | undefined
): { coveredChars: number; totalChars: number; pct: number } {
  const safeText = safeStr(originalText);
  const totalChars = safeText.length;
  const safeSpans = safeArray(spans);
  if (totalChars === 0 || safeSpans.length === 0) {
    return { coveredChars: 0, totalChars, pct: 0 };
  }

  const sorted = safeSpans
    .map((s) => {
      const startVal = safeNum(s?.start, 0);
      const endVal = safeNum(s?.end, 0);
      return {
        start: Math.max(0, Math.min(totalChars, startVal)),
        end: Math.max(0, Math.min(totalChars, endVal)),
      };
    })
    .filter((s) => s.end > s.start)
    .sort((a, b) => a.start - b.start);

  if (sorted.length === 0) {
    return { coveredChars: 0, totalChars, pct: 0 };
  }

  let coveredChars = 0;
  let curStart = sorted[0].start;
  let curEnd = sorted[0].end;

  for (let i = 1; i < sorted.length; i++) {
    const next = sorted[i];
    if (next.start <= curEnd) {
      curEnd = Math.max(curEnd, next.end);
    } else {
      coveredChars += curEnd - curStart;
      curStart = next.start;
      curEnd = next.end;
    }
  }
  coveredChars += curEnd - curStart;

  const pct = Math.min(100, Math.max(0, Math.round(safeDiv(coveredChars, totalChars) * 100)));
  return { coveredChars, totalChars, pct };
}
