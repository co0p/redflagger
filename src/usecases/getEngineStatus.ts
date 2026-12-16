import type { EngineStatus } from '@/domain/types';

import type { RemoteHealthPort } from './ports';

/** How often the Home screen refreshes engine connectivity in the background. */
export const ENGINE_STATUS_POLL_INTERVAL_MS = 1000;

export interface OnDeviceStatusInput {
  available: boolean;
  detail?: string;
}

export interface GetEngineStatusesDeps {
  remoteHealth: RemoteHealthPort;
  onDevice?: OnDeviceStatusInput;
}

/**
 * Use case: report all detection engines and whether they are connected.
 * - local rules: always connected (offline Tier 1)
 * - remote LLM: connected when GET /health says ok, with the model as detail
 * - on-device LLM: not connected yet (wired in a later phase)
 */
export async function getEngineStatuses(
  deps: GetEngineStatusesDeps,
): Promise<EngineStatus[]> {
  let remote: EngineStatus = { engine: 'remote', connected: false, detail: 'Offline' };
  try {
    const health = await deps.remoteHealth.check();
    if (health.ok) {
      remote = {
        engine: 'remote',
        connected: true,
        detail: health.model && health.model !== 'unknown' ? health.model : health.mode,
      };
    }
  } catch {
    // Unreachable backend — keep the offline status.
  }

  const onDevice: EngineStatus = deps.onDevice
    ? {
        engine: 'on-device',
        connected: deps.onDevice.available,
        detail: deps.onDevice.available
          ? deps.onDevice.detail ?? 'Available'
          : deps.onDevice.detail ?? 'Unavailable',
      }
    : { engine: 'on-device', connected: false, detail: 'Not connected' };

  return [{ engine: 'rules', connected: true, detail: 'Always on' }, remote, onDevice];
}
