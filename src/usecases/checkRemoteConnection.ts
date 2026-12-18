import type { RemoteHealthPort } from './ports';

export type ConnectionCheckResult =
  | { ok: true; kind: 'connected'; detail: string }
  | { ok: false; kind: 'unauthorized' }
  | { ok: false; kind: 'http'; status: number }
  | { ok: false; kind: 'unreachable' };

export interface CheckRemoteConnectionDeps {
  remoteHealth: RemoteHealthPort;
}

/** Use case: check remote server reachability/auth and report a structured result. */
export async function checkRemoteConnection({
  remoteHealth,
}: CheckRemoteConnectionDeps): Promise<ConnectionCheckResult> {
  try {
    const health = await remoteHealth.check();
    if (health.ok) {
      return {
        ok: true,
        kind: 'connected',
        detail: health.model !== 'unknown' ? health.model : health.mode,
      };
    }
    if (health.status === 401) {
      return { ok: false, kind: 'unauthorized' };
    }
    return { ok: false, kind: 'http', status: health.status };
  } catch {
    return { ok: false, kind: 'unreachable' };
  }
}
