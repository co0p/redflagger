import { act, fireEvent, render, screen } from '@testing-library/react-native';

import type { AnalysisResult } from '@/domain/types';

import HomeScreen from '../index';

let mockResolveAnalysis: ((value: AnalysisResult) => void) | undefined;

jest.mock('expo-clipboard', () => ({
  getStringAsync: jest.fn().mockResolvedValue(''),
  isPasteButtonAvailable: false,
  ClipboardPasteButton: () => null,
}));

jest.mock('@/adapters/remoteHealth', () => ({
  createRemoteHealthAdapter: () => ({
    check: jest.fn().mockResolvedValue({ ok: false, mode: 'unknown', model: 'unknown' }),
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

jest.mock('@/adapters/ruleAnalysis', () => ({
  createRuleAnalysisAdapter: () => ({
    analyze: jest.fn(
      () =>
        new Promise<AnalysisResult>((resolve) => {
          mockResolveAnalysis = resolve;
        }),
    ),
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

describe('HomeScreen analyzing state', () => {
  test('shows a loading indicator while analysis is pending, then the result', async () => {
    await render(<HomeScreen />);

    await fireEvent.changeText(screen.getByTestId('message-input'), "You're my soulmate");
    // Do not await yet: press resolves only when the pending analysis settles.
    const pressPromise = fireEvent.press(screen.getByTestId('analyze-button'));

    expect(await screen.findByTestId('analysis-loading')).toBeTruthy();
    expect(screen.getByTestId('analyze-spinner')).toBeTruthy();
    expect(screen.queryByTestId('results-section')).toBeNull();

    await act(async () => {
      mockResolveAnalysis?.({
        riskScore: 50,
        rating: 'high',
        overallConfidence: 0.75,
        flags: [
          {
            category: 'love-bombing',
            severity: 'high',
            confidence: 0.75,
            snippet: "You're my soulmate",
            explanation: 'Early declarations of love can be a sign of love-bombing.',
          },
        ],
        source: 'rules',
      });
    });
    await pressPromise;

    expect(await screen.findByTestId('results-section')).toBeTruthy();
    expect(screen.queryByTestId('analysis-loading')).toBeNull();
    expect(screen.queryByTestId('analyze-spinner')).toBeNull();
  });
});
