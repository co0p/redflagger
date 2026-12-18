import type { RemoteHealth, RemoteHealthPort } from '@/usecases/ports';
import { DEFAULT_REMOTE_API_URL } from '@/usecases/settings';

const HEALTH_TIMEOUT_MS = 2500;

export interface RemoteHealthOptions {
  token?: string;
  timeoutMs?: number;
}

/** Checks GET /health on the Tier-3 backend to report connectivity. */
export function createRemoteHealthAdapter(
  baseUrl: string = DEFAULT_REMOTE_API_URL,
  options: RemoteHealthOptions = {},
): RemoteHealthPort {
  const { token = '', timeoutMs = HEALTH_TIMEOUT_MS } = options;
  return {
    async check(): Promise<RemoteHealth> {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/health`, {
          signal: controller.signal,
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        if (!response.ok) {
          return {
            ok: false,
            mode: 'unknown',
            model: 'unknown',
            status: response.status,
          };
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
          status: response.status,
        };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
