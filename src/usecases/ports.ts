import type { AnalysisResult, AppSettings } from '@/domain/types';

/** Port implemented by every detection tier (rules, on-device LLM, remote LLM). */
export interface AnalysisPort {
  analyze(text: string): Promise<AnalysisResult>;
}

/** Port for reading text from the device clipboard. */
export interface ClipboardPort {
  readText(): Promise<string>;
}

export interface RemoteHealth {
  ok: boolean;
  mode: string;
  model: string;
  /** HTTP status (0 when unreachable). */
  status: number;
}

/** Port for checking whether the Tier-3 backend is reachable. */
export interface RemoteHealthPort {
  check(): Promise<RemoteHealth>;
}

/** Port for persisting app settings (remote API URL + remote enabled flag). */
export interface SettingsStoragePort {
  load(): Promise<AppSettings | null>;
  save(settings: AppSettings): Promise<void>;
}
