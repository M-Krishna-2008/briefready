import React, { useState } from "react";
import { AlertCircle, Terminal } from "lucide-react";
import { clsx } from "clsx";
import { EXAMPLE_PRESETS } from "../data/presets";
import type { FindingLabel } from "../types";
import { AnalysisProgress } from "./AnalysisProgress";
import { LabelBadge } from "./ui/LabelBadge";
import { MagneticButton } from "./ui/MagneticButton";

const MAX_CHARS = 8000;

interface LandingPageProps {
  inputText: string;
  loading: boolean;
  error: string | null;
  onChangeInput: (val: string) => void;
  onClearError: () => void;
  onSubmitAnalyze: (e?: React.FormEvent) => void;
}

const FEATURES = [
  {
    id: "CAP-01",
    title: "Evidence-Pinned Extraction",
    desc: "Every client-stated fact is backed by a verbatim source quote verified server-side. Hallucinated quotes are automatically downgraded.",
  },
  {
    id: "CAP-02",
    title: "Safe Gap Filling",
    desc: "Low-impact technical baselines (responsive layout, HTTPS, clean handoff) are filled in as editable ASSUMED items—no tedious questions.",
  },
  {
    id: "CAP-03",
    title: "Vague-to-Clear Rewriting",
    desc: "Translates subjective wishes like 'like Apple but fun' into concrete, testable design criteria without inflating deliverables.",
  },
  {
    id: "CAP-04",
    title: "Contradiction Detection",
    desc: "Surfaces conflicting requirements—like requesting a 'simple one page' site alongside a full 'blog and shop'—before kickoff.",
  },
  {
    id: "CAP-05",
    title: "Four Trust Labels",
    desc: "Strictly separates facts, safe assumptions, high-impact suggestions needing your approval, and genuine unknowns across every view.",
  },
  {
    id: "CAP-06",
    title: "Honest Readiness Score",
    desc: "Deterministic 0–100 scoring computed server-side. Automatically caps at 70 whenever critical categories remain unknown.",
  },
];

const HOW_STEPS = [
  {
    step: "01",
    title: "Paste raw client chaos",
    desc: "Drop in an unstructured email, WhatsApp voice transcript, or hasty Slack message up to 8,000 chars.",
  },
  {
    step: "02",
    title: "Deterministic + AI analysis",
    desc: "Rule pre-checks and structured model outputs isolate stated facts, conflicts, and missing essentials.",
  },
  {
    step: "03",
    title: "Fill & flag in the Ledger",
    desc: "Safe assumptions come pre-filled; scope, budget, and timeline decisions stay pending for your sign-off.",
  },
  {
    step: "04",
    title: "Export 13-section brief",
    desc: "Edit any line inline, copy clean Markdown, or download a formatted PDF in one click.",
  },
];

const TRUST_LABEL_EXAMPLES: Record<
  FindingLabel,
  {
    headline: string;
    rule: string;
    exampleQuote: string | null;
    exampleFinding: string;
    defaultState: string;
  }
> = {
  STATED: {
    headline: "Verified directly from client words",
    rule: "Must contain an exact verbatim substring from the original request, verified server-side before rendering.",
    exampleQuote: '"Simple one page, with a blog and shop."',
    exampleFinding:
      "Client explicitly requested both a single-page layout and blog + e-commerce capabilities.",
    defaultState: "Accepted with verbatim quote highlight",
  },
  ASSUMED: {
    headline: "Safe low-impact gap filled automatically",
    rule: "Covers standard baselines (responsiveness, HTTPS, standard handoff). Never allowed on budget, deadline, or approvals.",
    exampleQuote: null,
    exampleFinding:
      "Responsive layout across desktop, tablet, and mobile viewports with baseline SEO metadata.",
    defaultState: "Pre-filled & editable in the Ledger",
  },
  SUGGESTED_CONFIRM: {
    headline: "High-impact decision awaiting your approval",
    rule: "Applied whenever a recommendation touches cost, scope, architecture, or responsibility.",
    exampleQuote: null,
    exampleFinding:
      "Use a compact multi-page architecture (Home, Shop, Blog) instead of a literal one-page site.",
    defaultState: "Unaccepted (Pending) by default",
  },
  UNKNOWN: {
    headline: "Genuinely unresolvable without a human",
    rule: "Never guessed or fabricated. Caps the Readiness Score at 70 when critical categories are missing.",
    exampleQuote: null,
    exampleFinding:
      "Project budget, payment milestones, and final approver are missing from the message.",
    defaultState: "Flagged in Missing Information",
  },
};

export const LandingPage: React.FC<LandingPageProps> = ({
  inputText,
  loading,
  error,
  onChangeInput,
  onClearError,
  onSubmitAnalyze,
}) => {
  const [activeLabel, setActiveLabel] = useState<FindingLabel>("STATED");
  const selectedLabelInfo = TRUST_LABEL_EXAMPLES[activeLabel];

  const lineCount = Math.max(7, inputText.split("\n").length);
  const charPct = Math.min(100, Math.round((inputText.length / MAX_CHARS) * 100));

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 px-3 py-5 sm:px-4">
      {/* TOP WORKBENCH: Left Live Input Console + Right Annotated Example & Provenance Legend */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* LEFT: LIVE INPUT CONSOLE (#live-demo) */}
        <section id="live-demo" className="min-w-0 space-y-3 lg:col-span-7">
          <div className="border-b border-[var(--rule)] pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-mono text-2xl font-bold tracking-tight text-[var(--text)] sm:text-3xl">
                Fill, Don&apos;t Ask.
              </h1>
              <span className="rounded-[2px] border border-[#3ddc84]/50 bg-[#3ddc84]/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#3ddc84]">
                PROVENANCE ENGINE
              </span>
            </div>
            <p className="mt-1.5 font-mono text-xs leading-relaxed text-[var(--muted-text)]">
              Turn vague client texts into an evidence-verified, 13-section brief without sending another client questionnaire.
            </p>
          </div>

          {loading ? (
            <AnalysisProgress previewText={inputText} />
          ) : (
            <form onSubmit={onSubmitAnalyze} className="panel">
              <div className="panel-header">
                <span className="inline-flex items-center gap-1.5">
                  <Terminal className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={1.5} aria-hidden="true" />
                  01 // INGEST CLIENT REQUEST
                </span>
                <span className="tabular-nums text-[var(--muted-text)]">
                  MAX {MAX_CHARS.toLocaleString()} CHARS
                </span>
              </div>

              <div className="space-y-3 p-3.5">
                {/* Preset chips */}
                <div className="space-y-1.5">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--muted-text)]">
                    LOAD FIXTURE PRESET:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {EXAMPLE_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          onChangeInput(preset.text);
                          onClearError();
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[2px] border border-[var(--rule)] bg-[var(--bg)] px-2.5 font-mono text-[11px] text-[var(--text)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
                      >
                        <span className="font-semibold uppercase text-[var(--accent)]">
                          [{preset.tag}]
                        </span>
                        <span>{preset.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Line-numbered textarea console */}
                <label htmlFor="client-request-input" className="sr-only">
                  Client request text
                </label>
                <div className="flex overflow-hidden border border-[var(--rule)] bg-[var(--bg)] focus-within:border-[var(--accent)]">
                  <div
                    aria-hidden="true"
                    className="w-9 shrink-0 select-none border-r border-[var(--rule)] bg-[var(--surface-2)] py-2.5 text-right font-mono text-[11px] leading-[1.6] text-[var(--muted-text)]"
                  >
                    {Array.from({ length: lineCount }, (_, idx) => (
                      <div key={idx} className="px-1.5">
                        {String(idx + 1).padStart(2, "0")}
                      </div>
                    ))}
                  </div>
                  <textarea
                    id="client-request-input"
                    rows={8}
                    value={inputText}
                    onChange={(e) => onChangeInput(e.target.value)}
                    placeholder="Paste an email, Slack message, WhatsApp note, or rough call summary from your client..."
                    className="min-h-[208px] w-full resize-y bg-transparent p-2.5 font-mono text-[13px] leading-[1.6] text-[var(--text)] placeholder:text-[var(--muted-text)] focus:outline-none"
                  />
                </div>

                {/* Character counter bar */}
                <div className="space-y-1">
                  <div className="h-1 w-full bg-[var(--surface-2)]">
                    <div
                      className={clsx(
                        "h-full transition-[width] duration-150",
                        inputText.length > MAX_CHARS
                          ? "bg-[#ff5c5c]"
                          : inputText.length > MAX_CHARS * 0.85
                            ? "bg-[#ffb454]"
                            : "bg-[var(--accent)]"
                      )}
                      style={{ width: `${charPct}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
                    <span
                      className={
                        inputText.length > MAX_CHARS
                          ? "font-semibold text-[#ff5c5c]"
                          : "text-[var(--muted-text)]"
                      }
                    >
                      {inputText.length.toLocaleString()} / {MAX_CHARS.toLocaleString()} characters
                    </span>
                    <span className="text-[var(--muted-text)]">
                      UTF-8 RAW TEXT
                    </span>
                  </div>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 border border-[#ff5c5c]/60 bg-[#ff5c5c]/10 px-3 py-2 font-mono text-xs text-[#ff5c5c]"
                  >
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--rule)] pt-3">
                  <span className="font-mono text-[11px] text-[var(--muted-text)]">
                    Untrusted input is sanitized &amp; quote-verified before scoring.
                  </span>

                  <MagneticButton
                    type="submit"
                    disabled={loading || inputText.length > MAX_CHARS}
                    className="w-full px-5 py-2 text-xs sm:w-auto"
                  >
                    ANALYZE BRIEF
                  </MagneticButton>
                </div>
              </div>
            </form>
          )}
        </section>

        {/* RIGHT: STATIC ANNOTATED EXAMPLE + PROVENANCE GRADES (#chaos-clarity) */}
        <aside id="chaos-clarity" className="min-w-0 space-y-4 lg:col-span-5">
          <div className="panel">
            <div className="panel-header">
              <span>02 // RAW CLIENT CHAOS -&gt; BRIEFREADY CLARITY</span>
              <span className="text-[#ff5c5c]">6 TRAPS</span>
            </div>

            <div className="space-y-3 p-3.5">
              <div className="border border-[var(--rule)] bg-[var(--bg)] p-3 font-mono text-xs leading-relaxed text-[var(--text)]">
                <p className="chaos-phrase">
                  &ldquo;Need a{" "}
                  <span className="border-b-2 border-[#ffb454] text-[#ffb454]">
                    modern website, like Apple but fun
                  </span>
                  .
                </p>
                <p className="chaos-phrase">
                  <span className="border-b-2 border-[#ff5c5c] text-[#ff5c5c]">
                    Simple one page, with a blog and shop.
                  </span>
                </p>
                <p className="chaos-phrase">
                  Need it{" "}
                  <span className="border-b-2 border-[#ffb454] text-[#ffb454]">
                    ASAP
                  </span>
                  .{" "}
                  <span className="border-b-2 border-[#ff5c5c] text-[var(--muted-text)]">
                    As discussed on call.
                  </span>
                  &rdquo;
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5 font-mono text-[10px] uppercase">
                <span className="border border-[var(--rule)] bg-[var(--surface-2)] px-1.5 py-0.5 text-[var(--muted-text)]">
                  NO BUDGET
                </span>
                <span className="border border-[var(--rule)] bg-[var(--surface-2)] px-1.5 py-0.5 text-[var(--muted-text)]">
                  NO DEADLINE
                </span>
                <span className="border border-[var(--rule)] bg-[var(--surface-2)] px-1.5 py-0.5 text-[var(--muted-text)]">
                  NO APPROVER
                </span>
                <span className="border border-[#ff5c5c]/50 bg-[#ff5c5c]/10 px-1.5 py-0.5 text-[#ff5c5c]">
                  ONE-PAGE VS SHOP CONFLICT
                </span>
              </div>

              <div className="space-y-1.5 border-t border-[var(--rule)] pt-3">
                <div className="clarity-row flex items-start gap-2 border border-[var(--rule)] bg-[var(--bg)] p-2">
                  <LabelBadge label="STATED" className="shrink-0" />
                  <p className="font-mono text-[11px] leading-snug text-[var(--text)]">
                    Deliver minimalist editorial layout + blog + e-commerce checkout.
                  </p>
                </div>
                <div className="clarity-row flex items-start gap-2 border border-[var(--rule)] bg-[var(--bg)] p-2">
                  <LabelBadge label="ASSUMED" className="shrink-0" />
                  <p className="font-mono text-[11px] leading-snug text-[var(--text)]">
                    Mobile-responsive viewports, HTTPS, and baseline SEO metadata.
                  </p>
                </div>
                <div className="clarity-row flex items-start gap-2 border border-[var(--rule)] bg-[var(--bg)] p-2">
                  <LabelBadge label="SUGGESTED_CONFIRM" className="shrink-0" />
                  <p className="font-mono text-[11px] leading-snug text-[var(--text)]">
                    Recommend compact multi-page routes (Home / Blog / Shop) + 4-week milestone schedule.
                  </p>
                </div>
                <div className="clarity-row flex items-start gap-2 border border-[var(--rule)] bg-[var(--bg)] p-2">
                  <LabelBadge label="UNKNOWN" blocking className="shrink-0" />
                  <p className="font-mono text-[11px] leading-snug text-[var(--text)]">
                    Budget range, off-call notes, and final decision-maker missing.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 4-GRADE PROVENANCE LEGEND */}
          <div className="panel">
            <div className="panel-header">
              <span>03 // CONFIDENCE GRADES LEGEND</span>
              <span>AUDIT RULES</span>
            </div>

            <div className="space-y-3 p-3.5">
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  ["STATED", "ASSUMED", "SUGGESTED_CONFIRM", "UNKNOWN"] as const
                ).map((lbl) => (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => setActiveLabel(lbl)}
                    className={clsx(
                      "flex min-h-[40px] items-center justify-start rounded-[2px] border px-2.5 text-left transition-colors",
                      activeLabel === lbl
                        ? "border-[var(--accent)] bg-[var(--surface-2)]"
                        : "border-[var(--rule)] bg-[var(--bg)] hover:border-[var(--muted)]"
                    )}
                  >
                    <LabelBadge label={lbl} blocking={lbl === "UNKNOWN"} />
                  </button>
                ))}
              </div>

              <div className="border border-[var(--rule)] bg-[var(--bg)] p-3">
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <LabelBadge
                    label={activeLabel}
                    blocking={activeLabel === "UNKNOWN"}
                  />
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--muted-text)]">
                    {selectedLabelInfo.defaultState}
                  </span>
                </div>
                <div className="font-mono text-xs font-semibold text-[var(--text)]">
                  {selectedLabelInfo.headline}
                </div>
                <p className="mt-1 font-mono text-[11px] leading-relaxed text-[var(--muted-text)]">
                  {selectedLabelInfo.rule}
                </p>
                <div className="mt-2 border-t border-[var(--rule)] pt-2 font-mono text-[11px]">
                  <span className="text-[var(--muted-text)]">EXAMPLE: </span>
                  <span className="text-[var(--text)]">
                    {selectedLabelInfo.exampleFinding}
                  </span>
                  {selectedLabelInfo.exampleQuote && (
                    <div className="mt-1 text-[#3ddc84]">
                      QUOTE: {selectedLabelInfo.exampleQuote}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* PIPELINE (#how-it-works): Horizontal SVG node-and-connector diagram + step details */}
      <section id="how-it-works" className="panel">
        <div className="panel-header">
          <span>04 // HOW IT WORKS — VERIFICATION PIPELINE</span>
          <span>4 STAGES</span>
        </div>

        <div className="space-y-3 p-4">
          {/* Desktop horizontal SVG pipeline diagram */}
          <div className="hidden md:block">
            <svg
              viewBox="0 0 880 48"
              className="h-12 w-full"
              role="img"
              aria-label="4-stage pipeline: 01 Paste raw client chaos, 02 Deterministic + AI analysis, 03 Fill and flag in Ledger, 04 Export 13-section brief"
            >
              {[0, 1, 2].map((idx) => {
                const x1 = 110 + idx * 220 + 28;
                const x2 = 110 + (idx + 1) * 220 - 28;
                return (
                  <g key={idx}>
                    <line
                      x1={x1}
                      y1={24}
                      x2={x2}
                      y2={24}
                      stroke="var(--rule)"
                      strokeWidth="1.5"
                    />
                    <polygon
                      points={`${x2},24 ${x2 - 6},20 ${x2 - 6},28`}
                      fill="var(--accent)"
                    />
                  </g>
                );
              })}

              {HOW_STEPS.map((item, idx) => {
                const cx = 110 + idx * 220;
                return (
                  <g key={item.step}>
                    <rect
                      x={cx - 28}
                      y={8}
                      width="56"
                      height="32"
                      fill="var(--bg)"
                      stroke="var(--accent)"
                      strokeWidth="1"
                    />
                    <text
                      x={cx}
                      y={24}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="var(--accent)"
                      fontSize="12"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {item.step}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="grid gap-px border border-[var(--rule)] bg-[var(--rule)] md:grid-cols-4">
            {HOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="how-step-card bg-[var(--bg)] p-3"
              >
                <div className="mb-1 flex items-center justify-between font-mono text-[11px]">
                  <span className="font-bold text-[var(--accent)]">
                    STAGE {item.step}
                  </span>
                </div>
                <h2 className="font-mono text-xs font-semibold text-[var(--text)]">
                  {item.title}
                </h2>
                <p className="mt-1 font-mono text-[11px] leading-relaxed text-[var(--muted-text)]">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CAPABILITIES SPEC TABLE (#features) */}
      <section id="features" className="panel">
        <div className="panel-header">
          <span>05 // SYSTEM CAPABILITIES SPECIFICATION</span>
          <span>6 GUARANTEES</span>
        </div>

        <table className="w-full border-collapse text-left font-mono text-xs">
          <thead className="hidden sm:table-header-group">
            <tr className="border-b border-[var(--rule)] bg-[var(--surface-2)] text-[10px] uppercase tracking-wider text-[var(--muted-text)]">
              <th scope="col" className="w-72 px-3 py-2 font-semibold">
                CAPABILITY
              </th>
              <th scope="col" className="px-3 py-2 font-semibold">
                SPECIFICATION
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--rule)]">
            {FEATURES.map((feat) => (
              <tr key={feat.id} className="block bg-[var(--surface)] sm:table-row">
                <td className="block px-3 pb-1 pt-2.5 align-top sm:table-cell sm:py-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[var(--accent)]">
                      {feat.id}
                    </span>
                    <span className="font-semibold text-[var(--text)]">
                      {feat.title}
                    </span>
                  </div>
                </td>
                <td className="block px-3 pb-2.5 pt-0.5 align-top text-[11px] leading-relaxed text-[var(--muted-text)] sm:table-cell sm:py-2.5">
                  {feat.desc}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* FOOTER */}
      <footer className="flex flex-col items-start justify-between gap-2 border-t border-[var(--rule)] pt-3 font-mono text-[11px] text-[var(--muted-text)] sm:flex-row sm:items-center">
        <div>
          <span className="font-semibold text-[var(--accent)]">briefready://</span>{" "}
          · Fill, Don&apos;t Ask
        </div>
        <div>
          Built by <span className="text-[var(--text)]">Team Kryptonix</span> ·{" "}
          <span className="text-[var(--accent)]">CodeAstra 2026</span> · Chennai Institute of Technology
        </div>
      </footer>
    </div>
  );
};
