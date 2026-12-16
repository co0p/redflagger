import { ON_DEVICE_MODEL_NAME } from '../onDeviceConfig';
import { createOnDeviceAnalysisAdapter } from '../onDeviceAnalysis';
import type { OnDeviceRuntime, OnDeviceSession } from '../onDeviceRuntime.types';

const validPayload = {
  riskScore: 50,
  rating: 'high',
  overallConfidence: 0.8,
  flags: [
    {
      category: 'love-bombing',
      severity: 'high',
      confidence: 0.8,
      snippet: 'You are my soulmate',
      explanation: 'Early declarations of love can be a sign of love-bombing.',
    },
  ],
  source: 'rules',
  model: 'wrong-model',
};

const assistantResponse = (content: string) => ({
  messages: [
    { role: 'user', content: 'Message to analyze' },
    { role: 'assistant', content },
  ],
});

function fakeSession(responses: string[]) {
  const queue = [...responses];
  const sendMessage = jest.fn(async (_message: string) => {
    const content = queue.shift() ?? '';
    return assistantResponse(content);
  });
  const reset = jest.fn();
  const session: OnDeviceSession = { sendMessage, reset };
  return { session, sendMessage, reset };
}

function fakeRuntime(session: OnDeviceSession | null, available = true) {
  const loadSession = jest.fn(async () => {
    if (!session) throw new Error('download failed');
    return session;
  });
  const runtime: OnDeviceRuntime = {
    isAvailable: () => available,
    detail: 'Test model',
    loadSession,
  };
  return { runtime, loadSession };
}

describe('on-device analysis adapter', () => {
  test('sends the text, parses the JSON, and tags the result on-device', async () => {
    const { session, sendMessage, reset } = fakeSession([JSON.stringify(validPayload)]);
    const { runtime } = fakeRuntime(session);

    const result = await createOnDeviceAnalysisAdapter(runtime).analyze('You are my soulmate');

    expect(sendMessage).toHaveBeenCalledTimes(1);
    expect(sendMessage.mock.calls[0][0]).toContain('You are my soulmate');
    expect(reset).toHaveBeenCalled();
    expect(result.source).toBe('on-device');
    expect(result.model).toBe(ON_DEVICE_MODEL_NAME);
    expect(result.flags[0].category).toBe('love-bombing');
  });

  test('retries once with a corrective message after invalid output', async () => {
    const { session, sendMessage } = fakeSession(['not json', JSON.stringify(validPayload)]);
    const { runtime } = fakeRuntime(session);

    const result = await createOnDeviceAnalysisAdapter(runtime).analyze('You are my soulmate');

    expect(result.flags[0].category).toBe('love-bombing');
    expect(sendMessage).toHaveBeenCalledTimes(2);
    expect(sendMessage.mock.calls[1][0]).toMatch(/JSON/i);
  });

  test('throws a friendly error when the native runtime is unavailable', async () => {
    const { session } = fakeSession([]);
    const { runtime, loadSession } = fakeRuntime(session, false);

    await expect(
      createOnDeviceAnalysisAdapter(runtime).analyze('You are my soulmate'),
    ).rejects.toThrow(/development build/i);
    expect(loadSession).not.toHaveBeenCalled();
  });

  test('wraps session load failures', async () => {
    const { runtime } = fakeRuntime(null);

    await expect(
      createOnDeviceAnalysisAdapter(runtime).analyze('You are my soulmate'),
    ).rejects.toThrow(/Could not load the on-device model/);
  });

  test('fails cleanly when the retry is also invalid and resets the session', async () => {
    const { session, reset } = fakeSession(['nope', 'still nope']);
    const { runtime } = fakeRuntime(session);

    await expect(
      createOnDeviceAnalysisAdapter(runtime).analyze('You are my soulmate'),
    ).rejects.toThrow(/invalid response/i);
    expect(reset).toHaveBeenCalled();
  });

  test('serializes concurrent analyses so the session is never used in parallel', async () => {
    let releaseFirst: (() => void) | undefined;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    let calls = 0;
    const session: OnDeviceSession = {
      reset: jest.fn(),
      sendMessage: jest.fn(async () => {
        calls += 1;
        if (calls === 1) await firstGate;
        return assistantResponse(JSON.stringify(validPayload));
      }),
    };
    const { runtime } = fakeRuntime(session);
    const adapter = createOnDeviceAnalysisAdapter(runtime);

    const first = adapter.analyze('first text');
    const second = adapter.analyze('second text');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(session.sendMessage).toHaveBeenCalledTimes(1);
    releaseFirst?.();

    await Promise.all([first, second]);
    expect(session.sendMessage).toHaveBeenCalledTimes(2);
  });
});
