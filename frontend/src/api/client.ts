import type {
  AnalyzeResponse,
  Brief,
  BriefSection,
  ContradictionPatchResponse,
  FindingPatchResponse,
  HealthResponse,
  HistoryItem,
} from "../types";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!res.ok) {
    let detail = `Request failed (HTTP ${res.status})`;
    try {
      const data = await res.json();
      if (typeof data?.detail === "string") {
        detail = data.detail;
      } else if (Array.isArray(data?.detail) && data.detail[0]?.msg) {
        detail = data.detail[0].msg;
      }
    } catch {
      // Ignore parse errors on non-JSON responses
    }
    if (res.status === 429) {
      detail =
        detail ||
        "AI rate limit reached (HTTP 429). Please wait a few seconds and try again.";
    }
    throw new ApiError(detail, res.status);
  }

  return (await res.json()) as T;
}

export function getHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>("/api/health");
}

export function analyzeBriefText(text: string): Promise<AnalyzeResponse> {
  return requestJson<AnalyzeResponse>("/api/analyze", {
    method: "POST",
    body: JSON.stringify({ text }),
  });
}

export function getAnalysis(analysisId: string): Promise<AnalyzeResponse> {
  return requestJson<AnalyzeResponse>(`/api/analysis/${analysisId}`);
}

export function patchFinding(
  analysisId: string,
  findingId: string,
  action: "accept" | "reject" | "edit",
  editedText?: string
): Promise<FindingPatchResponse> {
  return requestJson<FindingPatchResponse>(
    `/api/analysis/${analysisId}/findings/${findingId}`,
    {
      method: "PATCH",
      body: JSON.stringify({
        action,
        edited_text: action === "edit" ? editedText : undefined,
      }),
    }
  );
}

export function patchContradiction(
  analysisId: string,
  contradictionId: string,
  dismissed: boolean
): Promise<ContradictionPatchResponse> {
  return requestJson<ContradictionPatchResponse>(
    `/api/analysis/${analysisId}/contradictions/${contradictionId}`,
    {
      method: "PATCH",
      body: JSON.stringify({ dismissed }),
    }
  );
}

export function buildBrief(analysisId: string, title?: string): Promise<Brief> {
  return requestJson<Brief>(`/api/analysis/${analysisId}/brief`, {
    method: "POST",
    body: JSON.stringify({ title }),
  });
}

export function getBrief(briefId: string): Promise<Brief> {
  return requestJson<Brief>(`/api/brief/${briefId}`);
}

export function updateBrief(
  briefId: string,
  sections: BriefSection[],
  title?: string
): Promise<Brief> {
  return requestJson<Brief>(`/api/brief/${briefId}`, {
    method: "PUT",
    body: JSON.stringify({ title, sections }),
  });
}

export function getBriefPdfUrl(briefId: string): string {
  return `${API_BASE}/api/brief/${briefId}/pdf`;
}

export async function getHistory(): Promise<HistoryItem[]> {
  const res = await requestJson<{ items: HistoryItem[] }>("/api/history");
  return res.items;
}
