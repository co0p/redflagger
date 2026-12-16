import { fireEvent, render, screen, within } from '@testing-library/react-native';

import HomeScreen from '../index';

jest.mock('expo-clipboard', () => ({
  getStringAsync: jest.fn().mockResolvedValue(''),
  isPasteButtonAvailable: false,
  ClipboardPasteButton: () => null,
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
