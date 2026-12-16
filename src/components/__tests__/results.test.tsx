import { render, screen } from '@testing-library/react-native';

import type { RedFlag } from '@/domain/types';

import { FlagCard } from '../FlagCard';
import { FlagList } from '../FlagList';
import { RiskGauge } from '../RiskGauge';

const loveBombing: RedFlag = {
  category: 'love-bombing',
  severity: 'high',
  confidence: 0.75,
  snippet: "You're my soulmate",
  explanation:
    'Grand declarations of love or fate very early on can be a sign of love-bombing.',
};

const gaslighting: RedFlag = {
  category: 'gaslighting',
  severity: 'high',
  confidence: 0.6,
  snippet: 'that never happened',
  explanation: 'Denying your reality can be gaslighting.',
};

describe('RiskGauge', () => {
  test('shows the risk score, rating label, and confidence percentage', async () => {
    await render(<RiskGauge rating="high" riskScore={50} confidence={0.75} />);

    expect(screen.getByTestId('risk-gauge')).toBeTruthy();
    expect(screen.getByTestId('risk-score')).toHaveTextContent('50/100');
    expect(screen.getByTestId('risk-rating')).toHaveTextContent('High risk');
    expect(screen.getByTestId('risk-confidence')).toHaveTextContent('75% confidence');
  });

  test('hides the confidence row when there are no flagged patterns', async () => {
    await render(<RiskGauge rating="low" riskScore={0} confidence={0} />);

    expect(screen.getByTestId('risk-rating')).toHaveTextContent('Low risk');
    expect(screen.queryByTestId('risk-confidence')).toBeNull();
  });
});

describe('FlagCard', () => {
  test('shows category label, severity chip, snippet, explanation, and confidence', async () => {
    await render(<FlagCard flag={loveBombing} />);

    expect(screen.getByTestId('flag-card-love-bombing')).toBeTruthy();
    expect(screen.getByText('Love bombing')).toBeTruthy();
    expect(screen.getByTestId('flag-severity-love-bombing')).toHaveTextContent('High severity');
    expect(screen.getByText(/You're my soulmate/)).toBeTruthy();
    expect(screen.getByText(loveBombing.explanation)).toBeTruthy();
    expect(screen.getByTestId('flag-confidence-love-bombing')).toHaveTextContent(
      '75% confidence',
    );
  });
});

describe('FlagList', () => {
  test('shows an empty state when there are no flags', async () => {
    await render(<FlagList flags={[]} />);

    expect(screen.getByTestId('flag-list-empty')).toHaveTextContent('No red flags detected.');
  });

  test('renders one card per flag', async () => {
    await render(<FlagList flags={[loveBombing, gaslighting]} />);

    expect(screen.getByTestId('flag-card-love-bombing')).toBeTruthy();
    expect(screen.getByTestId('flag-card-gaslighting')).toBeTruthy();
    expect(screen.queryByTestId('flag-list-empty')).toBeNull();
  });
});
