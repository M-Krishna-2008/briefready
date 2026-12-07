import React, { useCallback, useEffect, useState } from "react";
import { MotionConfig, motion } from "framer-motion";
import {
  analyzeBriefText,
  buildBrief,
  getAnalysis,
  getBrief,
  getBriefPdfUrl,
  getHealth,
  getHistory,
  patchContradiction,
  patchFinding,
  updateBrief,
} from "./api/client";
import {
  AnalysisWorkspace,
  type AnalysisTabId,
} from "./components/AnalysisWorkspace";
import { BriefEditorPage } from "./components/BriefEditorPage";
import { HistoryPage } from "./components/HistoryPage";
import { LandingPage } from "./components/LandingPage";
import { Navbar } from "./components/Navbar";
import { StatusBar } from "./components/StatusBar";
import { AmbientBackdrop } from "./components/ui/AmbientBackdrop";
import { CursorGlow } from "./components/ui/CursorGlow";
import { ErrorBoundary } from "./components/ui/ErrorBoundary";
import { ScrollProgressBar } from "./components/ui/ScrollProgressBar";
import { ToastContainer, type ToastMessage } from "./components/ui/Toast";
import type {
  AnalyzeResponse,
  Brief,
  BriefSection,
  HealthResponse,
  HistoryItem,
} from "./types";

const MAX_CHARS = 8000;

export function App() {
  // Dark-only forensic console
  const [darkMode, setDarkMode] = useState(true);
  const [page, setPage] = useState<"input" | "analysis" | "brief" | "history">(
    "input"
  );
  const [inputText, setInputText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [analysisData, setAnalysisData] = useState<AnalyzeResponse | null>(null);
  const [briefData, setBriefData] = useState<Brief | null>(null);
  const [historyItems, setHistoryItems] = useState<HistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [selectedQuote, setSelectedQuote] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AnalysisTabId>("findings");

  const [busyFindingId, setBusyFindingId] = useState<string | null>(null);
  const [busyContradictionId, setBusyContradictionId] = useState<string | null>(
    null
  );
  const [buildingBrief, setBuildingBrief] = useState(false);
  const [savingBrief, setSavingBrief] = useState(false);
  const [briefDirty, setBriefDirty] = useState(false);

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (text: string, tone: "success" | "error" | "info" = "info") => {
      const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, text, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3600);
    },
    []
  );

  const scrollToTopImmediate = useCallback(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  useEffect(() => {
    document.documentElement.classList.add("dark");
  }, [darkMode]);

  useEffect(() => {
    getHealth()
      .then(setHealth)
      .catch(() => {
        // Ignore initial health probe error during startup
      });
  }, []);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const items = await getHistory();
      setHistoryItems(items);
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Failed to load history.",
        "error"
      );
    } finally {
      setHistoryLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    if (page === "history") {
      loadHistory();
    }
  }, [page, loadHistory]);

  function handleScrollToSection(sectionId: string) {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const behavior: ScrollBehavior = prefersReduced ? "auto" : "smooth";

    if (page !== "input") {
      setPage("input");
      window.setTimeout(() => {
        const el = document.getElementById(sectionId);
        el?.scrollIntoView({ behavior });
      }, 120);
      return;
    }
    const el = document.getElementById(sectionId);
    el?.scrollIntoView({ behavior });
  }

  async function handleAnalyze(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);

    if (!inputText.trim()) {
      setError("Please paste a client message, email, or call note to analyze.");
      return;
    }
    if (inputText.length > MAX_CHARS) {
      setError(`Input exceeds ${MAX_CHARS.toLocaleString()} characters.`);
      return;
    }

    setLoading(true);
    try {
      const result = await analyzeBriefText(inputText);
      setAnalysisData(result);
      setBriefData(null);
      setSelectedQuote(null);
      setActiveTab("findings");
      setPage("analysis");
      scrollToTopImmediate();
      pushToast("Analysis complete and saved.", "success");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to analyze client request.";
      setError(msg);
      pushToast(msg, "error");
    } finally {
      setLoading(false);
    }
  }

  async function handleFindingAction(
    findingId: string,
    action: "accept" | "reject" | "edit",
    editedText?: string
  ) {
    if (!analysisData) return;
    setBusyFindingId(findingId);
    try {
      const updated = await patchFinding(
        analysisData.analysis_id,
        findingId,
        action,
        editedText
      );
      setAnalysisData((prev) =>
        prev
          ? {
              ...prev,
              readiness: updated.readiness,
              analysis: {
                ...prev.analysis,
                findings: prev.analysis.findings.map((f) =>
                  f.id === findingId ? updated.finding : f
                ),
              },
            }
          : prev
      );
      const verb =
        action === "accept"
          ? "accepted"
          : action === "reject"
            ? "rejected"
            : "updated";
      pushToast(`Decision ${verb}. Readiness score updated.`, "success");
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Failed to update finding.",
        "error"
      );
    } finally {
      setBusyFindingId(null);
    }
  }

  async function handleToggleContradiction(cid: string, dismissed: boolean) {
    if (!analysisData) return;
    setBusyContradictionId(cid);
    try {
      const updated = await patchContradiction(
        analysisData.analysis_id,
        cid,
        dismissed
      );
      setAnalysisData((prev) =>
        prev
          ? {
              ...prev,
              readiness: updated.readiness,
              analysis: {
                ...prev.analysis,
                contradictions: prev.analysis.contradictions.map((c) =>
                  c.id === cid ? updated.contradiction : c
                ),
              },
            }
          : prev
      );
      pushToast(
        dismissed
          ? "Contradiction dismissed. Readiness updated."
          : "Contradiction restored.",
        "info"
      );
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Failed to update contradiction.",
        "error"
      );
    } finally {
      setBusyContradictionId(null);
    }
  }

  async function handleBuildBrief() {
    if (!analysisData) return;
    setBuildingBrief(true);
    try {
      const brief = await buildBrief(analysisData.analysis_id);
      setBriefData(brief);
      setBriefDirty(false);
      setPage("brief");
      scrollToTopImmediate();
      pushToast("13-section project brief generated.", "success");
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Failed to generate brief.",
        "error"
      );
    } finally {
      setBuildingBrief(false);
    }
  }

  async function handleSaveBrief(sections: BriefSection[], title: string) {
    if (!briefData) return;
    setSavingBrief(true);
    try {
      const saved = await updateBrief(briefData.brief_id, sections, title);
      setBriefData(saved);
      setBriefDirty(false);
      pushToast("Brief changes saved.", "success");
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Failed to save brief.",
        "error"
      );
    } finally {
      setSavingBrief(false);
    }
  }

  async function handleOpenAnalysisFromHistory(analysisId: string) {
    try {
      const loaded = await getAnalysis(analysisId);
      setAnalysisData(loaded);
      setBriefData(null);
      setSelectedQuote(null);
      setActiveTab("findings");
      setPage("analysis");
      scrollToTopImmediate();
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Could not open analysis.",
        "error"
      );
    }
  }

  async function handleOpenBriefFromHistory(briefId: string) {
    try {
      const loaded = await getBrief(briefId);
      setBriefData(loaded);
      setBriefDirty(false);
      if (!analysisData || analysisData.analysis_id !== loaded.analysis_id) {
        const parent = await getAnalysis(loaded.analysis_id);
        setAnalysisData(parent);
      }
      setPage("brief");
      scrollToTopImmediate();
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Could not open brief.",
        "error"
      );
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen pb-24 text-[var(--text)] md:pb-10">
        <AmbientBackdrop />
        <CursorGlow />
        <ScrollProgressBar />

        <Navbar
          page={page}
          hasAnalysis={Boolean(analysisData)}
          hasBrief={Boolean(briefData)}
          darkMode={darkMode}
          health={health}
          onToggleDarkMode={() => setDarkMode(true)}
          onNavigate={(target) => {
            setPage(target);
            scrollToTopImmediate();
          }}
          onScrollToSection={handleScrollToSection}
        />

        <ErrorBoundary
          panelName={`PAGE // ${page.toUpperCase()}`}
          resetKey={`${page}:${analysisData?.analysis_id ?? ""}:${briefData?.brief_id ?? ""}`}
        >
          {page === "input" && (
            <motion.div
              key="page-input"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.14 }}
            >
              <LandingPage
                inputText={inputText}
                loading={loading}
                error={error}
                onChangeInput={setInputText}
                onClearError={() => setError(null)}
                onSubmitAnalyze={handleAnalyze}
              />
            </motion.div>
          )}

          {page === "analysis" && analysisData && (
            <motion.main
              key="page-analysis"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.14 }}
              className="mx-auto max-w-[1440px] px-3 py-5 sm:px-4"
            >
              <AnalysisWorkspace
                analysisData={analysisData}
                selectedQuote={selectedQuote}
                activeTab={activeTab}
                busyFindingId={busyFindingId}
                busyContradictionId={busyContradictionId}
                buildingBrief={buildingBrief}
                onSelectQuote={setSelectedQuote}
                onChangeTab={setActiveTab}
                onFindingAction={handleFindingAction}
                onToggleContradiction={handleToggleContradiction}
                onBuildBrief={handleBuildBrief}
              />
            </motion.main>
          )}

          {page === "brief" && briefData && (
            <motion.main
              key="page-brief"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.14 }}
              className="mx-auto max-w-[1440px] px-3 py-5 sm:px-4"
            >
              <BriefEditorPage
                key={briefData.brief_id}
                brief={briefData}
                saving={savingBrief}
                onSave={handleSaveBrief}
                onBackToAnalysis={() => {
                  setPage("analysis");
                  scrollToTopImmediate();
                }}
                onToast={pushToast}
                pdfUrl={getBriefPdfUrl(briefData.brief_id)}
                onDirtyChange={setBriefDirty}
              />
            </motion.main>
          )}

          {page === "history" && (
            <motion.main
              key="page-history"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.14 }}
              className="mx-auto max-w-[1440px] px-3 py-5 sm:px-4"
            >
              <HistoryPage
                items={historyItems}
                loading={historyLoading}
                onOpenAnalysis={handleOpenAnalysisFromHistory}
                onOpenBrief={handleOpenBriefFromHistory}
                onNewRequest={() => handleScrollToSection("live-demo")}
              />
            </motion.main>
          )}
        </ErrorBoundary>

        <ToastContainer
          toasts={toasts}
          onDismiss={(id) =>
            setToasts((prev) => prev.filter((item) => item.id !== id))
          }
        />

        <ErrorBoundary panelName="STATUS BAR">
          <StatusBar
            page={page}
            health={health}
            analysisData={analysisData}
            briefData={briefData}
            briefDirty={briefDirty}
            inputCharCount={inputText.length}
            maxChars={MAX_CHARS}
          />
        </ErrorBoundary>
      </div>
    </MotionConfig>
  );
}

export default App;
