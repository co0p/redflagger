import { createRemoteAnalysisAdapter } from '../remoteAnalysis';

const remoteResult = {
  riskScore: 50,
  rating: 'high',
  overallConfidence: 0.9,
  flags: [
    {
      category: 'love-bombing',
      severity: 'high',
      confidence: 0.9,
      snippet: 'You are my soulmate',
      explanation: 'Early declarations of love can be a sign of love-bombing.',
    },
  ],
  source: 'remote',
  model: 'qwen2.5-3b-instruct',
};

describe('remote analysis adapter', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  test('POSTs the text to /analyze and returns the validated result', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => remoteResult,
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const result = await createRemoteAnalysisAdapter('http://example.test:8088/').analyze(
      'You are my soulmate',
    );

    expect(fetchMock).toHaveBeenCalledWith(
      'http://example.test:8088/analyze',
      expect.objectContaining({
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: 'You are my soulmate' }),
        signal: expect.anything(),
      }),
    );
    expect(result).toEqual(remoteResult);
  });

  test('sends a bearer token when provided', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => remoteResult,
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await createRemoteAnalysisAdapter('http://example.test', { token: 'secret' }).analyze('text');

    expect(fetchMock).toHaveBeenCalledWith(
      'http://example.test/analyze',
      expect.objectContaining({
        headers: {
          'content-type': 'application/json',
          Authorization: 'Bearer secret',
        },
      }),
    );
  });

  test('forces source to remote even if the server payload claims otherwise', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ...remoteResult, source: 'rules' }),
    }) as unknown as typeof fetch;

    const result = await createRemoteAnalysisAdapter('http://example.test').analyze('text');

    expect(result.source).toBe('remote');
  });

  test('throws a clear error on an HTTP failure', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({}),
    }) as unknown as typeof fetch;

    await expect(createRemoteAnalysisAdapter('http://example.test').analyze('text')).rejects.toThrow(
      /HTTP 503/,
    );
  });

  test('rejects an invalid contract response', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ nope: true }),
    }) as unknown as typeof fetch;

    await expect(createRemoteAnalysisAdapter('http://example.test').analyze('text')).rejects.toThrow(
      /Invalid analysis response/,
    );
  });

  test('maps network failures to a friendly unavailable message', async () => {
    globalThis.fetch = jest
      .fn()
      .mockRejectedValue(new TypeError('Failed to fetch')) as unknown as typeof fetch;

    await expect(createRemoteAnalysisAdapter('http://example.test').analyze('text')).rejects.toThrow(
      /Remote analysis is unavailable/i,
    );
  });

  test('times out slow requests with a friendly message', async () => {
    globalThis.fetch = jest.fn(
      (_url: string, options?: { signal?: AbortSignal }) =>
        new Promise<never>((_resolve, reject) => {
          options?.signal?.addEventListener('abort', () => {
            const error = new Error('Aborted');
            error.name = 'AbortError';
            reject(error);
          });
        }),
    ) as unknown as typeof fetch;

    await expect(
      createRemoteAnalysisAdapter('http://example.test', { timeoutMs: 10 }).analyze('text'),
    ).rejects.toThrow(/timed out/i);
  });
});
