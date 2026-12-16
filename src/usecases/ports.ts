import type { AnalysisResult } from '@/domain/types';

/** Port implemented by every detection tier (rules, on-device LLM, remote LLM). */
export interface AnalysisPort {
  analyze(text: string): Promise<AnalysisResult>;
}

/** Port for reading text from the device clipboard. */
export interface ClipboardPort {
  readText(): Promise<string>;
}
