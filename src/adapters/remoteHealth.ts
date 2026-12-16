import type { RemoteHealth, RemoteHealthPort } from '@/usecases/ports';
import { DEFAULT_REMOTE_API_URL } from '@/usecases/settings';

const HEALTH_TIMEOUT_MS = 2500;

/** Checks GET /health on the Tier-3 backend to report connectivity. */
export function createRemoteHealthAdapter(
  baseUrl: string = DEFAULT_REMOTE_API_URL,
  timeoutMs: number = HEALTH_TIMEOUT_MS,
): RemoteHealthPort {
  return {
    async check(): Promise<RemoteHealth> {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/health`, {
          signal: controller.signal,
        });
        if (!response.ok) {
          return { ok: false, mode: 'unknown', model: 'unknown' };
        }
        const body = (await response.json()) as {
          status?: string;
          mode?: string;
          model?: string;
        };
        return {
          ok: body.status === 'ok',
          mode: body.mode ?? 'unknown',
          model: body.model ?? 'unknown',
        };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
