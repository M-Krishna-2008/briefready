import React from "react";
import { clsx } from "clsx";
import { FileCheck2, FileText, History, Terminal } from "lucide-react";
import type { HealthResponse } from "../types";
import { MagneticButton } from "./ui/MagneticButton";

interface NavbarProps {
  page: "input" | "analysis" | "brief" | "history";
  hasAnalysis: boolean;
  hasBrief: boolean;
  darkMode: boolean;
  health: HealthResponse | null;
  onToggleDarkMode: () => void;
  onNavigate: (page: "input" | "analysis" | "brief" | "history") => void;
  onScrollToSection: (sectionId: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  page,
  hasAnalysis,
  hasBrief,
  darkMode: _darkMode,
  health,
  onToggleDarkMode: _onToggleDarkMode,
  onNavigate,
  onScrollToSection,
}) => {
  void _darkMode;
  void _onToggleDarkMode;

  const navLinkClass = (active: boolean, disabled = false) =>
    clsx(
      "inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap border-b-2 px-1 font-mono text-xs uppercase tracking-wider transition-colors focus-visible:outline focus-visible:outline-1 focus-visible:outline-[var(--accent)] focus-visible:outline-offset-2",
      disabled
        ? "cursor-not-allowed border-transparent text-[var(--muted)] opacity-45"
        : active
          ? "border-[var(--accent)] text-[var(--accent)]"
          : "border-transparent text-[var(--muted-text)] hover:border-[var(--rule)] hover:text-[var(--text)]"
    );

  const mobileTabClass = (active: boolean, disabled = false) =>
    clsx(
      "flex min-h-[44px] flex-col items-center justify-center gap-0.5 border-t-2 px-1 font-mono text-[10px] uppercase tracking-wider transition-colors focus-visible:outline focus-visible:outline-1 focus-visible:outline-[var(--accent)]",
      disabled
        ? "cursor-not-allowed border-transparent text-[var(--muted)] opacity-40"
        : active
          ? "border-[var(--accent)] bg-[var(--surface)] text-[var(--accent)]"
          : "border-transparent text-[var(--muted-text)] hover:text-[var(--text)]"
    );

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[var(--rule)] bg-[var(--bg)]">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-3 sm:px-4">
          <button
            type="button"
            onClick={() => {
              onNavigate("input");
              window.scrollTo({ top: 0, behavior: "auto" });
            }}
            className="flex min-h-[40px] items-center gap-2 rounded-[2px] border border-transparent pr-2 text-left font-mono transition-colors hover:border-[var(--rule)] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[var(--accent)] focus-visible:outline-offset-2"
          >
            <span className="text-sm font-bold tracking-tight text-[var(--accent)]">
              briefready://
            </span>
            <span className="hidden rounded-[2px] border border-[var(--rule)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.08em] text-[var(--muted-text)] sm:inline-block">
              EVIDENCE CONSOLE
            </span>
          </button>

          <nav aria-label="Primary" className="hidden items-center gap-3 md:flex lg:gap-4">
            <button
              type="button"
              onClick={() => onNavigate("input")}
              aria-current={page === "input" ? "page" : undefined}
              className={navLinkClass(page === "input")}
            >
              <Terminal className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              INPUT
            </button>
            <button
              type="button"
              disabled={!hasAnalysis}
              onClick={() => hasAnalysis && onNavigate("analysis")}
              aria-current={page === "analysis" ? "page" : undefined}
              title={hasAnalysis ? "Open analysis workspace" : "Analyze a request first"}
              className={navLinkClass(page === "analysis", !hasAnalysis)}
            >
              <FileText className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              ANALYSIS
            </button>
            <button
              type="button"
              disabled={!hasBrief}
              onClick={() => hasBrief && onNavigate("brief")}
              aria-current={page === "brief" ? "page" : undefined}
              title={hasBrief ? "Open 13-section brief" : "Build a brief from analysis first"}
              className={navLinkClass(page === "brief", !hasBrief)}
            >
              <FileCheck2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              BRIEF
            </button>
            <button
              type="button"
              onClick={() => onNavigate("history")}
              aria-current={page === "history" ? "page" : undefined}
              className={navLinkClass(page === "history")}
            >
              <History className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              HISTORY
            </button>

            <span aria-hidden="true" className="hidden h-4 w-px bg-[var(--rule)] xl:inline-block" />

            <button
              type="button"
              onClick={() => onScrollToSection("how-it-works")}
              className="hidden min-h-[40px] items-center px-1 font-mono text-[11px] uppercase tracking-wider text-[var(--muted-text)] transition-colors hover:text-[var(--text)] xl:inline-flex"
            >
              PIPELINE
            </button>
            <button
              type="button"
              onClick={() => onScrollToSection("features")}
              className="hidden min-h-[40px] items-center px-1 font-mono text-[11px] uppercase tracking-wider text-[var(--muted-text)] transition-colors hover:text-[var(--text)] xl:inline-flex"
            >
              SPECS
            </button>
          </nav>

          <div className="flex items-center gap-2">
            {health && (
              <span
                className={clsx(
                  "hidden items-center gap-1.5 rounded-[2px] border px-2 py-1 font-mono text-[11px] tracking-wide lg:inline-flex",
                  health.mock_ai
                    ? "border-[#ffb454]/50 bg-[#ffb454]/10 text-[#ffb454]"
                    : "border-[var(--rule)] bg-[var(--surface)] text-[var(--text)]"
                )}
                title={`Model: ${health.model}`}
              >
                <span
                  aria-hidden="true"
                  className={clsx(
                    "h-1.5 w-1.5 shrink-0",
                    health.mock_ai ? "bg-[#ffb454]" : "bg-[var(--accent)]"
                  )}
                />
                {health.mock_ai ? "MODEL: MOCK" : `MODEL: ${health.model}`}
              </span>
            )}

            <MagneticButton
              type="button"
              onClick={() => onScrollToSection("live-demo")}
              className="px-3 py-1.5 text-[11px]"
            >
              NEW SCAN
            </MagneticButton>
          </div>
        </div>
      </header>

      {/* Mobile bottom console nav (always reachable at 390px above StatusBar) */}
      <nav
        aria-label="Mobile"
        className="fixed bottom-[26px] left-0 right-0 z-40 grid grid-cols-4 border-t border-[var(--rule)] bg-[var(--bg)] md:hidden"
      >
        <button
          type="button"
          onClick={() => onNavigate("input")}
          aria-current={page === "input" ? "page" : undefined}
          className={mobileTabClass(page === "input")}
        >
          <Terminal className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          <span>INPUT</span>
        </button>
        <button
          type="button"
          disabled={!hasAnalysis}
          onClick={() => hasAnalysis && onNavigate("analysis")}
          aria-current={page === "analysis" ? "page" : undefined}
          className={mobileTabClass(page === "analysis", !hasAnalysis)}
        >
          <FileText className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          <span>ANALYSIS</span>
        </button>
        <button
          type="button"
          disabled={!hasBrief}
          onClick={() => hasBrief && onNavigate("brief")}
          aria-current={page === "brief" ? "page" : undefined}
          className={mobileTabClass(page === "brief", !hasBrief)}
        >
          <FileCheck2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          <span>BRIEF</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate("history")}
          aria-current={page === "history" ? "page" : undefined}
          className={mobileTabClass(page === "history")}
        >
          <History className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          <span>HISTORY</span>
        </button>
      </nav>
    </>
  );
};
