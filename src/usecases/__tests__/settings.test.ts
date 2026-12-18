import { DEFAULT_REMOTE_API_URL } from '@/config';
import type { AppSettings } from '@/domain/types';

import type { SettingsStoragePort } from '../ports';
import { DEFAULT_SETTINGS, getSettings, saveSettings } from '../settings';

const storageWith = (stored: AppSettings | null) => {
  const load = jest.fn().mockResolvedValue(stored);
  const save = jest.fn().mockResolvedValue(undefined);
  return { load, save } as SettingsStoragePort & { load: jest.Mock; save: jest.Mock };
};

describe('DEFAULT_SETTINGS', () => {
  test('enables both optional tiers by default and has no token', () => {
    expect(DEFAULT_SETTINGS).toEqual({
      remoteApiUrl: DEFAULT_REMOTE_API_URL,
      remoteEnabled: true,
      onDeviceEnabled: true,
      remoteToken: '',
    });
  });
});

describe('getSettings', () => {
  test('returns defaults when nothing is stored', async () => {
    await expect(getSettings({ storage: storageWith(null) })).resolves.toEqual(DEFAULT_SETTINGS);
  });

  test('returns stored settings with the URL and token normalized', async () => {
    const storage = storageWith({
      remoteApiUrl: 'http://example.test:9000/',
      remoteEnabled: true,
      onDeviceEnabled: true,
      remoteToken: '  secret  ',
    });

    await expect(getSettings({ storage })).resolves.toEqual({
      remoteApiUrl: 'http://example.test:9000',
      remoteEnabled: true,
      onDeviceEnabled: true,
      remoteToken: 'secret',
    });
  });

  test('treats a legacy payload without remoteToken as empty', async () => {
    const legacy = {
      remoteApiUrl: 'http://example.test:9000',
      remoteEnabled: true,
      onDeviceEnabled: true,
    } as unknown as AppSettings;

    await expect(getSettings({ storage: storageWith(legacy) })).resolves.toEqual({
      remoteApiUrl: 'http://example.test:9000',
      remoteEnabled: true,
      onDeviceEnabled: true,
      remoteToken: '',
    });
  });

  test('falls back to the default URL when the stored URL is blank', async () => {
    await expect(
      getSettings({
        storage: storageWith({
          remoteApiUrl: '   ',
          remoteEnabled: true,
          onDeviceEnabled: true,
          remoteToken: 'secret',
        }),
      }),
    ).resolves.toEqual({
      remoteApiUrl: DEFAULT_REMOTE_API_URL,
      remoteEnabled: true,
      onDeviceEnabled: true,
      remoteToken: 'secret',
    });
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
      {
        remoteApiUrl: '  https://api.example.test/redflagger/  ',
        remoteEnabled: true,
        onDeviceEnabled: true,
        remoteToken: '  secret  ',
      },
      { storage },
    );

    expect(saved).toEqual({
      remoteApiUrl: 'https://api.example.test/redflagger',
      remoteEnabled: true,
      onDeviceEnabled: true,
      remoteToken: 'secret',
    });
    expect(storage.save).toHaveBeenCalledWith(saved);
  });

  test('allows a relative /api path for the Docker web build', async () => {
    const storage = storageWith(null);

    await expect(
      saveSettings(
        {
          remoteApiUrl: ' /api/ ',
          remoteEnabled: true,
          onDeviceEnabled: false,
          remoteToken: '',
        },
        { storage },
      ),
    ).resolves.toEqual({
      remoteApiUrl: '/api',
      remoteEnabled: true,
      onDeviceEnabled: false,
      remoteToken: '',
    });
  });

  test.each(['not a url', 'ftp://example.test', ''])(
    'rejects invalid URL "%s" without saving',
    async (url) => {
      const storage = storageWith(null);

      await expect(
        saveSettings(
          { remoteApiUrl: url, remoteEnabled: true, onDeviceEnabled: false, remoteToken: '' },
          { storage },
        ),
      ).rejects.toThrow(/valid API URL/i);
      expect(storage.save).not.toHaveBeenCalled();
    },
  );
});
