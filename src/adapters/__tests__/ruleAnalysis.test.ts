import { createRuleAnalysisAdapter } from '../ruleAnalysis';

describe('rule analysis adapter (Tier 1)', () => {
  const adapter = createRuleAnalysisAdapter();

  test('returns a low-risk result for neutral text', async () => {
    const result = await adapter.analyze('Hey, how was your weekend?');

    expect(result).toEqual({
      riskScore: 0,
      rating: 'low',
      overallConfidence: 0,
      flags: [],
      source: 'rules',
    });
  });

  test('returns a structured, high-risk result for love-bombing', async () => {
    const result = await adapter.analyze(
      "You're my soulmate, I've never felt this way after one day",
    );

    expect(result.source).toBe('rules');
    expect(result.rating).toBe('high');
    expect(result.riskScore).toBe(50);
    expect(result.flags).toHaveLength(1);
    expect(result.flags[0]).toMatchObject({ category: 'love-bombing', severity: 'high' });
    expect(result.overallConfidence).toBeGreaterThan(0.7);
  });

  test('combines multiple flags into one risk score and rating', async () => {
    const result = await adapter.analyze(
      "Why didn't you reply? Are you with someone else right now?",
    );

    expect(result.flags.map((flag) => flag.category).sort()).toEqual([
      'jealousy-control',
      'pushiness',
    ]);
    expect(result.riskScore).toBe(60);
    expect(result.rating).toBe('high');
  });
});
