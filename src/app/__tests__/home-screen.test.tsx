import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';

import HomeScreen from '../index';

let mockStoredSettings = {
  remoteApiUrl: 'http://localhost:8088',
  remoteEnabled: false,
  onDeviceEnabled: false,
};
let mockRemoteHealthOk = true;
let mockOnDeviceAvailable = false;
const mockRemoteAnalyze = jest.fn();
const mockOnDeviceAnalyze = jest.fn();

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

jest.mock('@/adapters/onDeviceAnalysis', () => ({
  createOnDeviceAnalysisAdapter: () => ({
    analyze: (...args: unknown[]) => mockOnDeviceAnalyze(...args),
  }),
}));

jest.mock('@/adapters/onDeviceRuntime', () => ({
  onDeviceRuntime: {
    isAvailable: () => mockOnDeviceAvailable,
    detail: 'Dev build only',
    loadSession: jest.fn(),
  },
}));

jest.mock('@/adapters/remoteHealth', () => ({
  createRemoteHealthAdapter: () => ({
    check: jest.fn().mockImplementation(() =>
      Promise.resolve({
        ok: mockRemoteHealthOk,
        mode: 'llm',
        model: 'qwen2.5-3b-instruct',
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

const LOVE_BOMBING_SAMPLE = "You're my soulmate, I've never felt this way after one day";

describe('HomeScreen analysis flow', () => {
  beforeEach(() => {
    mockStoredSettings = {
      remoteApiUrl: 'http://localhost:8088',
      remoteEnabled: false,
      onDeviceEnabled: false,
    };
    mockRemoteHealthOk = true;
    mockOnDeviceAvailable = false;
    mockRemoteAnalyze.mockReset();
    mockOnDeviceAnalyze.mockReset();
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

  test('shows the brand logo and tagline', async () => {
    await render(<HomeScreen />);

    expect(screen.getByTestId('brand-logo')).toBeTruthy();
    expect(screen.getByText('Read between the lines.')).toBeTruthy();
  });

  test('renders rating, confidence, flag card, and explanation for love-bombing', async () => {
    await render(<HomeScreen />);

    await fireEvent.changeText(screen.getByTestId('message-input'), LOVE_BOMBING_SAMPLE);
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
    expect(screen.getByTestId('tier-status-detail-rules')).toHaveTextContent('Ran · 0 flags');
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
      'Dev build only',
    );
  });

  test('shows result insights with the engine that analyzed the message', async () => {
    await render(<HomeScreen />);

    await fireEvent.changeText(screen.getByTestId('message-input'), LOVE_BOMBING_SAMPLE);
    await fireEvent.press(screen.getByTestId('analyze-button'));

    expect(await screen.findByTestId('result-insights')).toBeTruthy();
    expect(screen.getByTestId('result-source')).toHaveTextContent('Local rules');
    expect(screen.getByTestId('result-flag-count')).toHaveTextContent('1');
    expect(screen.queryByTestId('result-model')).toBeNull();
  });

  test('skips disabled tiers and marks them Skipped in the result footer', async () => {
    await render(<HomeScreen />);

    await fireEvent.changeText(screen.getByTestId('message-input'), LOVE_BOMBING_SAMPLE);
    await fireEvent.press(screen.getByTestId('analyze-button'));

    expect(await screen.findByTestId('tier-status-section')).toBeTruthy();
    expect(screen.getByTestId('tier-status-detail-rules')).toHaveTextContent('Ran · 1 flag');
    expect(screen.getByTestId('tier-status-detail-on-device')).toHaveTextContent('Skipped');
    expect(screen.getByTestId('tier-status-detail-remote')).toHaveTextContent('Skipped');
    expect(mockOnDeviceAnalyze).not.toHaveBeenCalled();
    expect(mockRemoteAnalyze).not.toHaveBeenCalled();
  });

  test('auto-runs the remote tier when the server is reachable and enabled', async () => {
    mockStoredSettings = {
      remoteApiUrl: 'http://localhost:8088',
      remoteEnabled: true,
      onDeviceEnabled: false,
    };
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
    await screen.findByTestId('engine-status-detail-remote');

    await fireEvent.changeText(screen.getByTestId('message-input'), LOVE_BOMBING_SAMPLE);
    await fireEvent.press(screen.getByTestId('analyze-button'));

    expect(await screen.findByTestId('result-insights')).toBeTruthy();
    expect(screen.getByTestId('result-source')).toHaveTextContent('Remote LLM');
    expect(screen.getByTestId('result-model')).toHaveTextContent('qwen2.5-3b-instruct');
    expect(screen.getByTestId('flag-confidence-love-bombing')).toHaveTextContent(
      '90% confidence',
    );
    expect(screen.getByText('Remote explanation for love-bombing.')).toBeTruthy();
    expect(screen.getByTestId('tier-status-detail-remote')).toHaveTextContent('Ran · 1 flag');
    expect(screen.getByTestId('tier-status-detail-on-device')).toHaveTextContent('Skipped');
    expect(mockRemoteAnalyze).toHaveBeenCalledWith(LOVE_BOMBING_SAMPLE);
    expect(mockOnDeviceAnalyze).not.toHaveBeenCalled();
  });

  test('skips the remote tier when the server is unreachable', async () => {
    mockStoredSettings = {
      remoteApiUrl: 'http://localhost:8088',
      remoteEnabled: true,
      onDeviceEnabled: false,
    };
    mockRemoteHealthOk = false;
    await render(<HomeScreen />);
    await screen.findByTestId('engine-status-detail-remote');

    await fireEvent.changeText(screen.getByTestId('message-input'), LOVE_BOMBING_SAMPLE);
    await fireEvent.press(screen.getByTestId('analyze-button'));

    expect(await screen.findByTestId('results-section')).toBeTruthy();
    expect(screen.getByTestId('result-source')).toHaveTextContent('Local rules');
    expect(screen.getByTestId('tier-status-detail-remote')).toHaveTextContent('Skipped');
    expect(mockRemoteAnalyze).not.toHaveBeenCalled();
  });

  test('auto-runs the on-device tier when the native runtime is available', async () => {
    mockStoredSettings = {
      remoteApiUrl: 'http://localhost:8088',
      remoteEnabled: false,
      onDeviceEnabled: true,
    };
    mockOnDeviceAvailable = true;
    mockOnDeviceAnalyze.mockResolvedValue({
      riskScore: 50,
      rating: 'high',
      overallConfidence: 0.8,
      flags: [
        {
          category: 'love-bombing',
          severity: 'high',
          confidence: 0.8,
          snippet: "You're my soulmate",
          explanation: 'On-device explanation for love-bombing.',
        },
      ],
      source: 'on-device',
      model: 'qwen2.5-1.5b-instruct',
    });
    await render(<HomeScreen />);
    await screen.findByTestId('engine-status-detail-remote');

    await fireEvent.changeText(screen.getByTestId('message-input'), LOVE_BOMBING_SAMPLE);
    await fireEvent.press(screen.getByTestId('analyze-button'));

    expect(await screen.findByTestId('result-insights')).toBeTruthy();
    expect(screen.getByTestId('result-source')).toHaveTextContent('On-device LLM');
    expect(screen.getByTestId('result-model')).toHaveTextContent('qwen2.5-1.5b-instruct');
    expect(screen.getByTestId('tier-status-detail-on-device')).toHaveTextContent('Ran · 1 flag');
    expect(screen.getByTestId('tier-status-detail-remote')).toHaveTextContent('Skipped');
    expect(mockOnDeviceAnalyze).toHaveBeenCalledWith(LOVE_BOMBING_SAMPLE);
  });

  test('keeps the local result and marks the remote tier failed when it errors', async () => {
    mockStoredSettings = {
      remoteApiUrl: 'http://localhost:8088',
      remoteEnabled: true,
      onDeviceEnabled: false,
    };
    mockRemoteAnalyze.mockRejectedValue(
      new Error('Remote analysis is unavailable. Check the server URL and try again.'),
    );
    await render(<HomeScreen />);
    await screen.findByTestId('engine-status-detail-remote');

    await fireEvent.changeText(
      screen.getByTestId('message-input'),
      "You're crazy, that never happened",
    );
    await fireEvent.press(screen.getByTestId('analyze-button'));

    expect(await screen.findByTestId('results-section')).toBeTruthy();
    expect(screen.getByTestId('result-source')).toHaveTextContent('Local rules');
    expect(screen.getByTestId('tier-status-detail-remote')).toHaveTextContent('Failed');
    expect(await screen.findByTestId('tier-error-remote')).toHaveTextContent(/unavailable/i);
    expect(screen.getByTestId('tier-status-detail-on-device')).toHaveTextContent('Skipped');
  });

  test('keeps the local result and marks on-device failed when it errors', async () => {
    mockStoredSettings = {
      remoteApiUrl: 'http://localhost:8088',
      remoteEnabled: false,
      onDeviceEnabled: true,
    };
    mockOnDeviceAvailable = true;
    mockOnDeviceAnalyze.mockRejectedValue(
      new Error('On-device LLM requires a development build on iOS or Android.'),
    );
    await render(<HomeScreen />);
    await screen.findByTestId('engine-status-detail-remote');

    await fireEvent.changeText(
      screen.getByTestId('message-input'),
      "You're crazy, that never happened",
    );
    await fireEvent.press(screen.getByTestId('analyze-button'));

    expect(await screen.findByTestId('results-section')).toBeTruthy();
    expect(screen.getByTestId('result-source')).toHaveTextContent('Local rules');
    expect(screen.getByTestId('tier-status-detail-on-device')).toHaveTextContent('Failed');
    expect(await screen.findByTestId('tier-error-on-device')).toHaveTextContent(
      /development build/i,
    );
    expect(screen.getByTestId('tier-status-detail-remote')).toHaveTextContent('Skipped');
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

    await waitFor(() => expect(screen.queryByTestId('risk-gauge')).toBeNull());
    expect(screen.queryByTestId('tier-status-section')).toBeNull();
  });
});
