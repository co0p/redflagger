import { extractJsonObject } from '@/domain/extractJsonObject';
import { parseAnalysis } from '@/domain/parseAnalysis';
import type { AnalysisResult } from '@/domain/types';
import type { AnalysisPort } from '@/usecases/ports';

import { ON_DEVICE_MODEL_NAME } from './onDeviceConfig';
import { onDeviceRuntime as defaultRuntime } from './onDeviceRuntime';
import type {
  OnDeviceRuntime,
  OnDeviceSession,
  OnDeviceTurnMessage,
} from './onDeviceRuntime.types';

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function lastAssistantContent(messages: readonly OnDeviceTurnMessage[]): string {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message.role === 'assistant' && message.content) return message.content;
  }
  return messages[messages.length - 1]?.content ?? '';
}

function parseOnDeviceResponse(content: string): AnalysisResult {
  const parsed = parseAnalysis(extractJsonObject(content));
  return { ...parsed, source: 'on-device', model: ON_DEVICE_MODEL_NAME };
}

/**
 * Tier-2 adapter: runs the on-device LLM session, validates the JSON with the
 * shared contract guard, retries once on bad output, and serializes calls.
 */
export function createOnDeviceAnalysisAdapter(
  runtime: OnDeviceRuntime = defaultRuntime,
): AnalysisPort {
  let queue: Promise<unknown> = Promise.resolve();
  const runExclusive = <T,>(task: () => Promise<T>): Promise<T> => {
    const run = queue.then(task, task);
    queue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  };

  return {
    analyze(text: string): Promise<AnalysisResult> {
      return runExclusive(async () => {
        if (!runtime.isAvailable()) {
          throw new Error('On-device LLM requires a development build on iOS or Android.');
        }

        let session: OnDeviceSession;
        try {
          session = await runtime.loadSession();
        } catch (error) {
          throw new Error(`Could not load the on-device model: ${errorMessage(error)}`);
        }

        try {
          session.reset();
          const firstTurn = await session.sendMessage(`Message to analyze:\n\n${text}`);
          try {
            return parseOnDeviceResponse(lastAssistantContent(firstTurn.messages));
          } catch (firstError) {
            const retryTurn = await session.sendMessage(
              `Your previous response did not match the required JSON schema (${errorMessage(
                firstError,
              )}). Reply with ONLY the corrected JSON object.`,
            );
            try {
              return parseOnDeviceResponse(lastAssistantContent(retryTurn.messages));
            } catch (retryError) {
              throw new Error(
                `On-device analysis returned an invalid response: ${errorMessage(retryError)}`,
              );
            }
          }
        } finally {
          session.reset();
        }
      });
    },
  };
}
