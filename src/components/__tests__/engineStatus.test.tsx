import { fireEvent, render, screen } from '@testing-library/react-native';

import type { AnalysisResult, EngineStatus, RedFlag } from '@/domain/types';

import { EngineStatusBar } from '../EngineStatusBar';
import { ResultInsights } from '../ResultInsights';

const statuses: EngineStatus[] = [
  { engine: 'rules', connected: true, detail: 'Always on' },
  { engine: 'remote', connected: true, detail: 'qwen2.5-3b-instruct' },
  { engine: 'on-device', connected: false, detail: 'Not connected' },
];

const flag: RedFlag = {
  category: 'love-bombing',
  severity: 'high',
  confidence: 0.75,
  snippet: "You're my soulmate",
  explanation: 'Grand declarations early on can be a sign of love-bombing.',
};

const baseResult: AnalysisResult = {
  riskScore: 50,
  rating: 'high',
  overallConfidence: 0.75,
  flags: [flag],
  source: 'rules',
};

describe('EngineStatusBar', () => {
  test('shows all three engines with connection state and detail', async () => {
    await render(<EngineStatusBar statuses={statuses} />);

    expect(screen.getByTestId('engine-status-bar')).toBeTruthy();
    expect(screen.getByText('Local rules')).toBeTruthy();
    expect(screen.getByText('Remote LLM')).toBeTruthy();
    expect(screen.getByText('On-device LLM')).toBeTruthy();
    expect(screen.getByTestId('engine-status-remote')).toBeTruthy();
    expect(screen.getByTestId('engine-status-detail-remote')).toHaveTextContent(
      'qwen2.5-3b-instruct',
    );
    expect(screen.getByTestId('engine-status-detail-on-device')).toHaveTextContent(
      'Not connected',
    );
  });

  test('shows a checking placeholder before statuses load', async () => {
    await render(<EngineStatusBar statuses={[]} />);

    expect(screen.getByText(/Checking detection engines/i)).toBeTruthy();
  });

  test('calls onRefresh when refresh is pressed', async () => {
    const onRefresh = jest.fn();
    await render(<EngineStatusBar statuses={statuses} onRefresh={onRefresh} />);

    await fireEvent.press(screen.getByTestId('refresh-engines-button'));

    expect(onRefresh).toHaveBeenCalledTimes(1);
  });
});

describe('ResultInsights', () => {
  test('shows the engine that produced the result and the flag count', async () => {
    await render(<ResultInsights result={baseResult} />);

    expect(screen.getByTestId('result-insights')).toBeTruthy();
    expect(screen.getByTestId('result-source')).toHaveTextContent('Local rules');
    expect(screen.getByTestId('result-flag-count')).toHaveTextContent('1');
    expect(screen.queryByTestId('result-model')).toBeNull();
  });

  test('shows the model for remote results', async () => {
    await render(
      <ResultInsights
        result={{ ...baseResult, source: 'remote', model: 'qwen2.5-3b-instruct' }}
      />,
    );

    expect(screen.getByTestId('result-source')).toHaveTextContent('Remote LLM');
    expect(screen.getByTestId('result-model')).toHaveTextContent('qwen2.5-3b-instruct');
  });

  test('shows None when there are no flags', async () => {
    await render(
      <ResultInsights
        result={{ ...baseResult, flags: [], riskScore: 0, rating: 'low', overallConfidence: 0 }}
      />,
    );

    expect(screen.getByTestId('result-flag-count')).toHaveTextContent('None');
  });
});
