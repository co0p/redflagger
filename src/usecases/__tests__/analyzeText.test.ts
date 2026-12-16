import type { AnalysisResult } from '@/domain/types';

import { analyzeText } from '../analyzeText';
import type { AnalysisPort } from '../ports';

const lowRiskResult: AnalysisResult = {
  riskScore: 0,
  rating: 'low',
  overallConfidence: 0,
  flags: [],
  source: 'rules',
};

const makePort = (overrides: Partial<AnalysisPort> = {}): AnalysisPort & { analyze: jest.Mock } => ({
  analyze: jest.fn().mockResolvedValue(lowRiskResult),
  ...overrides,
}) as AnalysisPort & { analyze: jest.Mock };

describe('analyzeText use case', () => {
  test('delegates trimmed text to the analysis port and returns its result', async () => {
    const port = makePort();

    const result = await analyzeText('  Hey, how was your weekend?  ', { analysis: port });

    expect(port.analyze).toHaveBeenCalledWith('Hey, how was your weekend?');
    expect(result).toBe(lowRiskResult);
  });

  test('rejects empty or too-short input without calling the port', async () => {
    const port = makePort();

    await expect(analyzeText('   ', { analysis: port })).rejects.toThrow(
      /at least 3 characters/i,
    );
    await expect(analyzeText('hi', { analysis: port })).rejects.toThrow(/at least 3 characters/i);
    expect(port.analyze).not.toHaveBeenCalled();
  });

  test('propagates errors from the analysis port', async () => {
    const port = makePort({ analyze: jest.fn().mockRejectedValue(new Error('boom')) });

    await expect(analyzeText('some valid text', { analysis: port })).rejects.toThrow('boom');
  });
});
