import React from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { clsx } from "clsx";

export interface ToastMessage {
  id: string;
  text: string;
  tone?: "success" | "error" | "info";
}

export const ToastContainer: React.FC<{
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  return (
    <div
      role="region"
      aria-label="Notifications"
      aria-live="polite"
      className="pointer-events-none fixed bottom-10 right-3 z-50 flex w-full max-w-sm flex-col gap-2 px-3 sm:right-4 sm:px-0"
    >
      {toasts.map((toast) => {
        const tone = toast.tone ?? "info";
        return (
          <div
            key={toast.id}
            className={clsx(
              "pointer-events-auto flex items-start gap-2.5 rounded-[2px] border border-[var(--rule)] border-l-[3px] bg-[var(--surface)] px-3 py-2.5 font-mono text-xs text-[var(--text)]",
              tone === "success" && "border-l-[var(--accent)]",
              tone === "error" && "border-l-[var(--sev-high)]",
              tone === "info" && "border-l-[var(--label-assumed)]"
            )}
          >
            {tone === "success" && (
              <CheckCircle2
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            )}
            {tone === "error" && (
              <AlertCircle
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--sev-high)]"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            )}
            {tone === "info" && (
              <Info
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--label-assumed)]"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            )}
            <span className="flex-1 leading-relaxed">{toast.text}</span>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="flex min-h-[28px] min-w-[28px] items-center justify-center rounded-[2px] border border-transparent text-[var(--muted-text)] transition-colors hover:border-[var(--rule)] hover:text-[var(--text)] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[var(--accent)]"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
