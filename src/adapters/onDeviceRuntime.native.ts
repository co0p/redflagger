import { ON_DEVICE_MODEL_LABEL, ON_DEVICE_SYSTEM_PROMPT } from './onDeviceConfig';
import type { OnDeviceRuntime, OnDeviceSession } from './onDeviceRuntime.types';

type ExecutorchModule = typeof import('react-native-executorch');

/** Lazily required so Expo Go / web never evaluate the native module at startup. */
function loadExecutorch(): ExecutorchModule {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('react-native-executorch') as ExecutorchModule;
}

let availability: boolean | null = null;
let sessionPromise: Promise<OnDeviceSession> | null = null;

/**
 * Native (iOS/Android) runtime backed by react-native-executorch:1.0.0 and
 * Qwen2.5 1.5B Instruct. Requires a development build (not Expo Go).
 */
export const onDeviceRuntime: OnDeviceRuntime = {
  detail: ON_DEVICE_MODEL_LABEL,
  isAvailable: () => {
    if (availability === null) {
      try {
        const mod = loadExecutorch();
        availability = Boolean(mod.models?.llm?.QWEN2_5_1_5B);
      } catch {
        availability = false;
      }
    }
    return availability;
  },
  async loadSession() {
    if (!sessionPromise) {
      sessionPromise = (async () => {
        const { createLLMChatSession, download, models, setTelemetryEnabled } =
          loadExecutorch();
        setTelemetryEnabled(false);
        const model = await download(models.llm.QWEN2_5_1_5B.DEFAULT);
        const session = await createLLMChatSession(model, {
          initialMessages: [{ role: 'system', content: ON_DEVICE_SYSTEM_PROMPT }],
          generationConfig: { temperature: 0.2, maxNewTokens: 700 },
        });
        return session as unknown as OnDeviceSession;
      })().catch((error: unknown) => {
        sessionPromise = null;
        throw error;
      });
    }
    return sessionPromise;
  },
};
