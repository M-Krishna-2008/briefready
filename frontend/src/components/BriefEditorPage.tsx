import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { clsx } from "clsx";
import type { Brief, BriefItem, BriefSection, FindingLabel } from "../types";
import {
  getLabelColor,
  resolveLabelKey,
  safeArray,
  safeNum,
  safeStr,
} from "../utils/evidenceMap";
import { getLabelMeta, LABEL_ORDER } from "./charts/chartColors";
import { SectionCompleteness } from "./charts/SectionCompleteness";
import { StackedBar } from "./charts/StackedBar";
import { ErrorBoundary } from "./ui/ErrorBoundary";
import { LabelBadge } from "./ui/LabelBadge";
import { MagneticButton } from "./ui/MagneticButton";

interface BriefEditorPageProps {
  brief: Brief;
  saving: boolean;
  onSave: (sections: BriefSection[], title: string) => Promise<void>;
  onBackToAnalysis: () => void;
  onToast: (text: string, tone?: "success" | "error" | "info") => void;
  pdfUrl: string;
  onDirtyChange?: (dirty: boolean) => void;
}

function briefToMarkdown(title: string, sections: BriefSection[]): string {
  const safeTitle = safeStr(title, "Project Brief");
  const lines: string[] = [`# ${safeTitle}`, ""];
  for (const section of safeArray(sections)) {
    const secItems = safeArray(section?.items);
    lines.push(`## ${safeNum(section?.number, 1)}. ${safeStr(section?.title, "Section")}`);
    if (secItems.length === 0) {
      lines.push(
        section?.key === "budget"
          ? "_Not provided by client._"
          : "_None recorded._"
      );
    } else {
      for (const item of secItems) {
        lines.push(
          `- **[${safeStr(item?.label, "UNKNOWN")}]** ${safeStr(item?.text)}`
        );
      }
    }
    lines.push("");
  }
  return lines.join("\n").trim() + "\n";
}

export const BriefEditorPage: React.FC<BriefEditorPageProps> = ({
  brief,
  saving,
  onSave,
  onBackToAnalysis,
  onToast,
  pdfUrl,
  onDirtyChange,
}) => {
  const [title, setTitle] = useState(safeStr(brief?.title, "Project Brief"));
  const [sections, setSections] = useState<BriefSection[]>(safeArray(brief?.sections));
  const [dirty, setDirty] = useState(false);
  const [copied, setCopied] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [draftItemText, setDraftItemText] = useState("");
  const [addingSectionKey, setAddingSectionKey] = useState<string | null>(null);
  const [newItemText, setNewItemText] = useState("");
  const [newItemLabel, setNewItemLabel] = useState<FindingLabel>("ASSUMED");

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  function updateItem(sectionKey: string, itemId: string, nextText: string) {
    if (!nextText.trim()) return;
    setSections((prev) =>
      prev.map((sec) =>
        sec.key !== sectionKey
          ? sec
          : {
              ...sec,
              items: sec.items.map((item) =>
                item.id === itemId ? { ...item, text: nextText.trim() } : item
              ),
            }
      )
    );
    setDirty(true);
    setEditingItemId(null);
  }

  function removeItem(sectionKey: string, itemId: string) {
    setSections((prev) =>
      prev.map((sec) =>
        sec.key !== sectionKey
          ? sec
          : { ...sec, items: sec.items.filter((i) => i.id !== itemId) }
      )
    );
    setDirty(true);
  }

  function addItem(sectionKey: string) {
    if (!newItemText.trim()) return;
    const item: BriefItem = {
      id: `bi_user_${Date.now()}`,
      text: newItemText.trim(),
      label: newItemLabel,
      source_finding_id: null,
    };
    setSections((prev) =>
      prev.map((sec) =>
        sec.key !== sectionKey ? sec : { ...sec, items: [...sec.items, item] }
      )
    );
    setNewItemText("");
    setAddingSectionKey(null);
    setDirty(true);
  }

  async function handleSave() {
    await onSave(sections, title);
    setDirty(false);
  }

  async function handleCopyMarkdown() {
    try {
      await navigator.clipboard.writeText(briefToMarkdown(title, sections));
      setCopied(true);
      onToast("Copied 13-section brief as Markdown.", "success");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onToast(
        "Could not access clipboard. Try saving and exporting PDF.",
        "error"
      );
    }
  }

  async function handleExportPdf() {
    if (dirty) {
      await handleSave();
    }
    window.open(pdfUrl, "_blank", "noopener,noreferrer");
    onToast("Downloading PDF brief...", "info");
  }

  function scrollToSection(sectionKey: string) {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const el = document.getElementById(`brief-sec-${sectionKey}`);
    el?.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth" });
  }

  const allItems = sections.flatMap((s) => safeArray(s?.items));
  const labelSegments = LABEL_ORDER.map((lbl) => {
    const meta = getLabelMeta(lbl);
    return {
      key: lbl,
      label: meta.short,
      count: allItems.filter(
        (item) => (resolveLabelKey(item?.label) ?? "UNKNOWN") === lbl
      ).length,
      color: meta.color,
    };
  });

  return (
    <div className="space-y-4">
      {/* Toolbar: BACK / SAVE / COPY MD / EXPORT PDF */}
      <div className="panel z-30 flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between lg:sticky lg:top-[49px]">
        <div className="flex flex-wrap items-center gap-2">
          <MagneticButton
            type="button"
            variant="secondary"
            onClick={onBackToAnalysis}
            className="px-3 py-1.5 text-[11px]"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            BACK
          </MagneticButton>

          <span
            className={clsx(
              "rounded-[2px] border px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider",
              dirty
                ? "border-[#ffb454]/60 bg-[#ffb454]/10 text-[#ffb454]"
                : "border-[#3ddc84]/50 bg-[#3ddc84]/10 text-[#3ddc84]"
            )}
          >
            {dirty ? "UNSAVED (DIRTY)" : "SYNCED"}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
          <MagneticButton
            type="button"
            variant="secondary"
            disabled={saving || !dirty}
            onClick={handleSave}
            className="whitespace-nowrap px-2 py-1.5 text-[10px] sm:px-2.5 sm:text-[11px]"
          >
            <Save className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            {saving ? "SAVING..." : "SAVE"}
          </MagneticButton>

          <MagneticButton
            type="button"
            variant="secondary"
            onClick={handleCopyMarkdown}
            className="whitespace-nowrap px-2 py-1.5 text-[10px] sm:px-2.5 sm:text-[11px]"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 shrink-0 text-[#3ddc84]" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            )}
            {copied ? "COPIED" : "COPY MD"}
          </MagneticButton>

          <MagneticButton
            type="button"
            onClick={handleExportPdf}
            className="whitespace-nowrap px-2 py-1.5 text-[10px] sm:px-2.5 sm:text-[11px]"
          >
            <Download className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            EXPORT PDF
          </MagneticButton>
        </div>
      </div>

      {/* Top Charts: SectionCompleteness + Label Distribution */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="panel min-w-0 lg:col-span-8">
          <div className="panel-header">
            <span>00 // SECTION COMPLETENESS (13 SECTIONS)</span>
            <span>CLICK BAR TO JUMP</span>
          </div>
          <div className="p-3">
            <ErrorBoundary panelName="SECTION COMPLETENESS" resetKey={brief?.brief_id}>
              <SectionCompleteness
                sections={sections}
                onSelectSection={scrollToSection}
              />
            </ErrorBoundary>
          </div>
        </div>

        <div className="panel min-w-0 lg:col-span-4">
          <div className="panel-header">
            <span>00 // BRIEF PROVENANCE MIX</span>
            <span className="tabular-nums">{allItems.length} ITEMS</span>
          </div>
          <div className="p-3">
            <ErrorBoundary panelName="BRIEF PROVENANCE MIX" resetKey={brief?.brief_id}>
              <StackedBar
                segments={labelSegments}
                ariaLabel={`Brief items by label: ${labelSegments.map((s) => `${s.label} ${s.count}`).join(", ")}`}
                emptyText="No items across sections."
              />
            </ErrorBoundary>
          </div>
        </div>
      </div>

      {/* 2-Column Body: Left sticky OUTLINE + Right 13-Section Document */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Sticky Left Outline */}
        <aside className="min-w-0 lg:col-span-4">
          <div className="panel lg:sticky lg:top-[116px]">
            <div className="panel-header">
              <span>OUTLINE // 13 SECTIONS</span>
              <span className="tabular-nums">{allItems.length} TOTAL</span>
            </div>

            <nav aria-label="Brief section outline" className="divide-y divide-[var(--rule)]">
              {sections.map((sec, sIdx) => {
                const secItems = safeArray(sec?.items);
                const count = secItems.length;
                const secNum = String(safeNum(sec?.number, sIdx + 1)).padStart(2, "0");
                const secKey = safeStr(sec?.key, `sec_${sIdx}`);
                return (
                  <button
                    key={secKey}
                    type="button"
                    onClick={() => scrollToSection(secKey)}
                    className="flex min-h-[40px] w-full items-center justify-between gap-2 px-3 py-1.5 text-left font-mono text-[11px] transition-colors hover:bg-[var(--surface-2)]"
                  >
                    <span className="flex min-w-0 flex-1 items-center gap-2">
                      <span
                        className={clsx(
                          "shrink-0 font-semibold",
                          count === 0 ? "text-[#ff5c5c]" : "text-[var(--accent)]"
                        )}
                      >
                        {secNum}
                      </span>
                      <span className="truncate text-[var(--text)]">
                        {safeStr(sec?.title, "Section")}
                      </span>
                    </span>

                    <div className="flex shrink-0 items-center gap-2">
                      {/* Mini stacked bar */}
                      <div
                        aria-hidden="true"
                        className="flex h-2 w-14 overflow-hidden border border-[var(--rule)] bg-[var(--bg)]"
                      >
                        {count > 0 &&
                          LABEL_ORDER.map((lbl) => {
                            const c = secItems.filter(
                              (i) => (resolveLabelKey(i?.label) ?? "UNKNOWN") === lbl
                            ).length;
                            if (c === 0) return null;
                            return (
                              <span
                                key={lbl}
                                style={{
                                  width: `${(c / count) * 100}%`,
                                  backgroundColor: getLabelMeta(lbl).color,
                                }}
                                className="h-full"
                              />
                            );
                          })}
                      </div>
                      <span
                        className={clsx(
                          "w-5 text-right tabular-nums",
                          count === 0
                            ? "font-semibold text-[#ff5c5c]"
                            : "text-[var(--muted-text)]"
                        )}
                      >
                        {count}
                      </span>
                    </div>
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Right Document Body */}
        <article className="min-w-0 space-y-4 lg:col-span-8">
          {/* Document Header + Title Input */}
          <div className="panel p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider text-[var(--muted-text)]">
              <span>STRUCTURED PROJECT BRIEF // {safeStr(brief?.brief_id)}</span>
              <span>UPDATED {safeStr(brief?.updated_at).slice(0, 10) || "—"}</span>
            </div>

            <label htmlFor="brief-title-input" className="sr-only">
              Project brief title
            </label>
            <textarea
              id="brief-title-input"
              rows={2}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setDirty(true);
              }}
              className="w-full resize-none border border-[var(--rule)] bg-[var(--bg)] p-2.5 font-mono text-base font-bold leading-snug text-[var(--text)] focus:border-[var(--accent)] focus:outline-none sm:text-lg"
            />
            <p className="mt-2 font-mono text-[11px] text-[var(--muted-text)]">
              Click any item to edit inline. Provenance tags persist into Markdown &amp; PDF exports.
            </p>
          </div>

          {/* 13 Sections */}
          {sections.map((section, sIdx) => {
            const secNum = String(safeNum(section?.number, sIdx + 1)).padStart(2, "0");
            const secTitle = safeStr(section?.title, "Section");
            const headerTitle = `${secNum} // ${secTitle.toUpperCase()}`;
            const secItems = safeArray(section?.items);

            return (
              <section
                key={section.key}
                id={`brief-sec-${section.key}`}
                className="panel scroll-mt-[116px]"
              >
                <div className="panel-header">
                  <div className="min-w-0 flex-1">
                    <h2 className="font-mono text-[11px] font-semibold tracking-[0.08em] text-[var(--text)]">
                      {headerTitle}
                    </h2>
                    {section.description && (
                      <p className="mt-0.5 font-mono text-[10px] font-normal normal-case tracking-normal text-[var(--muted-text)]">
                        {section.description}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setAddingSectionKey(
                        addingSectionKey === section.key ? null : section.key
                      );
                      setNewItemText("");
                    }}
                    className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-[2px] border border-[var(--rule)] bg-[var(--bg)] px-2.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    ADD ITEM
                  </button>
                </div>

                <div className="space-y-2 p-3">
                  {secItems.length === 0 ? (
                    <p className="border border-dashed border-[var(--rule)] bg-[var(--bg)] px-3 py-2.5 font-mono text-xs text-[var(--muted-text)]">
                      {section.key === "budget"
                        ? "Not provided by client — omitted until confirmed."
                        : "No items recorded in this section."}
                    </p>
                  ) : (
                    <ul className="space-y-1.5">
                      {secItems.map((item, iIdx) => {
                        const itemId = safeStr(item?.id, `item_${iIdx}`);
                        const itemText = safeStr(item?.text);
                        const isEditing = editingItemId === itemId;
                        const borderColor = getLabelColor(item?.label);

                        return (
                          <li
                            key={itemId}
                            style={{ borderLeft: `3px solid ${borderColor}` }}
                            className="group flex flex-col gap-1.5 border border-[var(--rule)] bg-[var(--bg)] p-2.5 transition-colors hover:border-[var(--muted)] sm:flex-row sm:items-start sm:gap-2.5"
                          >
                            <div className="flex items-center justify-between gap-2 sm:mt-1 sm:block sm:shrink-0">
                              <LabelBadge label={item?.label} />
                              {!isEditing && (
                                <button
                                  type="button"
                                  onClick={() => removeItem(section.key, itemId)}
                                  aria-label="Remove item"
                                  className="touch-reveal-action flex min-h-[36px] min-w-[36px] items-center justify-center rounded-[2px] border border-transparent text-[var(--muted-text)] transition-colors hover:border-[#ff5c5c] hover:bg-[#ff5c5c]/10 hover:text-[#ff5c5c] sm:hidden"
                                >
                                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                </button>
                              )}
                            </div>

                            {isEditing ? (
                              <div className="min-w-0 flex-1 space-y-2">
                                <textarea
                                  id={`edit-item-${itemId}`}
                                  name={`edit-item-${itemId}`}
                                  aria-label="Edit brief item text"
                                  rows={2}
                                  value={draftItemText}
                                  onChange={(e) =>
                                    setDraftItemText(e.target.value)
                                  }
                                  className="w-full rounded-[2px] border border-[var(--accent)] bg-[var(--surface)] p-2 font-mono text-xs text-[var(--text)] focus:outline-none"
                                />
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateItem(
                                        section.key,
                                        itemId,
                                        draftItemText
                                      )
                                    }
                                    className="inline-flex min-h-[40px] items-center rounded-[2px] border border-[var(--accent)] bg-[var(--accent)] px-3 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--bg)] sm:text-[11px]"
                                  >
                                    APPLY
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingItemId(null)}
                                    className="inline-flex min-h-[40px] items-center rounded-[2px] border border-[var(--rule)] bg-[var(--surface-2)] px-3 font-mono text-[11px] uppercase tracking-wider text-[var(--muted-text)] hover:text-[var(--text)]"
                                  >
                                    CANCEL
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingItemId(itemId);
                                    setDraftItemText(itemText);
                                  }}
                                  className={clsx(
                                    "min-h-[40px] min-w-0 flex-1 py-0.5 text-left text-xs leading-relaxed text-[var(--text)] hover:text-white sm:py-1",
                                    itemText.length > 140 ? "font-prose text-sm" : "font-mono"
                                  )}
                                  title="Click to edit"
                                >
                                  {itemText}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeItem(section.key, itemId)}
                                  aria-label="Remove item"
                                  className="touch-reveal-action hidden min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-[2px] border border-transparent text-[var(--muted-text)] transition-colors hover:border-[#ff5c5c] hover:bg-[#ff5c5c]/10 hover:text-[#ff5c5c] sm:flex"
                                >
                                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                </button>
                              </>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {addingSectionKey === section.key && (
                    <div className="flex flex-col gap-2 border border-[var(--accent)]/60 bg-[var(--surface-2)] p-2.5 sm:flex-row sm:items-center">
                      <select
                        id={`add-label-${section.key}`}
                        name={`add-label-${section.key}`}
                        aria-label="New item provenance label"
                        value={newItemLabel}
                        onChange={(e) =>
                          setNewItemLabel(e.target.value as FindingLabel)
                        }
                        className="min-h-[40px] rounded-[2px] border border-[var(--rule)] bg-[var(--bg)] px-2 font-mono text-xs text-[var(--text)]"
                      >
                        <option value="STATED">STATED</option>
                        <option value="ASSUMED">ASSUMED</option>
                        <option value="SUGGESTED_CONFIRM">
                          SUGGESTED_CONFIRM
                        </option>
                        <option value="UNKNOWN">UNKNOWN</option>
                      </select>
                      <input
                        id={`add-item-${section.key}`}
                        name={`add-item-${section.key}`}
                        aria-label={`Add item to ${section.title}`}
                        type="text"
                        value={newItemText}
                        onChange={(e) => setNewItemText(e.target.value)}
                        placeholder={`Add item to ${section.title}...`}
                        className="min-h-[40px] min-w-0 flex-1 rounded-[2px] border border-[var(--rule)] bg-[var(--bg)] px-2.5 font-mono text-xs text-[var(--text)] placeholder:text-[var(--muted-text)] focus:border-[var(--accent)] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => addItem(section.key)}
                        className="min-h-[40px] rounded-[2px] border border-[var(--accent)] bg-[var(--accent)] px-3.5 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--bg)]"
                      >
                        ADD
                      </button>
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </article>
      </div>
    </div>
  );
};
