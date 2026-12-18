import type { RemoteHealth, RemoteHealthPort } from '../ports';
import { getEngineStatuses } from '../getEngineStatus';

const port = (impl: () => Promise<RemoteHealth>): RemoteHealthPort => ({ check: jest.fn(impl) });

describe('getEngineStatuses use case', () => {
  test('always reports local rules connected and on-device not connected yet', async () => {
    const statuses = await getEngineStatuses({
      remoteHealth: port(async () => ({ ok: false, mode: 'unknown', model: 'unknown', status: 0 })),
    });

    expect(statuses.map((status) => status.engine)).toEqual(['rules', 'remote', 'on-device']);
    expect(statuses[0]).toMatchObject({ engine: 'rules', connected: true });
    expect(statuses[0].detail.length).toBeGreaterThan(0);
    expect(statuses[2]).toMatchObject({ engine: 'on-device', connected: false });
    expect(statuses[2].detail.length).toBeGreaterThan(0);
  });

  test('reports the remote LLM connected with the model detail when healthy', async () => {
    const statuses = await getEngineStatuses({
      remoteHealth: port(async () => ({
        ok: true,
        mode: 'llm',
        model: 'qwen2.5-3b-instruct',
        status: 200,
      })),
    });

    const remote = statuses.find((status) => status.engine === 'remote');
    expect(remote).toEqual({
      engine: 'remote',
      connected: true,
      detail: 'qwen2.5-3b-instruct',
    });
  });

  test('reports the remote LLM offline when the health check throws', async () => {
    const statuses = await getEngineStatuses({
      remoteHealth: port(async () => {
        throw new Error('connection refused');
      }),
    });

    const remote = statuses.find((status) => status.engine === 'remote');
    expect(remote).toEqual({ engine: 'remote', connected: false, detail: 'Offline' });
  });

  test('reports the remote LLM offline when health is not ok', async () => {
    const statuses = await getEngineStatuses({
      remoteHealth: port(async () => ({ ok: false, mode: 'llm', model: 'qwen2.5-3b-instruct', status: 401 })),
    });

    const remote = statuses.find((status) => status.engine === 'remote');
    expect(remote).toEqual({ engine: 'remote', connected: false, detail: 'Offline' });
  });

  test('reports on-device connected with detail when the native runtime is available', async () => {
    const statuses = await getEngineStatuses({
      remoteHealth: port(async () => ({ ok: false, mode: 'unknown', model: 'unknown', status: 0 })),
      onDevice: { available: true, detail: 'Qwen2.5 1.5B' },
    });

    expect(statuses.find((status) => status.engine === 'on-device')).toEqual({
      engine: 'on-device',
      connected: true,
      detail: 'Qwen2.5 1.5B',
    });
  });

  test('reports on-device unavailable with its detail when the runtime is missing', async () => {
    const statuses = await getEngineStatuses({
      remoteHealth: port(async () => ({ ok: false, mode: 'unknown', model: 'unknown', status: 0 })),
      onDevice: { available: false, detail: 'Dev build only' },
    });

    expect(statuses.find((status) => status.engine === 'on-device')).toEqual({
      engine: 'on-device',
      connected: false,
      detail: 'Dev build only',
    });
  });
});
