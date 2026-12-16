import {
  SEVERITY_POINTS,
  computeRiskScore,
  confidenceForMatchCount,
  escalateSeverity,
  overallConfidence,
  ratingForScore,
} from '../scoring';
import type { RedFlag, Severity } from '../types';

const flag = (severity: Severity, confidence: number): RedFlag => ({
  category: 'negging',
  severity,
  confidence,
  snippet: 'snippet',
  explanation: 'explanation',
});

describe('ratingForScore', () => {
  it.each([
    [0, 'low'],
    [19, 'low'],
    [20, 'moderate'],
    [39, 'moderate'],
    [40, 'high'],
    [69, 'high'],
    [70, 'severe'],
    [100, 'severe'],
  ] as const)('maps score %i to %s', (score, rating) => {
    expect(ratingForScore(score)).toBe(rating);
  });
});

describe('computeRiskScore', () => {
  it('returns 0 when there are no flags', () => {
    expect(computeRiskScore([])).toBe(0);
  });

  it('sums the severity points of all flags', () => {
    expect(computeRiskScore([flag('medium', 0.6), flag('low', 0.6)])).toBe(
      SEVERITY_POINTS.medium + SEVERITY_POINTS.low,
    );
  });

  it('caps the score at 100', () => {
    expect(computeRiskScore([flag('high', 0.9), flag('high', 0.9), flag('high', 0.9)])).toBe(100);
  });
});

describe('overallConfidence', () => {
  it('returns 0 when there are no flags', () => {
    expect(overallConfidence([])).toBe(0);
  });

  it('averages flag confidences and rounds to 2 decimals', () => {
    expect(overallConfidence([flag('high', 0.6), flag('low', 0.75)])).toBe(0.68);
    expect(overallConfidence([flag('high', 0.6), flag('low', 0.8)])).toBe(0.7);
  });
});

describe('confidenceForMatchCount', () => {
  it('starts at 0.6 for one match and rises with more matches', () => {
    expect(confidenceForMatchCount(1)).toBe(0.6);
    expect(confidenceForMatchCount(2)).toBe(0.75);
    expect(confidenceForMatchCount(3)).toBe(0.9);
  });

  it('caps at 0.95', () => {
    expect(confidenceForMatchCount(4)).toBe(0.95);
    expect(confidenceForMatchCount(10)).toBe(0.95);
  });
});

describe('escalateSeverity', () => {
  it('keeps the base severity for a single match', () => {
    expect(escalateSeverity('low', 1)).toBe('low');
    expect(escalateSeverity('medium', 1)).toBe('medium');
    expect(escalateSeverity('high', 1)).toBe('high');
  });

  it('escalates one level for two or more matches, capped at high', () => {
    expect(escalateSeverity('low', 2)).toBe('medium');
    expect(escalateSeverity('medium', 2)).toBe('high');
    expect(escalateSeverity('high', 2)).toBe('high');
  });
});
