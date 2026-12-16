import { CATEGORIES } from '../types';
import { parseAnalysis } from '../parseAnalysis';

const valid = {
  riskScore: 50,
  rating: 'high',
  overallConfidence: 0.75,
  flags: [
    {
      category: 'love-bombing',
      severity: 'high',
      confidence: 0.75,
      snippet: "You're my soulmate",
      explanation: 'Early grand declarations can be a sign of love-bombing.',
    },
  ],
  source: 'remote',
  model: 'qwen2.5-3b-instruct',
};

describe('parseAnalysis', () => {
  test('accepts a valid contract and returns it', () => {
    expect(parseAnalysis(valid)).toEqual(valid);
  });

  test('accepts every catalog category', () => {
    for (const category of CATEGORIES) {
      const flag = { ...valid.flags[0], category };
      const parsed = parseAnalysis({ ...valid, flags: [flag] });
      expect(parsed.flags[0].category).toBe(category);
    }
  });

  test('omits model when absent', () => {
    const { model: _model, ...withoutModel } = valid;
    const parsed = parseAnalysis(withoutModel);
    expect('model' in parsed).toBe(false);
  });

  test.each([
    ['null', null],
    ['an array', []],
    ['a string', 'nope'],
    ['riskScore over 100', { ...valid, riskScore: 101 }],
    ['non-numeric riskScore', { ...valid, riskScore: '50' }],
    ['invalid rating', { ...valid, rating: 'extreme' }],
    ['overallConfidence over 1', { ...valid, overallConfidence: 1.2 }],
    ['invalid source', { ...valid, source: 'unknown' }],
    ['non-array flags', { ...valid, flags: 'none' }],
    ['invalid category', { ...valid, flags: [{ ...valid.flags[0], category: 'mind-reading' }] }],
    ['invalid severity', { ...valid, flags: [{ ...valid.flags[0], severity: 'critical' }] }],
    ['flag confidence under 0', { ...valid, flags: [{ ...valid.flags[0], confidence: -0.1 }] }],
    ['flag confidence over 1', { ...valid, flags: [{ ...valid.flags[0], confidence: 1.5 }] }],
    ['numeric snippet', { ...valid, flags: [{ ...valid.flags[0], snippet: 123 }] }],
    ['missing explanation', { ...valid, flags: [{ ...valid.flags[0], explanation: undefined }] }],
    ['invalid model type', { ...valid, model: 42 }],
  ])('rejects %s', (_name, value) => {
    expect(() => parseAnalysis(value)).toThrow(/Invalid analysis response/);
  });
});
