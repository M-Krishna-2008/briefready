import type { AnalysisResult, FindingLabel } from "../types";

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
  tag: FindingLabel | "REWRITE" | "CONFLICT";
}

export function normalizeQuoteForSearch(quote: string): string {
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
  originalText: string,
  quote: string | null | undefined
): TextRange | null {
  if (!originalText || !quote) return null;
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
      normChars.push(ch.toLowerCase());
      origIndices.push(i);
    }
  }

  const normText = normChars.join("");
  const matchIdx = normText.indexOf(clean);
  if (matchIdx === -1) return null;

  const start = origIndices[matchIdx];
  const end = origIndices[matchIdx + clean.length - 1] + 1;
  return { start, end };
}

export const LABEL_COLOR_MAP: Record<FindingLabel, string> = {
  STATED: "#3ddc84",
  ASSUMED: "#5aa9ff",
  SUGGESTED_CONFIRM: "#ffb454",
  UNKNOWN: "#ff5c5c",
};

export function buildEvidenceSpans(
  originalText: string,
  analysis: AnalysisResult
): EvidenceSpan[] {
  const spans: EvidenceSpan[] = [];

  for (const f of analysis.findings) {
    if (!f.source_quote) continue;
    const range = findQuoteRange(originalText, f.source_quote);
    if (!range) continue;
    spans.push({
      key: `finding:${f.id}`,
      quote: f.source_quote,
      start: range.start,
      end: range.end,
      color: LABEL_COLOR_MAP[f.label],
      tag: f.label,
    });
  }

  for (const rw of analysis.rewrites) {
    const range = findQuoteRange(originalText, rw.original_phrase);
    if (!range) continue;
    spans.push({
      key: `rewrite:${rw.id}`,
      quote: rw.original_phrase,
      start: range.start,
      end: range.end,
      color: "#ffb454",
      tag: "REWRITE",
    });
  }

  for (const c of analysis.contradictions) {
    const ra = findQuoteRange(originalText, c.statement_a.quote);
    if (ra) {
      spans.push({
        key: `conflict:${c.id}:a`,
        quote: c.statement_a.quote,
        start: ra.start,
        end: ra.end,
        color: "#ff5c5c",
        tag: "CONFLICT",
      });
    }
    const rb = findQuoteRange(originalText, c.statement_b.quote);
    if (rb) {
      spans.push({
        key: `conflict:${c.id}:b`,
        quote: c.statement_b.quote,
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
  originalText: string,
  spans: TextRange[]
): { coveredChars: number; totalChars: number; pct: number } {
  const totalChars = originalText.length;
  if (totalChars === 0 || spans.length === 0) {
    return { coveredChars: 0, totalChars, pct: 0 };
  }

  const sorted = spans
    .map((s) => ({
      start: Math.max(0, Math.min(totalChars, s.start)),
      end: Math.max(0, Math.min(totalChars, s.end)),
    }))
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

  const pct = Math.min(100, Math.round((coveredChars / totalChars) * 100));
  return { coveredChars, totalChars, pct };
}
