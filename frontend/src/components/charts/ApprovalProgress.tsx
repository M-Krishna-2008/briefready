import React from "react";
import type { Finding } from "../../types";
import { StackedBar } from "./StackedBar";

interface ApprovalProgressProps {
  findings: Finding[];
}

export const ApprovalProgress: React.FC<ApprovalProgressProps> = ({
  findings,
}) => {
  const ledgerItems = findings.filter(
    (f) => f.label === "ASSUMED" || f.label === "SUGGESTED_CONFIRM"
  );

  const pending = ledgerItems.filter((f) => f.status === "pending").length;
  const accepted = ledgerItems.filter((f) => f.status === "accepted").length;
  const edited = ledgerItems.filter((f) => f.status === "edited").length;
  const rejected = ledgerItems.filter((f) => f.status === "rejected").length;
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
