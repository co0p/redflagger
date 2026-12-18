import { createRemoteHealthAdapter } from '../remoteHealth';

describe('remote health adapter', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  test('calls /health and parses mode and model', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ status: 'ok', mode: 'llm', model: 'qwen2.5-3b-instruct' }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const health = await createRemoteHealthAdapter('http://example.test:8088/').check();

    expect(fetchMock).toHaveBeenCalledWith(
      'http://example.test:8088/health',
      expect.objectContaining({ signal: expect.anything() }),
    );
    expect(health).toEqual({
      ok: true,
      mode: 'llm',
      model: 'qwen2.5-3b-instruct',
      status: 200,
    });
  });

  test('sends a bearer token when provided', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ status: 'ok', mode: 'llm', model: 'qwen2.5-3b-instruct' }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await createRemoteHealthAdapter('http://example.test', { token: 'secret' }).check();

    expect(fetchMock).toHaveBeenCalledWith(
      'http://example.test/health',
      expect.objectContaining({ headers: { Authorization: 'Bearer secret' } }),
    );
  });

  test('returns ok false with the HTTP status for a non-ok response', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({}),
    }) as unknown as typeof fetch;

    const health = await createRemoteHealthAdapter('http://example.test').check();

    expect(health).toEqual({ ok: false, mode: 'unknown', model: 'unknown', status: 401 });
  });
});
