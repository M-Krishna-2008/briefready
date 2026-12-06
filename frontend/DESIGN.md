# BriefReady — Forensic Evidence Console Design Specification

## 1. Art Direction & Core Concept
BriefReady is a dark forensic-terminal **evidence console** (`briefready://`). Its core domain concept is **provenance**: every extracted claim, rewrite, assumption, or conflict traces back to raw client text (evidence) or is explicitly quarantined with a confidence grade (`STATED`, `ASSUMED`, `SUGGESTED_CONFIRM`, `UNKNOWN`).

Visual grammar draws from incident-response consoles (`tmux`, `btop`, hex/text evidence viewers):
- Flat dark surfaces divided by `1px` hairline structural rules (`--rule`), zero elevation shadows, zero blur/glassmorphism, radius strictly `0px–2px`.
- Monospace-first typography (`JetBrains Mono`) with tabular figures (`tabular-nums`) for all headings, metrics, tags, buttons, tables, and evidence lines. `IBM Plex Sans` is used **only** for multi-line prose paragraphs (> 2 lines).
- Color communicates **meaning only** (provenance grade, severity level, readiness band, or active primary command) — never decoration.

### Anti-Slop Ban List
Strictly prohibited across the entire frontend:
- Glassmorphism, `backdrop-blur`, soft or colored glows, drop-shadow cards
- Gradient text, gradient buttons, purple/indigo/violet/cyan neon palettes
- Aurora/blur blobs, SVG noise grain, 3D WebGL objects, hover scale/lift, tilt/glare
- `rounded-xl` / `rounded-2xl` / `rounded-full` pills (except true geometric circles in SVG gauges/rings)
- Identical icon-in-circle grids, centered SaaS marketing heroes, fake metrics, emoji
- Decorative icons (Lucide `14px` / `strokeWidth={1.5}` used strictly where icons carry functional meaning)

---

## 2. Color Tokens & Contrast Compliance

Defined on `:root` in `src/index.css` and mirrored in `tailwind.config.js` so CSS utilities and SVG charts reference identical variables:

| Token | Value | Role | WCAG Contrast on `--surface` (`#0c1110`) |
|---|---|---|---|
| `--bg` | `#07090a` | Root canvas | — |
| `--surface` | `#0c1110` | Primary panel surface | — |
| `--surface-2` | `#111a17` | Nested cells, table headers, hover fill | — |
| `--rule` | `#1c2824` | `1px` structural grid dividers & borders | — |
| `--text` | `#c8d3cc` | Primary copy & data values | `12.37:1` |
| `--muted` | `#66766d` | Low-severity border / divider ticks / subtle rules | `3.97:1` |
| `--muted-text` | `#83958b` | Readable secondary labels, timestamps, captions (`>= 4.5:1`) | `6.08:1` |
| `--accent` | `#3ddc84` | Primary command action & phosphor brand mark | `10.67:1` |
| `--label-stated` | `#3ddc84` | `STATED` — verbatim quote verified | `10.67:1` |
| `--label-assumed` | `#5aa9ff` | `ASSUMED` — safe low-impact baseline | `7.75:1` |
| `--label-suggested` | `#ffb454` | `SUGGESTED_CONFIRM` — requires human decision | `10.79:1` |
| `--label-unknown` | `#ff5c5c` | `UNKNOWN` — missing critical information | `6.29:1` |
| `--sev-low` | `#66766d` | Low impact/severity border | — |
| `--sev-medium` | `#ffb454` | Medium impact/severity | `10.79:1` |
| `--sev-high` | `#ff5c5c` | High impact/severity | `6.29:1` |

Readiness band mapping (matching `backend/app/services/scoring.py`):
- `0–39` (`Not ready`): `#ff5c5c`
- `40–64` (`Needs decisions`): `#ffb454`
- `65–84` (`Almost ready`): `#5aa9ff`
- `85–100` (`Ready`): `#3ddc84`

Dark mode is permanent (`<html lang="en" class="dark">`, `<meta name="color-scheme" content="dark" />`); the UI exposes no light-mode toggle.

---

## 3. Typography & Spacing Grid

### Fonts
- **Primary / UI / Code**: `"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace`
  - Used for: all `h1`–`h4`, nav items, buttons, badges, numbers (`font-variant-numeric: tabular-nums`), panel headers, line numbers, raw client request text, short descriptions (<= 2 lines), and table rows.
- **Long-form Prose Only**: `"IBM Plex Sans", ui-sans-serif, system-ui, sans-serif` (`.font-prose`)
  - Applied selectively to paragraphs exceeding 2 lines (e.g., lengthy rationales, explanations, project summaries when multi-line).
- `Inter` and `Space Grotesk` are removed completely.

### Type Scale
- Page title (`h1`): `18px–22px`, weight `700`, tight tracking (`-0.02em`), mono.
- Panel header (`.panel-header`): `11px`, weight `600`, uppercase, `letter-spacing: 0.08em`, `--muted-text`, bottom `1px solid var(--rule)`, prefixed `01 // SECTION`.
- Body / evidence line: `12px–13px`, line-height `1.55`.
- Micro tags / status cells: `10px–11px`, uppercase, `tabular-nums`.

### Grid & Spacing
- Root container: `max-w-[1440px] mx-auto` with `1px` outer border framing on large screens and `px-3 sm:px-4` gutters.
- 12-column CSS grid (`grid-cols-1 lg:grid-cols-12`) with `gap-px bg-[var(--rule)]` hairline grid seams or `1px` bordered `.panel` blocks (`rounded-[2px]`).
- Minimum touch target size: `min-h-[40px]` on interactive buttons, tabs, and filter pills (exceeding `40px` requirement on mobile/touch viewports).
- Responsive breakpoints: `1440px` (full multi-column desktop console), `1024px` (compact 12-col desktop), `768px` (tablet stacked split), `390px` (single-column mobile with sticky bottom/collapsed nav, internal horizontal scroll for wide tables/charts only — zero horizontal page scroll).

---

## 4. Motion & Accessibility Rules
- **Motion**:
  - Tab/page transitions: `120–150ms` opacity-only fade (`motion.div`).
  - Score count-up: `requestAnimationFrame` eased interpolation over `450ms` (instant jump when `prefers-reduced-motion: reduce`).
  - Chart bar entry: `transform` / `clip-path` single `300ms` reveal on mount.
  - Evidence-link SVG line: `160ms` `stroke-dashoffset` draw when selecting an item.
  - `@media (prefers-reduced-motion: reduce)` disables transforms/draws and renders final states immediately.
- **Focus & Touch**:
  - `:focus-visible` renders a crisp `1px solid var(--accent)` outline with `2px` offset.
  - Hover states change border or background fill color only — zero `scale`, `translateY`, or spring bounce.

---

## 5. Signature Feature: Evidence Link (`OriginalRequestCard` + `EvidenceLinkOverlay`)
1. **Numbered Line Evidence Panel** (left sticky column in Analysis Workspace):
   - Displays `original_text` **verbatim** without altering characters or whitespace, split into visual lines prefixed by a `2`-digit `01`, `02`, ... line-number gutter (`select-none text-[var(--muted-text)] border-r border-[var(--rule)]`).
   - All verified quotes across `findings`, `rewrites`, and `contradictions` are matched back to exact `[start, end)` character offsets in `original_text` via case-insensitive, whitespace-normalized index mapping (`src/utils/evidenceMap.ts`).
   - Matched spans render inline with a `2px` bottom underline in their grade color (`STATED` `#3ddc84`, `ASSUMED` `#5aa9ff`, `SUGGESTED_CONFIRM` `#ffb454`, `UNKNOWN`/conflict `#ff5c5c`).
   - When an item is selected (`selectedQuote` / `selectedSourceKey`), its span receives a tinted highlight fill + crisp border, and scrolls smoothly into view (`scrollIntoView({ block: "nearest" })`).
2. **SVG 1px Connector Line** (desktop split view):
   - An `aria-hidden` SVG overlay spanning the Row 4 two-column workspace computes live bounding rects (`getBoundingClientRect()`) of the active source item in the right column and the active `<mark>` span in the left column (recomputed on `resize`, `scroll`, and `ResizeObserver`).
   - Draws an orthogonal `1px` polyline (`M sx sy H midX V ty H tx`) in the active label's semantic color with `3px` square terminal anchors at both ends, animating in over `160ms`. Gracefully hides when columns stack (`< lg`) or when either anchor scrolls out of view.

---

## 6. Component Inventory

### Shell & UI Primitives (`src/components/` & `src/components/ui/`)
- `Navbar.tsx`: Flat sticky top console bar (`min-h-[40px]` interactive height; `briefready://`, nav links `INPUT` / `ANALYSIS` / `BRIEF` / `HISTORY` with active `--accent` underline, `MODEL: <name>` or `MODEL: MOCK` status cell, compact mobile nav including `Brief`). Dark-mode toggle removed.
- `StatusBar.tsx`: Persistent bottom `26px` tmux/vim status bar showing: `VIEW:<PAGE>`, `MODEL: ...`, `SCORE: XX/100 (BAND)` (when analysis loaded), `PENDING: N` (when analysis loaded), `CHARS: N/8000` (on `input`), `ID: <brief_id> [UNSAVED]`/`[SAVED]` (on `brief`).
- `ui/LabelBadge.tsx`: Square bracketed `[STATED]`, `[ASSUMED]`, `[SUGGESTED_CONFIRM]`, `[UNKNOWN]` tags (`2px` radius, `1px` border, `6px` square dot), plus `SeverityChip` and `CategoryChip`.
- `ui/MagneticButton.tsx` (kept export name for prop compatibility): Flat `2px`-radius console button (`primary`: `--accent` border/text filling `--accent` with `--bg` text on hover; `secondary`: `--rule` border; `ghost`).
- `ui/Toast.tsx`: Flat bottom-right notification stack with `3px` left semantic bar, `14px` icon, dismiss button.
- `ui/AmbientBackdrop.tsx`: Faint `48px` architectural grid on `--bg` (no blobs/noise).
- `ui/CursorGlow.tsx`: Returns `null`.
- `ui/ScrollProgressBar.tsx`: `2px` flat `--accent` top scroll line.

### Pure SVG Chart Library (`src/components/charts/`)
Every chart uses inline `<svg>` with `aria-label`, explicit numeric readouts, and zero-safe calculations:
1. `ReadinessGauge.tsx` — Segmented arc (`0–40` `#ff5c5c`, `40–65` `#ffb454`, `65–85` `#5aa9ff`, `85–100` `#3ddc84`), threshold ticks, needle, large tabular score.
2. `ScoreTrail.tsx` — Session readiness sparkline tracking score changes via `useEffect` (resets per `analysisId`), showing delta from initial score.
3. `StackedBar.tsx` — Horizontal proportional bar by label/band with counts & percentages.
4. `CategoryTreemap.tsx` — Category-grouped rectangular SVG treemap, tile area = finding count, color = dominant label.
5. `LabelCategoryHeatmap.tsx` — Category × 4-label count matrix with alpha-scaled cell fill and numeric counts.
6. `ImpactMatrix.tsx` — Label × impact (`low` / `medium` / `high`) grouped bar chart with numeric count labels.
7. `ApprovalProgress.tsx` — Segmented bar (`pending` / `accepted` / `edited` / `rejected`) for `ASSUMED` + `SUGGESTED_CONFIRM`.
8. `QuoteMinimap.tsx` — Vertical text strip (`0..len`) with clickable label-colored ticks at every matched quote position.
9. `CoverageRing.tsx` — Donut ring showing `%` of `original_text` characters covered by merged quote intervals.
10. `SectionCompleteness.tsx` — 13-bar stacked chart for Brief sections (`01..13`) showing item counts per label and flagging empty sections.
11. `ScoreHistoryBars.tsx` — Oldest-to-newest score bars per history item colored by band, clickable to open analysis.

---

## 7. Page-by-Page Blueprints

### A) Landing / Input (`page === "input"`, `LandingPage.tsx` + `AnalysisProgress.tsx`)
- **Top 2-column Grid (`lg:grid-cols-12`)**:
  - Left (`lg:col-span-7`, `#live-demo`): Console header (`01 // INGEST CLIENT REQUEST`), headline & 1-line subcopy, preset selector chips (`EXAMPLE_PRESETS`), numbered-gutter `<textarea id="client-request-input">` (`MAX_CHARS = 8000`), char meter bar + counter, `role="alert"` inline error row, and `ANALYZE` button. When `loading === true`, replaces form with `AnalysisProgress` terminal run log showing the 5 steps (`Reading`, `Checking rules`, `Analysing`, `Verifying`, `Done`), flat progress bar, and block cursor (`isFinishing` supported).
  - Right (`lg:col-span-5`, `#chaos-clarity`): Annotated `"Raw Client Chaos"` -> `"BriefReady Clarity"` comparison panel plus interactive 4-grade Provenance Legend (`STATED`, `ASSUMED`, `SUGGESTED_CONFIRM`, `UNKNOWN`).
- **Pipeline (`#how-it-works`)**: 4-step horizontal SVG node-and-connector pipeline diagram (stacks vertically on mobile), preserving `.how-step-card` selector.
- **Capabilities (`#features`)**: Dense 2-column spec table (neutral deployment wording — no "computed in Python" / "ReportLab" claims).

### B) Analysis Workspace (`page === "analysis"`, `AnalysisWorkspace.tsx`)
- **Header**: `00 // ANALYSIS WORKSPACE`, `project_summary`, model/mock tag, and primary `BUILD 13-SECTION BRIEF` button.
- **Row 1 — Stats Strip**: 6 equal hairline cells: `TOTAL FINDINGS`, `QUOTE VERIFIED %`, `PENDING APPROVALS`, `ACTIVE CONFLICTS`, `HIGH IMPACT`, `VERIFIER DOWNGRADES` (`verification_note !== null`).
- **Row 2 — Readiness & Triage**: `ReadinessGauge` + `ScoreTrail` + `CoverageRing` + 3 expandable lists (`MISSING`, `NEEDS APPROVAL`, `RISKS` showing all items via `+N more` toggle).
- **Row 3 — Distribution**: 4-panel grid (`StackedBar`, `CategoryTreemap`, `LabelCategoryHeatmap`, `ImpactMatrix`).
- **Row 4 — Evidence Split (`lg:grid-cols-12`, overlaid by `EvidenceLinkOverlay`)**:
  - Left sticky (`lg:col-span-5`): `OriginalRequestCard` (numbered lines + colored quote underlines + `QuoteMinimap` + `! RULE` hints).
  - Right (`lg:col-span-7`): Tabs `FINDINGS`, `REWRITES`, `CONFLICTS`, `LEDGER`, `GAPS`:
    - `FINDINGS`: Filter toggles with counts; rows with `3px` left border by grade, quote preview, verification note, and `DECIDE` jump button on pending `SUGGESTED_CONFIRM` rows (`onGoToLedger`).
    - `REWRITES`: Red strikethrough `original_phrase` vs green `clear_text` with `N chars -> M chars` delta.
    - `CONFLICTS`: Severity header, side-by-side `A` vs `B` quote panels split by `CONFLICT` seam, explanation, suggested action, `DISMISS`/`RESTORE`.
    - `LEDGER`: `ApprovalProgress` (`X of Y decided`), flat `ACCEPT` / `EDIT` / `REJECT` buttons.
    - `GAPS`: Read-only lists of `analysis.gaps` and `analysis.clarification_points`.

### C) Brief Editor (`page === "brief"`, `BriefEditorPage.tsx`)
- **Toolbar**: `< BACK`, `SAVE` (with `UNSAVED (DIRTY)` / `SYNCED` status indicator), `COPY MD`, `EXPORT PDF`. Triggers `beforeunload` warning when `dirty === true`.
- **Top Metrics**: `SectionCompleteness` (13 sections) + label distribution `StackedBar`.
- **2-Column Body**:
  - Left sticky (`lg:col-span-4`): `OUTLINE` of all 13 sections (number, title, count, mini stacked bar, click-to-scroll).
  - Right (`lg:col-span-8`): Editable `<textarea id="brief-title-input">` + 13 sections (`01 // PROJECT OVERVIEW` ... `13 // ACCEPTANCE CRITERIA`), items with `3px` left border + `[LABEL]` margin tag, click-to-edit inline textarea, always-visible delete button on `@media (hover: none)` (and row hover / focus-within on desktop), and per-section add-item bar.

### D) History (`page === "history"`, `HistoryPage.tsx`)
- **Summary Strip**: Total analyses, average score, band `StackedBar`, and `ScoreHistoryBars` (oldest -> newest).
- **Dense Table Rows**: Score bar, score/band tag, timestamp, summary, input preview, `OPEN BRIEF` (when `brief_id` exists) / `OPEN ANALYSIS`. Neutral subtitle: `"Persisted across sessions."` Flat placeholder skeleton and flat empty state.
