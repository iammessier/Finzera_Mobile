import { api } from './client';

export type QuotaInfo = { plan: string; used: number; limit: number | null };

export type AskResponse = {
  success: boolean;
  /** Result rows. Usually an array of plain objects. */
  data: unknown;
  sql?: string;
  explanation?: string;
  suggestions?: string[];
  metadata?: {
    cacheHit?: boolean;
    cacheType?: string;
    latencyMs?: number;
    fallbackUsed?: boolean;
    tokenCount?: number;
    quota?: QuotaInfo;
  };
};

export async function askNl2sql(query: string) {
  return api<AskResponse>('/nl2sql/query', {
    method: 'POST',
    body: JSON.stringify({ query }),
  });
}

export type AskHistoryItem = {
  traceId: string;
  naturalQuery: string;
  generatedSql?: string | null;
  executionSuccess?: boolean | null;
  latencyMs?: number | null;
  cacheHit?: boolean | null;
  cacheType?: string | null;
  fallbackUsed?: boolean | null;
  errorMessage?: string | null;
  createdAt: string;
};

export async function getAskHistory(limit = 20, offset = 0) {
  return api<{
    success: boolean;
    data: AskHistoryItem[];
    pagination: { limit: number; offset: number; count: number };
  }>(`/nl2sql/history?limit=${limit}&offset=${offset}`);
}

export async function sendAskFeedback(input: {
  traceId: string;
  helpful: boolean;
  correction?: string;
}) {
  return api<{ success?: boolean; message?: string }>('/nl2sql/feedback', {
    method: 'POST',
    body: JSON.stringify({
      ...input,
      feedbackType: input.correction ? 'correction' : input.helpful ? 'thumbs_up' : 'thumbs_down',
    }),
  });
}

/** Rows from an Ask answer, or null when the data isn't a list of objects. */
export function toRows(data: unknown): Record<string, unknown>[] | null {
  if (!Array.isArray(data)) return null;
  if (!data.every((r) => r !== null && typeof r === 'object' && !Array.isArray(r))) return null;
  return data as Record<string, unknown>[];
}
