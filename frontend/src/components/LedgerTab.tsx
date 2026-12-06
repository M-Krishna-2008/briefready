import React, { useState } from "react";
import { Check, Edit3, X } from "lucide-react";
import { clsx } from "clsx";
import type { Finding } from "../types";
import { LABEL_COLOR_MAP } from "../utils/evidenceMap";
import { ApprovalProgress } from "./charts/ApprovalProgress";
import { CategoryChip, LabelBadge, SeverityChip } from "./ui/LabelBadge";

interface LedgerTabProps {
  findings: Finding[];
  busyId: string | null;
  onAction: (
    findingId: string,
    action: "accept" | "reject" | "edit",
    editedText?: string
  ) => Promise<void>;
}

export const LedgerTab: React.FC<LedgerTabProps> = ({
  findings,
  busyId,
  onAction,
}) => {
  const ledgerItems = findings.filter(
    (f) => f.label === "ASSUMED" || f.label === "SUGGESTED_CONFIRM"
  );

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState("");

  if (ledgerItems.length === 0) {
    return (
      <div className="panel border-dashed p-6 text-center font-mono text-xs text-[var(--muted-text)]">
        No assumptions or suggested decisions in this analysis.
      </div>
    );
  }

  function startEdit(item: Finding) {
    setEditingId(item.id);
    setDraftText(item.user_edited_text || item.text);
  }

  async function submitEdit(item: Finding) {
    if (!draftText.trim()) return;
    await onAction(item.id, "edit", draftText.trim());
    setEditingId(null);
  }

  return (
    <div className="space-y-3">
      <div className="panel p-3">
        <ApprovalProgress findings={findings} />
      </div>

      <div className="space-y-2">
        {ledgerItems.map((item) => {
          const isEditing = editingId === item.id;
          const isBusy = busyId === item.id;
          const effectiveText = item.user_edited_text || item.text;
          const needsApproval =
            item.label === "SUGGESTED_CONFIRM" && item.status === "pending";
          const borderColor = LABEL_COLOR_MAP[item.label];

          return (
            <div
              key={item.id}
              style={{ borderLeft: `3px solid ${borderColor}` }}
              className={clsx(
                "panel p-3 transition-colors",
                needsApproval && "border-[#ffb454]/60",
                item.status === "rejected" && "opacity-55"
              )}
            >
              <div className="mb-2 flex flex-wrap items-center gap-1.5">
                <LabelBadge label={item.label} />
                <CategoryChip category={item.category} />
                <SeverityChip level={item.impact} />

                <span
                  className={clsx(
                    "ml-auto rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider",
                    needsApproval &&
                      "border-[#ffb454]/60 bg-[#ffb454]/10 text-[#ffb454]",
                    item.status === "accepted" &&
                      "border-[#3ddc84]/50 bg-[#3ddc84]/10 text-[#3ddc84]",
                    item.status === "edited" &&
                      "border-[#5aa9ff]/50 bg-[#5aa9ff]/10 text-[#5aa9ff]",
                    item.status === "rejected" &&
                      "border-[var(--rule)] bg-[var(--surface-2)] text-[var(--muted-text)]"
                  )}
                >
                  {needsApproval ? "AWAITING APPROVAL" : item.status}
                </span>
              </div>

              {isEditing ? (
                <div className="space-y-2">
                  <textarea
                    rows={3}
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    className="w-full rounded-[2px] border border-[var(--accent)] bg-[var(--bg)] p-2.5 font-mono text-xs text-[var(--text)] focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy || !draftText.trim()}
                      onClick={() => submitEdit(item)}
                      className="inline-flex min-h-[40px] items-center rounded-[2px] border border-[var(--accent)] bg-[var(--accent)] px-3 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--bg)] disabled:opacity-45"
                    >
                      SAVE EDIT
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="inline-flex min-h-[40px] items-center rounded-[2px] border border-[var(--rule)] bg-[var(--surface-2)] px-3 font-mono text-xs uppercase tracking-wider text-[var(--muted-text)] hover:text-[var(--text)]"
                    >
                      CANCEL
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <p className="font-mono text-xs font-medium leading-snug text-[var(--text)]">
                    {effectiveText}
                  </p>
                  <p className="font-prose mt-1.5 text-xs leading-relaxed text-[var(--muted-text)]">
                    {item.rationale}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy || item.status === "accepted"}
                      onClick={() => onAction(item.id, "accept")}
                      className={clsx(
                        "inline-flex min-h-[40px] items-center gap-1.5 rounded-[2px] border px-3 font-mono text-[11px] font-semibold uppercase tracking-wider transition-colors disabled:opacity-45",
                        item.status === "accepted"
                          ? "border-[#3ddc84] bg-[#3ddc84]/15 text-[#3ddc84]"
                          : "border-[var(--rule)] bg-[var(--bg)] text-[var(--text)] hover:border-[#3ddc84] hover:text-[#3ddc84]"
                      )}
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                      ACCEPT
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => startEdit(item)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[2px] border border-[var(--rule)] bg-[var(--bg)] px-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text)] transition-colors hover:border-[#5aa9ff] hover:text-[#5aa9ff] disabled:opacity-45"
                    >
                      <Edit3 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                      EDIT
                    </button>

                    <button
                      type="button"
                      disabled={isBusy || item.status === "rejected"}
                      onClick={() => onAction(item.id, "reject")}
                      className={clsx(
                        "inline-flex min-h-[40px] items-center gap-1.5 rounded-[2px] border px-3 font-mono text-[11px] font-semibold uppercase tracking-wider transition-colors disabled:opacity-45",
                        item.status === "rejected"
                          ? "border-[#ff5c5c] bg-[#ff5c5c]/15 text-[#ff5c5c]"
                          : "border-[var(--rule)] bg-[var(--bg)] text-[var(--text)] hover:border-[#ff5c5c] hover:text-[#ff5c5c]"
                      )}
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                      REJECT
                    </button>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
