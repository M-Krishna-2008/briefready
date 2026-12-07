import React from "react";
import type { Finding } from "../../types";
import {
  normalizeStatus,
  resolveLabelKey,
  safeArray,
} from "../../utils/evidenceMap";
import { StackedBar } from "./StackedBar";

interface ApprovalProgressProps {
  findings: Finding[];
}

export const ApprovalProgress: React.FC<ApprovalProgressProps> = ({
  findings,
}) => {
  const ledgerItems = safeArray(findings).filter((f) => {
    const lbl = resolveLabelKey(f?.label);
    return lbl === "ASSUMED" || lbl === "SUGGESTED_CONFIRM";
  });

  const pending = ledgerItems.filter((f) => normalizeStatus(f?.status) === "pending").length;
  const accepted = ledgerItems.filter((f) => normalizeStatus(f?.status) === "accepted").length;
  const edited = ledgerItems.filter((f) => normalizeStatus(f?.status) === "edited").length;
  const rejected = ledgerItems.filter((f) => normalizeStatus(f?.status) === "rejected").length;
  const decided = accepted + edited + rejected;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
        <span className="uppercase tracking-wider text-[var(--muted-text)]">
          LEDGER TRIAGE PROGRESS
        </span>
        <span className="font-semibold text-[var(--text)]">
          {decided} of {ledgerItems.length} decided
        </span>
      </div>

      <StackedBar
        ariaLabel={`Approval progress: ${decided} of ${ledgerItems.length} decided (${pending} pending, ${accepted} accepted, ${edited} edited, ${rejected} rejected)`}
        emptyText="No ASSUMED or SUGGESTED_CONFIRM decisions to track."
        segments={[
          { key: "accepted", label: "ACCEPTED", count: accepted, color: "#3ddc84" },
          { key: "edited", label: "EDITED", count: edited, color: "#5aa9ff" },
          { key: "pending", label: "PENDING", count: pending, color: "#ffb454" },
          { key: "rejected", label: "REJECTED", count: rejected, color: "#66766d" },
        ]}
      />
    </div>
  );
};
