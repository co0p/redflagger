import { detectRedFlags } from '@/domain/detect';
import { computeRiskScore, overallConfidence, ratingForScore } from '@/domain/scoring';
import type { AnalysisResult } from '@/domain/types';
import type { AnalysisPort } from '@/usecases/ports';

/**
 * Tier 1 adapter: local, offline rule engine implementing the AnalysisPort.
 * Async to match the other tiers (on-device LLM, remote LLM).
 */
export function createRuleAnalysisAdapter(): AnalysisPort {
  return {
    async analyze(text: string): Promise<AnalysisResult> {
      const flags = detectRedFlags(text);
      const riskScore = computeRiskScore(flags);
      return {
        riskScore,
        rating: ratingForScore(riskScore),
        overallConfidence: overallConfidence(flags),
        flags,
        source: 'rules',
      };
    },
  };
}
