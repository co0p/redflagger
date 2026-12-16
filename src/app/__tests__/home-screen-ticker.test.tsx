import { render, screen, waitFor } from '@testing-library/react-native';

import HomeScreen from '../index';

const mockCheck = jest.fn();

jest.mock('expo-clipboard', () => ({
  getStringAsync: jest.fn().mockResolvedValue(''),
  isPasteButtonAvailable: false,
  ClipboardPasteButton: () => null,
}));

jest.mock('@/adapters/remoteHealth', () => ({
  createRemoteHealthAdapter: () => ({
    check: (...args: unknown[]) => mockCheck(...args),
  }),
}));

jest.mock('@/adapters/onDeviceRuntime', () => ({
  onDeviceRuntime: {
    isAvailable: () => false,
    detail: 'Dev build only',
    loadSession: jest.fn(),
  },
}));

jest.mock('@/adapters/settingsStorage', () => ({
  createSettingsStorageAdapter: () => ({
    load: jest.fn().mockResolvedValue({
      remoteApiUrl: 'http://localhost:8088',
      remoteEnabled: false,
      onDeviceEnabled: false,
    }),
    save: jest.fn().mockResolvedValue(undefined),
  }),
}));

jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  return {
    Link: ({ children }: { children?: unknown }) =>
      React.createElement(Text, null, children),
  };
});

describe('HomeScreen engine-status ticker', () => {
  beforeEach(() => {
    mockCheck.mockReset();
  });

  test('refreshes connected engine details about every second without user action', async () => {
    mockCheck
      .mockResolvedValueOnce({ ok: true, mode: 'llm', model: 'qwen2.5-3b-instruct' })
      .mockResolvedValue({ ok: true, mode: 'llm', model: 'qwen2.5-7b-instruct' });

    await render(<HomeScreen />);

    expect(await screen.findByTestId('engine-status-detail-remote')).toHaveTextContent(
      'qwen2.5-3b-instruct',
    );

    await waitFor(
      () => {
        expect(screen.getByTestId('engine-status-detail-remote')).toHaveTextContent(
          'qwen2.5-7b-instruct',
        );
      },
      { timeout: 2500 },
    );
    expect(mockCheck.mock.calls.length).toBeGreaterThanOrEqual(2);
  });
});
