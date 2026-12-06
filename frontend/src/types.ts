export type FindingLabel = "STATED" | "ASSUMED" | "SUGGESTED_CONFIRM" | "UNKNOWN";

export type FindingCategory =
  | "goal"
  | "audience"
  | "deliverable"
  | "functional_requirement"
  | "feature"
  | "budget"
  | "timeline"
  | "constraint"
  | "responsibility"
  | "dependency"
  | "success_criteria"
  | "asset"
  | "approval"
  | "exclusion";

export type ImpactLevel = "low" | "medium" | "high";
export type FindingStatus = "pending" | "accepted" | "rejected" | "edited";
export type GapKind = "missing" | "ambiguous" | "vague";
export type ReadinessBand = "Not ready" | "Needs decisions" | "Almost ready" | "Ready";

export interface Finding {
  id: string;
  category: FindingCategory;
  text: string;
  label: FindingLabel;
  source_quote: string | null;
  rationale: string;
  impact: ImpactLevel;
  status: FindingStatus;
  user_edited_text: string | null;
  verification_note?: string | null;
}

export interface Rewrite {
  id: string;
  original_phrase: string;
  clear_text: string;
  finding_id: string | null;
}

export interface ContradictionSide {
  text: string;
  quote: string;
}

export interface Contradiction {
  id: string;
  statement_a: ContradictionSide;
  statement_b: ContradictionSide;
  explanation: string;
  severity: ImpactLevel;
  suggested_action: string;
  dismissed: boolean;
}

export interface GapItem {
  id: string;
  kind: GapKind;
  description: string;
  severity: ImpactLevel;
}

export interface ClarificationPoint {
  id: string;
  question: string;
  why_it_matters: string;
  blocking: boolean;
}

export interface AnalysisResult {
  findings: Finding[];
  rewrites: Rewrite[];
  contradictions: Contradiction[];
  gaps: GapItem[];
  clarification_points: ClarificationPoint[];
  project_summary: string;
}

export interface ReadinessScore {
  score: number;
  band: ReadinessBand;
  missing: string[];
  unresolved_decisions: string[];
  risks: string[];
  explanation: string;
}

export interface AnalyzeResponse {
  analysis_id: string;
  created_at: string;
  original_text: string;
  analysis: AnalysisResult;
  readiness: ReadinessScore;
  rule_hints: string[];
  mock_used: boolean;
  model_used: string;
}

export interface FindingPatchResponse {
  finding: Finding;
  readiness: ReadinessScore;
}

export interface ContradictionPatchResponse {
  contradiction: Contradiction;
  readiness: ReadinessScore;
}

export interface BriefItem {
  id: string;
  text: string;
  label: FindingLabel;
  source_finding_id: string | null;
}

export interface BriefSection {
  number: number;
  key: string;
  title: string;
  description: string;
  items: BriefItem[];
}

export interface Brief {
  brief_id: string;
  analysis_id: string;
  title: string;
  created_at: string;
  updated_at: string;
  sections: BriefSection[];
}

export interface HistoryItem {
  analysis_id: string;
  created_at: string;
  project_summary: string;
  original_text_preview: string;
  score: number;
  band: ReadinessBand;
  brief_id: string | null;
}

export interface HealthResponse {
  status: string;
  mock_ai: boolean;
  model: string;
  database: string;
}
