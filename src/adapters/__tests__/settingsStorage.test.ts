import AsyncStorage from '@react-native-async-storage/async-storage';

import { createSettingsStorageAdapter } from '../settingsStorage';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(),
    setItem: jest.fn(),
  },
}));

const mockedGetItem = AsyncStorage.getItem as jest.Mock;
const mockedSetItem = AsyncStorage.setItem as jest.Mock;

describe('settings storage adapter', () => {
  beforeEach(() => {
    mockedGetItem.mockReset();
    mockedSetItem.mockReset();
  });

  test('saves settings as JSON under the storage key', async () => {
    mockedSetItem.mockResolvedValue(undefined);
    const settings = {
      remoteApiUrl: 'http://localhost:8088',
      remoteEnabled: true,
      onDeviceEnabled: true,
      remoteToken: 'secret',
    };

    await createSettingsStorageAdapter().save(settings);

    expect(mockedSetItem).toHaveBeenCalledWith(
      'redflagger.settings.v1',
      JSON.stringify(settings),
    );
  });

  test('loads saved settings', async () => {
    const settings = {
      remoteApiUrl: 'http://example.test:9000',
      remoteEnabled: true,
      onDeviceEnabled: true,
      remoteToken: 'secret',
    };
    mockedGetItem.mockResolvedValue(JSON.stringify(settings));

    await expect(createSettingsStorageAdapter().load()).resolves.toEqual(settings);
  });

  test('loads legacy stored payloads without onDeviceEnabled/remoteToken as defaults', async () => {
    mockedGetItem.mockResolvedValue(
      JSON.stringify({ remoteApiUrl: 'http://example.test:9000', remoteEnabled: true }),
    );

    await expect(createSettingsStorageAdapter().load()).resolves.toEqual({
      remoteApiUrl: 'http://example.test:9000',
      remoteEnabled: true,
      onDeviceEnabled: false,
      remoteToken: '',
    });
  });

  test('returns null when nothing is stored', async () => {
    mockedGetItem.mockResolvedValue(null);

    await expect(createSettingsStorageAdapter().load()).resolves.toBeNull();
  });

  test.each([
    ['corrupt JSON', '{broken'],
    ['missing fields', JSON.stringify({ remoteApiUrl: 'http://example.test' })],
    ['wrong types', JSON.stringify({ remoteApiUrl: 42, remoteEnabled: 'yes' })],
  ])('returns null for %s', async (_name, value) => {
    mockedGetItem.mockResolvedValue(value);

    await expect(createSettingsStorageAdapter().load()).resolves.toBeNull();
  });
});
