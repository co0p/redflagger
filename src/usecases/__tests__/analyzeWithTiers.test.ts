import type { AnalysisResult } from '@/domain/types';

import { analyzeWithTiers } from '../analyzeWithTiers';
import type { AnalysisPort } from '../ports';

const rulesResult: AnalysisResult = {
  riskScore: 30,
  rating: 'moderate',
  overallConfidence: 0.6,
  flags: [
    {
      category: 'pushiness',
      severity: 'medium',
      confidence: 0.6,
      snippet: 'Why didn’t you reply',
      explanation: 'Local explanation for pushiness.',
    },
  ],
  source: 'rules',
};

const onDeviceResult: AnalysisResult = {
  riskScore: 10, // deliberately wrong: orchestrator recomputes aggregates
  rating: 'low',
  overallConfidence: 0.1,
  flags: [
    {
      category: 'pushiness',
      severity: 'high',
      confidence: 0.9,
      snippet: 'Why didn’t you reply',
      explanation: 'On-device explanation for pushiness.',
    },
    {
      category: 'negging',
      severity: 'low',
      confidence: 0.7,
      snippet: 'cute for someone',
      explanation: 'On-device explanation for negging.',
    },
  ],
  source: 'on-device',
  model: 'qwen2.5-1.5b-instruct',
};

const remoteResult: AnalysisResult = {
  riskScore: 5, // deliberately wrong: orchestrator recomputes aggregates
  rating: 'low',
  overallConfidence: 0.05,
  flags: [
    {
      category: 'pushiness',
      severity: 'medium',
      confidence: 0.75,
      snippet: 'Why didn’t you reply',
      explanation: 'Remote explanation for pushiness.',
    },
    {
      category: 'future-faking',
      severity: 'medium',
      confidence: 0.8,
      snippet: 'next summer we’ll travel',
      explanation: 'Remote explanation for future faking.',
    },
  ],
  source: 'remote',
  model: 'qwen2.5-3b-instruct',
};

const adapter = (result: AnalysisResult) => ({
  analyze: jest.fn().mockResolvedValue(result),
});

function adapters(overrides: Partial<Record<'rules' | 'onDevice' | 'remote', AnalysisPort>> = {}) {
  const rules = overrides.rules ?? adapter(rulesResult);
  const onDevice = overrides.onDevice ?? adapter(onDeviceResult);
  const remote = overrides.remote ?? adapter(remoteResult);
  return { rules, onDevice, remote } as {
    rules: AnalysisPort & { analyze: jest.Mock };
    onDevice: AnalysisPort & { analyze: jest.Mock };
    remote: AnalysisPort & { analyze: jest.Mock };
  };
}

describe('analyzeWithTiers', () => {
  test('runs only rules when all optional tiers are disabled', async () => {
    const ports = adapters();

    const outcome = await analyzeWithTiers(
      'Why didn’t you reply',
      { onDeviceEnabled: false, remoteEnabled: false },
      ports,
    );

    expect(ports.rules.analyze).toHaveBeenCalledWith('Why didn’t you reply');
    expect(ports.onDevice.analyze).not.toHaveBeenCalled();
    expect(ports.remote.analyze).not.toHaveBeenCalled();
    expect(outcome.result).toEqual({
      riskScore: 30,
      rating: 'moderate',
      overallConfidence: 0.6,
      flags: rulesResult.flags,
      source: 'rules',
    });
    expect('model' in outcome.result).toBe(false);
    expect(outcome.tiers).toEqual([
      { engine: 'rules', status: 'ran', flagCount: 1 },
      { engine: 'on-device', status: 'skipped' },
      { engine: 'remote', status: 'skipped' },
    ]);
  });

  test('merges remote flags over lower-confidence local flags and reports remote as source', async () => {
    const ports = adapters();

    const outcome = await analyzeWithTiers(
      'Why didn’t you reply next summer we’ll travel',
      { onDeviceEnabled: false, remoteEnabled: true },
      ports,
    );

    expect(ports.onDevice.analyze).not.toHaveBeenCalled();
    expect(outcome.result.flags.map((flag) => flag.category)).toEqual([
      'pushiness',
      'future-faking',
    ]);
    // remote 0.75 beats local 0.6, so the remote explanation/snippet/severity win
    expect(outcome.result.flags[0]).toMatchObject({
      category: 'pushiness',
      confidence: 0.75,
      explanation: 'Remote explanation for pushiness.',
    });
    expect(outcome.result.flags[1]).toMatchObject({
      category: 'future-faking',
      explanation: 'Remote explanation for future faking.',
    });
    // Aggregates recomputed from merged flags: medium(30) + medium(30) = 60 -> high
    expect(outcome.result.riskScore).toBe(60);
    expect(outcome.result.rating).toBe('high');
    expect(outcome.result.overallConfidence).toBe(0.78);
    expect(outcome.result.source).toBe('remote');
    expect(outcome.result.model).toBe('qwen2.5-3b-instruct');
    expect(outcome.tiers).toEqual([
      { engine: 'rules', status: 'ran', flagCount: 1 },
      { engine: 'on-device', status: 'skipped' },
      { engine: 'remote', status: 'ran', flagCount: 2 },
    ]);
  });

  test('merges on-device results when only the on-device tier is enabled', async () => {
    const ports = adapters();

    const outcome = await analyzeWithTiers(
      'Why didn’t you reply, cute for someone',
      { onDeviceEnabled: true, remoteEnabled: false },
      ports,
    );

    expect(ports.remote.analyze).not.toHaveBeenCalled();
    expect(outcome.result.flags.map((flag) => flag.category)).toEqual([
      'pushiness',
      'negging',
    ]);
    expect(outcome.result.flags[0].explanation).toBe(
      'On-device explanation for pushiness.',
    );
    expect(outcome.result.flags[1].severity).toBe('low');
    // high(50) + low(15) = 65 -> high
    expect(outcome.result.riskScore).toBe(65);
    expect(outcome.result.rating).toBe('high');
    expect(outcome.result.overallConfidence).toBe(0.8);
    expect(outcome.result.source).toBe('on-device');
    expect(outcome.result.model).toBe('qwen2.5-1.5b-instruct');
  });

  test('merges all three tiers, keeping the highest-confidence explanation per category', async () => {
    const ports = adapters();

    const outcome = await analyzeWithTiers(
      'Why didn’t you reply, cute for someone, next summer we’ll travel',
      { onDeviceEnabled: true, remoteEnabled: true },
      ports,
    );

    expect(ports.rules.analyze).toHaveBeenCalledTimes(1);
    expect(ports.onDevice.analyze).toHaveBeenCalledTimes(1);
    expect(ports.remote.analyze).toHaveBeenCalledTimes(1);
    expect(outcome.result.flags).toHaveLength(3);
    expect(outcome.result.flags.map((flag) => flag.category)).toEqual([
      'pushiness',
      'negging',
      'future-faking',
    ]);
    // pushiness: on-device 0.9 > remote 0.75 > rules 0.6
    expect(outcome.result.flags[0]).toMatchObject({
      category: 'pushiness',
      confidence: 0.9,
      explanation: 'On-device explanation for pushiness.',
    });
    // rules explains pushiness only; on-device/remote contribute their new categories
    expect(outcome.result.flags[1].explanation).toBe(
      'On-device explanation for negging.',
    );
    expect(outcome.result.flags[2].explanation).toBe(
      'Remote explanation for future faking.',
    );
    // high(50) + low(15) + medium(30) = 95 -> severe
    expect(outcome.result.riskScore).toBe(95);
    expect(outcome.result.rating).toBe('severe');
    expect(outcome.result.overallConfidence).toBe(0.8);
    // highest tier that ran successfully owns source/model
    expect(outcome.result.source).toBe('remote');
    expect(outcome.result.model).toBe('qwen2.5-3b-instruct');
    expect(outcome.tiers).toEqual([
      { engine: 'rules', status: 'ran', flagCount: 1 },
      { engine: 'on-device', status: 'ran', flagCount: 2 },
      { engine: 'remote', status: 'ran', flagCount: 2 },
    ]);
  });

  test('keeps the local result and reports the failure when the remote tier throws', async () => {
    const ports = adapters({
      remote: {
        analyze: jest
          .fn()
          .mockRejectedValue(
            new Error('Remote analysis is unavailable. Check the server URL and try again.'),
          ),
      },
    });

    const outcome = await analyzeWithTiers(
      'Why didn’t you reply',
      { onDeviceEnabled: false, remoteEnabled: true },
      ports,
    );

    expect(outcome.result.source).toBe('rules');
    expect(outcome.result.flags).toEqual(rulesResult.flags);
    expect(outcome.tiers).toEqual([
      { engine: 'rules', status: 'ran', flagCount: 1 },
      { engine: 'on-device', status: 'skipped' },
      {
        engine: 'remote',
        status: 'failed',
        error: 'Remote analysis is unavailable. Check the server URL and try again.',
      },
    ]);
  });

  test('reports on-device failure without discarding a later remote success', async () => {
    const ports = adapters({
      onDevice: {
        analyze: jest
          .fn()
          .mockRejectedValue(
            new Error('On-device LLM requires a development build on iOS or Android.'),
          ),
      },
    });

    const outcome = await analyzeWithTiers(
      'Why didn’t you reply next summer we’ll travel',
      { onDeviceEnabled: true, remoteEnabled: true },
      ports,
    );

    expect(outcome.result.source).toBe('remote');
    expect(outcome.result.flags.map((flag) => flag.category)).toEqual([
      'pushiness',
      'future-faking',
    ]);
    expect(outcome.tiers).toEqual([
      { engine: 'rules', status: 'ran', flagCount: 1 },
      {
        engine: 'on-device',
        status: 'failed',
        error: 'On-device LLM requires a development build on iOS or Android.',
      },
      { engine: 'remote', status: 'ran', flagCount: 2 },
    ]);
  });

  test('rejects too-short input before calling any adapter', async () => {
    const ports = adapters();

    await expect(
      analyzeWithTiers('hi', { onDeviceEnabled: true, remoteEnabled: true }, ports),
    ).rejects.toThrow(/at least 3 characters/i);
    expect(ports.rules.analyze).not.toHaveBeenCalled();
    expect(ports.onDevice.analyze).not.toHaveBeenCalled();
    expect(ports.remote.analyze).not.toHaveBeenCalled();
  });
});
