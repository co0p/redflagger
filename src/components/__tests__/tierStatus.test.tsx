import { render, screen } from '@testing-library/react-native';

import type { TierOutcome } from '@/domain/types';

import { TierStatusList } from '../TierStatusList';

const tiers: TierOutcome[] = [
  { engine: 'rules', status: 'ran', flagCount: 2 },
  {
    engine: 'on-device',
    status: 'failed',
    error: 'On-device LLM requires a development build on iOS or Android.',
  },
  { engine: 'remote', status: 'skipped' },
];

describe('TierStatusList', () => {
  test('shows each tier with its status, flag count, and failure detail', async () => {
    await render(<TierStatusList tiers={tiers} />);

    expect(screen.getByTestId('tier-status-section')).toBeTruthy();
    expect(screen.getByText('Local rules')).toBeTruthy();
    expect(screen.getByTestId('tier-status-detail-rules')).toHaveTextContent('Ran · 2 flags');
    expect(screen.getByText('On-device LLM')).toBeTruthy();
    expect(screen.getByTestId('tier-status-detail-on-device')).toHaveTextContent('Failed');
    expect(screen.getByTestId('tier-error-on-device')).toHaveTextContent(/development build/i);
    expect(screen.getByText('Remote LLM')).toBeTruthy();
    expect(screen.getByTestId('tier-status-detail-remote')).toHaveTextContent('Skipped');
    expect(screen.queryByTestId('tier-error-remote')).toBeNull();
  });

  test('uses singular wording for a single flag', async () => {
    await render(
      <TierStatusList tiers={[{ engine: 'rules', status: 'ran', flagCount: 1 }]} />,
    );

    expect(screen.getByTestId('tier-status-detail-rules')).toHaveTextContent('Ran · 1 flag');
  });
});
