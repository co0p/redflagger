import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';

import HomeScreen from '../index';

let mockStoredSettings = {
  remoteApiUrl: 'http://localhost:8088',
  remoteEnabled: true,
};
const mockRemoteAnalyze = jest.fn();

jest.mock('expo-clipboard', () => ({
  getStringAsync: jest.fn().mockResolvedValue(''),
  isPasteButtonAvailable: false,
  ClipboardPasteButton: () => null,
}));

jest.mock('@/adapters/settingsStorage', () => ({
  createSettingsStorageAdapter: () => ({
    load: jest.fn(() => Promise.resolve(mockStoredSettings)),
    save: jest.fn().mockResolvedValue(undefined),
  }),
}));

jest.mock('@/adapters/remoteAnalysis', () => ({
  createRemoteAnalysisAdapter: () => ({
    analyze: (...args: unknown[]) => mockRemoteAnalyze(...args),
  }),
}));

jest.mock('@/adapters/remoteHealth', () => ({
  createRemoteHealthAdapter: () => ({
    check: jest
      .fn()
      .mockResolvedValue({ ok: true, mode: 'llm', model: 'qwen2.5-3b-instruct' }),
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

describe('HomeScreen analysis flow', () => {
  beforeEach(() => {
    mockStoredSettings = { remoteApiUrl: 'http://localhost:8088', remoteEnabled: true };
    mockRemoteAnalyze.mockReset();
  });

  test('shows an inline error for too-short input and no results', async () => {
    await render(<HomeScreen />);

    await fireEvent.changeText(screen.getByTestId('message-input'), 'hi');
    await fireEvent.press(screen.getByTestId('analyze-button'));

    expect(await screen.findByTestId('analyze-error')).toHaveTextContent(
      /at least 3 characters/i,
    );
    expect(screen.queryByTestId('results-section')).toBeNull();
  });

  test('renders rating, confidence, flag card, and explanation for love-bombing', async () => {
    await render(<HomeScreen />);

    await fireEvent.changeText(
      screen.getByTestId('message-input'),
      "You're my soulmate, I've never felt this way after one day",
    );
    await fireEvent.press(screen.getByTestId('analyze-button'));

    expect(await screen.findByTestId('risk-gauge')).toBeTruthy();
    expect(screen.getByTestId('risk-score')).toHaveTextContent('50/100');
    expect(screen.getByTestId('risk-rating')).toHaveTextContent('High risk');
    expect(screen.getByTestId('risk-confidence')).toHaveTextContent('75% confidence');
    expect(screen.getByTestId('flag-card-love-bombing')).toBeTruthy();
    expect(screen.getByText('Love bombing')).toBeTruthy();
    expect(screen.getByTestId('flag-severity-love-bombing')).toHaveTextContent(
      'High severity',
    );
    expect(screen.getByTestId('flag-confidence-love-bombing')).toHaveTextContent(
      '75% confidence',
    );
    expect(screen.getByText(/You're my soulmate/)).toBeTruthy();
    expect(screen.getByText(/Grand declarations of love/)).toBeTruthy();
  });

  test('renders a low risk rating and empty flag list for neutral text', async () => {
    await render(<HomeScreen />);

    await fireEvent.changeText(
      screen.getByTestId('message-input'),
      'Hey, how was your weekend?',
    );
    await fireEvent.press(screen.getByTestId('analyze-button'));

    expect(await screen.findByTestId('risk-gauge')).toBeTruthy();
    expect(screen.getByTestId('risk-score')).toHaveTextContent('0/100');
    expect(screen.getByTestId('risk-rating')).toHaveTextContent('Low risk');
    expect(screen.getByTestId('flag-list-empty')).toHaveTextContent('No red flags detected.');
    expect(screen.queryByTestId('risk-confidence')).toBeNull();
    expect(screen.queryByTestId('analyze-error')).toBeNull();
  });

  test('shows which detection engines are connected in the footer', async () => {
    await render(<HomeScreen />);

    const footer = await screen.findByTestId('app-footer');
    expect(within(footer).getByTestId('engine-status-bar')).toBeTruthy();
    expect(await within(footer).findByTestId('engine-status-detail-rules')).toHaveTextContent(
      'Always on',
    );
    expect(await within(footer).findByTestId('engine-status-detail-remote')).toHaveTextContent(
      'qwen2.5-3b-instruct',
    );
    expect(within(footer).getByTestId('engine-status-detail-on-device')).toHaveTextContent(
      'Not connected',
    );
  });

  test('shows result insights with the engine that analyzed the message', async () => {
    await render(<HomeScreen />);

    await fireEvent.changeText(
      screen.getByTestId('message-input'),
      "You're my soulmate, I've never felt this way after one day",
    );
    await fireEvent.press(screen.getByTestId('analyze-button'));

    expect(await screen.findByTestId('result-insights')).toBeTruthy();
    expect(screen.getByTestId('result-source')).toHaveTextContent('Local rules');
    expect(screen.getByTestId('result-flag-count')).toHaveTextContent('1');
    expect(screen.queryByTestId('result-model')).toBeNull();
  });

  test('runs a remote deep scan and replaces the local result with remote insights', async () => {
    mockRemoteAnalyze.mockResolvedValue({
      riskScore: 50,
      rating: 'high',
      overallConfidence: 0.9,
      flags: [
        {
          category: 'love-bombing',
          severity: 'high',
          confidence: 0.9,
          snippet: "You're my soulmate",
          explanation: 'Remote explanation for love-bombing.',
        },
      ],
      source: 'remote',
      model: 'qwen2.5-3b-instruct',
    });
    await render(<HomeScreen />);

    await fireEvent.changeText(
      screen.getByTestId('message-input'),
      "You're my soulmate, I've never felt this way after one day",
    );
    await fireEvent.press(screen.getByTestId('analyze-button'));

    expect(await screen.findByTestId('deep-scan-button')).toBeTruthy();
    expect(screen.getByTestId('result-source')).toHaveTextContent('Local rules');

    await fireEvent.press(screen.getByTestId('deep-scan-button'));

    await waitFor(() =>
      expect(screen.getByTestId('result-source')).toHaveTextContent('Remote LLM'),
    );
    expect(screen.getByTestId('result-model')).toHaveTextContent('qwen2.5-3b-instruct');
    expect(mockRemoteAnalyze).toHaveBeenCalledWith(
      "You're my soulmate, I've never felt this way after one day",
    );
    expect(screen.queryByTestId('deep-scan-button')).toBeNull();
  });

  test('keeps the local result and shows an inline error when the remote fails', async () => {
    mockRemoteAnalyze.mockRejectedValue(
      new Error('Remote analysis is unavailable. Check the server URL and try again.'),
    );
    await render(<HomeScreen />);

    await fireEvent.changeText(
      screen.getByTestId('message-input'),
      "You're crazy, that never happened",
    );
    await fireEvent.press(screen.getByTestId('analyze-button'));
    expect(await screen.findByTestId('deep-scan-button')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('deep-scan-button'));

    expect(await screen.findByTestId('deep-scan-error')).toHaveTextContent(/unavailable/i);
    expect(screen.getByTestId('results-section')).toBeTruthy();
    expect(screen.getByTestId('result-source')).toHaveTextContent('Local rules');
  });

  test('hides the deep scan action when remote analysis is disabled', async () => {
    mockStoredSettings = { remoteApiUrl: 'http://localhost:8088', remoteEnabled: false };
    await render(<HomeScreen />);
    await screen.findByTestId('engine-status-detail-remote');

    await fireEvent.changeText(
      screen.getByTestId('message-input'),
      "You're crazy, that never happened",
    );
    await fireEvent.press(screen.getByTestId('analyze-button'));

    expect(await screen.findByTestId('results-section')).toBeTruthy();
    expect(screen.queryByTestId('deep-scan-button')).toBeNull();
  });

  test('clears a previous result when the text changes', async () => {
    await render(<HomeScreen />);

    await fireEvent.changeText(
      screen.getByTestId('message-input'),
      "You're crazy, that never happened",
    );
    await fireEvent.press(screen.getByTestId('analyze-button'));
    expect(await screen.findByTestId('risk-gauge')).toBeTruthy();

    await fireEvent.changeText(
      screen.getByTestId('message-input'),
      'Hey, how was your weekend?',
    );

    expect(screen.queryByTestId('risk-gauge')).toBeNull();
  });
});
