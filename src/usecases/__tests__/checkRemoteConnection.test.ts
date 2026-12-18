import type { RemoteHealth, RemoteHealthPort } from '../ports';
import { checkRemoteConnection } from '../checkRemoteConnection';

const port = (impl: () => Promise<RemoteHealth>): RemoteHealthPort => ({ check: jest.fn(impl) });

describe('checkRemoteConnection use case', () => {
  test('reports a connected server with the model detail', async () => {
    const result = await checkRemoteConnection({
      remoteHealth: port(async () => ({
        ok: true,
        mode: 'llm',
        model: 'qwen2.5-3b-instruct',
        status: 200,
      })),
    });

    expect(result).toEqual({
      ok: true,
      kind: 'connected',
      detail: 'qwen2.5-3b-instruct',
    });
  });

  test('falls back to the mode when the server reports an unknown model', async () => {
    const result = await checkRemoteConnection({
      remoteHealth: port(async () => ({ ok: true, mode: 'mock', model: 'unknown', status: 200 })),
    });

    expect(result).toEqual({ ok: true, kind: 'connected', detail: 'mock' });
  });

  test('reports an unauthorized response for HTTP 401', async () => {
    const result = await checkRemoteConnection({
      remoteHealth: port(async () => ({ ok: false, mode: 'unknown', model: 'unknown', status: 401 })),
    });

    expect(result).toEqual({ ok: false, kind: 'unauthorized' });
  });

  test('reports other HTTP failures with their status', async () => {
    const result = await checkRemoteConnection({
      remoteHealth: port(async () => ({ ok: false, mode: 'unknown', model: 'unknown', status: 503 })),
    });

    expect(result).toEqual({ ok: false, kind: 'http', status: 503 });
  });

  test('reports an unreachable server when the check throws', async () => {
    const result = await checkRemoteConnection({
      remoteHealth: port(async () => {
        throw new Error('connection refused');
      }),
    });

    expect(result).toEqual({ ok: false, kind: 'unreachable' });
  });
});
