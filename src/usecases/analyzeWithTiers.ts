import { computeRiskScore, overallConfidence, ratingForScore } from '@/domain/scoring';
import type {
  AnalysisResult,
  AnalysisSource,
  RedFlag,
  TierOutcome,
} from '@/domain/types';

import { analyzeText } from './analyzeText';
import type { AnalysisPort } from './ports';

export interface AnalysisPrefs {
  onDeviceEnabled: boolean;
  remoteEnabled: boolean;
  onDeviceAvailable: boolean;
  remoteAvailable: boolean;
}

export interface TierAdapters {
  rules: AnalysisPort;
  onDevice?: AnalysisPort;
  remote?: AnalysisPort;
}

export interface TieredAnalysis {
  result: AnalysisResult;
  tiers: TierOutcome[];
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Analysis failed.';
}

/** Dedupes by category; the higher-confidence flag wins (ties keep the earlier tier). */
function mergeFlags(results: readonly AnalysisResult[]): RedFlag[] {
  const byCategory = new Map<RedFlag['category'], RedFlag>();
  const order: RedFlag['category'][] = [];
  for (const result of results) {
    for (const flag of result.flags) {
      const existing = byCategory.get(flag.category);
      if (!existing) {
        byCategory.set(flag.category, flag);
        order.push(flag.category);
      } else if (flag.confidence > existing.confidence) {
        byCategory.set(flag.category, flag);
      }
    }
  }
  return order.map((category) => byCategory.get(category) as RedFlag);
}

/**
 * Single entry point for all detection tiers:
 * - Tier 1 (rules) always runs; its input validation error is fatal.
 * - Tier 2 (on-device) and Tier 3 (remote) run sequentially when enabled.
 * - Optional tier failures are recorded, never thrown; other results are kept.
 * - Flags are merged by category (highest confidence wins); aggregates are
 *   recomputed; source/model come from the highest tier that ran successfully.
 */
export async function analyzeWithTiers(
  text: string,
  prefs: AnalysisPrefs,
  adapters: TierAdapters,
): Promise<TieredAnalysis> {
  const tiers: TierOutcome[] = [];
  const results: AnalysisResult[] = [];

  const rulesResult = await analyzeText(text, { analysis: adapters.rules });
  results.push(rulesResult);
  tiers.push({ engine: 'rules', status: 'ran', flagCount: rulesResult.flags.length });
  let primary: { engine: AnalysisSource; result: AnalysisResult } = {
    engine: 'rules',
    result: rulesResult,
  };

  const runOptionalTier = async (
    engine: 'on-device' | 'remote',
    available: boolean,
    enabled: boolean,
    adapter: AnalysisPort | undefined,
  ) => {
    if (!available || !enabled) {
      tiers.push({ engine, status: 'skipped' });
      return;
    }
    if (!adapter) {
      tiers.push({ engine, status: 'failed', error: 'Engine is not configured.' });
      return;
    }
    try {
      const result = await analyzeText(text, { analysis: adapter });
      results.push(result);
      tiers.push({ engine, status: 'ran', flagCount: result.flags.length });
      primary = { engine, result };
    } catch (error) {
      tiers.push({ engine, status: 'failed', error: errorMessage(error) });
    }
  };

  await runOptionalTier(
    'on-device',
    prefs.onDeviceAvailable,
    prefs.onDeviceEnabled,
    adapters.onDevice,
  );
  await runOptionalTier(
    'remote',
    prefs.remoteAvailable,
    prefs.remoteEnabled,
    adapters.remote,
  );

  const flags = mergeFlags(results);
  const riskScore = computeRiskScore(flags);
  const merged: AnalysisResult = {
    riskScore,
    rating: ratingForScore(riskScore),
    overallConfidence: overallConfidence(flags),
    flags,
    source: primary.engine,
  };
  if (primary.result.model) {
    merged.model = primary.result.model;
  }

  return { result: merged, tiers };
}
