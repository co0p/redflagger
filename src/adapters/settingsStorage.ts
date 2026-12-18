import AsyncStorage from '@react-native-async-storage/async-storage';

import type { AppSettings } from '@/domain/types';
import type { SettingsStoragePort } from '@/usecases/ports';

const STORAGE_KEY = 'redflagger.settings.v1';

/** Persists non-sensitive settings (API URL + toggle) via AsyncStorage. */
export function createSettingsStorageAdapter(): SettingsStoragePort {
  return {
    async load(): Promise<AppSettings | null> {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      try {
        const parsed: unknown = JSON.parse(raw);
        if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
          const value = parsed as Record<string, unknown>;
          if (
            typeof value.remoteApiUrl === 'string' &&
            typeof value.remoteEnabled === 'boolean'
          ) {
            return {
              remoteApiUrl: value.remoteApiUrl,
              remoteEnabled: value.remoteEnabled,
              onDeviceEnabled: value.onDeviceEnabled === true,
              remoteToken: typeof value.remoteToken === 'string' ? value.remoteToken : '',
            };
          }
        }
      } catch {
        // Corrupt value — treat as unset and fall back to defaults.
      }
      return null;
    },
    async save(settings: AppSettings): Promise<void> {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    },
  };
}
