import type { AppSettings } from '@/domain/types';

import type { SettingsStoragePort } from './ports';

export const DEFAULT_REMOTE_API_URL =
  process.env.EXPO_PUBLIC_REMOTE_API_URL ?? 'http://localhost:8088';

export const DEFAULT_SETTINGS: AppSettings = {
  remoteApiUrl: DEFAULT_REMOTE_API_URL,
  remoteEnabled: true,
  onDeviceEnabled: true,
  remoteToken: '',
};

export interface SettingsDeps {
  storage: SettingsStoragePort;
}

export function normalizeApiUrl(value: string): string {
  return value.trim().replace(/\/+$/, '');
}

/** Loads settings, falling back to defaults when missing, corrupt, or unreadable. */
export async function getSettings({ storage }: SettingsDeps): Promise<AppSettings> {
  try {
    const stored = await storage.load();
    if (!stored) return DEFAULT_SETTINGS;
    const remoteApiUrl = normalizeApiUrl(stored.remoteApiUrl) || DEFAULT_SETTINGS.remoteApiUrl;
    return {
      remoteApiUrl,
      remoteEnabled: stored.remoteEnabled,
      onDeviceEnabled: stored.onDeviceEnabled === true,
      remoteToken: typeof stored.remoteToken === 'string' ? stored.remoteToken.trim() : '',
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** Validates and persists settings, returning the normalized values. */
export async function saveSettings(
  settings: AppSettings,
  { storage }: SettingsDeps,
): Promise<AppSettings> {
  const remoteApiUrl = normalizeApiUrl(settings.remoteApiUrl);
  const isValidUrl =
    /^https?:\/\/\S+$/i.test(remoteApiUrl) || /^\/\S*$/.test(remoteApiUrl);
  if (!isValidUrl) {
    throw new Error('Enter a valid API URL starting with http:// or https://.');
  }
  const next: AppSettings = {
    remoteApiUrl,
    remoteEnabled: settings.remoteEnabled,
    onDeviceEnabled: settings.onDeviceEnabled === true,
    remoteToken: settings.remoteToken.trim(),
  };
  await storage.save(next);
  return next;
}
