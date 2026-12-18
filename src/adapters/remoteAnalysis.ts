import { parseAnalysis } from '@/domain/parseAnalysis';
import type { AnalysisResult } from '@/domain/types';
import type { AnalysisPort } from '@/usecases/ports';

/** 3B CPU inference takes ~50 s; allow 2 minutes for a remote deep scan. */
export const REMOTE_ANALYZE_TIMEOUT_MS = 120_000;

export interface RemoteAnalysisOptions {
  token?: string;
  timeoutMs?: number;
}

/** Tier-3 adapter: POST {text} to `${baseUrl}/analyze` and validate the response. */
export function createRemoteAnalysisAdapter(
  baseUrl: string,
  options: RemoteAnalysisOptions = {},
): AnalysisPort {
  const { token = '', timeoutMs = REMOTE_ANALYZE_TIMEOUT_MS } = options;
  return {
    async analyze(text: string): Promise<AnalysisResult> {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/analyze`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ text }),
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(`Remote analysis failed (HTTP ${response.status}).`);
        }
        let body: unknown;
        try {
          body = await response.json();
        } catch {
          throw new Error('Remote analysis returned invalid JSON.');
        }
        const parsed = parseAnalysis(body);
        return { ...parsed, source: 'remote' };
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
          throw new Error('Remote analysis timed out. Check the server URL and try again.');
        }
        if (error instanceof TypeError) {
          throw new Error(
            'Remote analysis is unavailable. Check the server URL and try again.',
          );
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
