import type { Category } from '@/domain/types';
import { colors } from '@/theme';

import {
  CATEGORY_LABELS,
  RATING_LABELS,
  SEVERITY_LABELS,
  formatConfidence,
  ratingColor,
  severityColor,
} from '../resultFormat';

describe('result formatting helpers', () => {
  test('rating labels', () => {
    expect(RATING_LABELS).toEqual({
      low: 'Low risk',
      moderate: 'Moderate risk',
      high: 'High risk',
      severe: 'Severe risk',
    });
  });

  test('severity labels', () => {
    expect(SEVERITY_LABELS).toEqual({ low: 'Low', medium: 'Medium', high: 'High' });
  });

  test('every one of the 21 categories has a distinct human-readable label', () => {
    const categories: Category[] = [
      'love-bombing',
      'negging',
      'gaslighting',
      'pushiness',
      'boundary-violation',
      'isolation',
      'jealousy-control',
      'financial-request',
      'early-intimacy-pressure',
      'vague-identity',
      'guilt-trip',
      'aggression',
      'stonewalling-breadcrumbing',
      'scorekeeping-conditional-warmth',
      'future-faking',
      'victimhood',
      'urgency-manufacturing',
      'hostility-dominance',
      'emotional-volatility',
      'self-centeredness',
      'impulsivity',
    ];
    const labels = categories.map((category) => CATEGORY_LABELS[category]);
    for (const label of labels) {
      expect(label.length).toBeGreaterThan(0);
    }
    expect(new Set(labels).size).toBe(categories.length);
    expect(CATEGORY_LABELS['love-bombing']).toBe('Love bombing');
    expect(CATEGORY_LABELS['jealousy-control']).toBe('Jealousy / control');
    expect(CATEGORY_LABELS['early-intimacy-pressure']).toBe('Early intimacy pressure');
    expect(CATEGORY_LABELS['stonewalling-breadcrumbing']).toBe('Stonewalling / breadcrumbing');
    expect(CATEGORY_LABELS['scorekeeping-conditional-warmth']).toBe(
      'Scorekeeping / conditional warmth',
    );
    expect(CATEGORY_LABELS['future-faking']).toBe('Future faking');
    expect(CATEGORY_LABELS['self-centeredness']).toBe('Self-centeredness');
  });

  test('formatConfidence rounds to the nearest percent', () => {
    expect(formatConfidence(0.75)).toBe('75%');
    expect(formatConfidence(0.6)).toBe('60%');
    expect(formatConfidence(0.678)).toBe('68%');
    expect(formatConfidence(0)).toBe('0%');
  });

  test('rating and severity colors map to theme tokens', () => {
    expect(ratingColor('low')).toBe(colors.success);
    expect(ratingColor('moderate')).toBe(colors.warning);
    expect(ratingColor('high')).toBe(colors.danger);
    expect(ratingColor('severe')).toBe(colors.severe);
    expect(severityColor('low')).toBe(colors.success);
    expect(severityColor('medium')).toBe(colors.warning);
    expect(severityColor('high')).toBe(colors.danger);
  });
});
