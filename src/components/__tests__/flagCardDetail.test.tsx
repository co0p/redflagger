import { fireEvent, render, screen } from '@testing-library/react-native';

import type { RedFlag } from '@/domain/types';

import { FlagCard } from '../FlagCard';

const flag: RedFlag = {
  category: 'love-bombing',
  severity: 'high',
  confidence: 0.75,
  snippet: "You're my soulmate",
  explanation: 'Early grand declarations of love can be a sign of love-bombing.',
};

describe('FlagCard learning details', () => {
  test('hides the protection section until expanded', async () => {
    await render(<FlagCard flag={flag} />);

    expect(screen.queryByTestId('flag-protection-love-bombing')).toBeNull();
    expect(screen.queryByTestId('flag-examples-love-bombing')).toBeNull();
  });

  test('expands to reveal protection advice and examples, then collapses', async () => {
    await render(<FlagCard flag={flag} />);

    await fireEvent.press(screen.getByTestId('flag-expand-love-bombing'));

    expect(screen.getByTestId('flag-protection-love-bombing')).toHaveTextContent(
      /protect|pace|slow/i,
    );
    expect(screen.getByTestId('flag-examples-love-bombing')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('flag-expand-love-bombing'));

    expect(screen.queryByTestId('flag-protection-love-bombing')).toBeNull();
  });
});
