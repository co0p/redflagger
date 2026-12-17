import { render, screen } from '@testing-library/react-native';

import { CATEGORIES } from '@/domain/types';

import GuideScreen from '../guide';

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

describe('GuideScreen', () => {
  test('renders a learning card for every catalog category', async () => {
    await render(<GuideScreen />);

    expect(screen.getByTestId('guide-screen')).toBeTruthy();
    for (const category of CATEGORIES) {
      expect(screen.getByTestId(`guide-card-${category}`)).toBeTruthy();
    }
  });

  test('shows protection advice for a category', async () => {
    await render(<GuideScreen />);

    expect(screen.getByTestId('guide-protection-love-bombing')).toHaveTextContent(
      /protect|pace|slow/i,
    );
  });
});
