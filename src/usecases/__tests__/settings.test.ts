import type { AppSettings } from '@/domain/types';

import type { SettingsStoragePort } from '../ports';
import {
  DEFAULT_REMOTE_API_URL,
  DEFAULT_SETTINGS,
  getSettings,
  saveSettings,
} from '../settings';

const storageWith = (stored: AppSettings | null) => {
  const load = jest.fn().mockResolvedValue(stored);
  const save = jest.fn().mockResolvedValue(undefined);
  return { load, save } as SettingsStoragePort & { load: jest.Mock; save: jest.Mock };
};

describe('getSettings', () => {
  test('returns defaults when nothing is stored', async () => {
    await expect(getSettings({ storage: storageWith(null) })).resolves.toEqual(DEFAULT_SETTINGS);
  });

  test('returns stored settings with the URL normalized', async () => {
    const storage = storageWith({
      remoteApiUrl: 'http://example.test:9000/',
      remoteEnabled: true,
    });

    await expect(getSettings({ storage })).resolves.toEqual({
      remoteApiUrl: 'http://example.test:9000',
      remoteEnabled: true,
    });
  });

  test('falls back to the default URL when the stored URL is blank', async () => {
    await expect(
      getSettings({ storage: storageWith({ remoteApiUrl: '   ', remoteEnabled: true }) }),
    ).resolves.toEqual({ remoteApiUrl: DEFAULT_REMOTE_API_URL, remoteEnabled: true });
  });

  test('falls back to defaults when storage throws', async () => {
    const storage = storageWith(null);
    storage.load.mockRejectedValue(new Error('storage broken'));

    await expect(getSettings({ storage })).resolves.toEqual(DEFAULT_SETTINGS);
  });
});

describe('saveSettings', () => {
  test('trims and normalizes trailing slashes before saving', async () => {
    const storage = storageWith(null);

    const saved = await saveSettings(
      { remoteApiUrl: '  https://api.example.test/redflagger/  ', remoteEnabled: true },
      { storage },
    );

    expect(saved).toEqual({
      remoteApiUrl: 'https://api.example.test/redflagger',
      remoteEnabled: true,
    });
    expect(storage.save).toHaveBeenCalledWith(saved);
  });

  test('allows a relative /api path for the Docker web build', async () => {
    const storage = storageWith(null);

    await expect(
      saveSettings({ remoteApiUrl: ' /api/ ', remoteEnabled: true }, { storage }),
    ).resolves.toEqual({ remoteApiUrl: '/api', remoteEnabled: true });
  });

  test.each(['not a url', 'ftp://example.test', ''])('rejects invalid URL "%s" without saving', async (url) => {
    const storage = storageWith(null);

    await expect(
      saveSettings({ remoteApiUrl: url, remoteEnabled: true }, { storage }),
    ).rejects.toThrow(/valid API URL/i);
    expect(storage.save).not.toHaveBeenCalled();
  });
});
