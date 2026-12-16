import type { AnalysisResult } from '@/domain/types';

import type { AnalysisPort } from './ports';

export const MIN_ANALYZE_LENGTH = 3;

export interface AnalyzeTextDeps {
  analysis: AnalysisPort;
}

/**
 * Use case: analyze pasted text for red flags.
 * Trims/validates the input, then delegates to the injected analysis port so
 * the detection tier can be swapped without changing UI or domain code.
 */
export async function analyzeText(
  text: string,
  deps: AnalyzeTextDeps,
): Promise<AnalysisResult> {
  const trimmed = text.trim();
  if (trimmed.length < MIN_ANALYZE_LENGTH) {
    throw new Error(
      `Please enter at least ${MIN_ANALYZE_LENGTH} characters to analyze.`,
    );
  }
  return deps.analysis.analyze(trimmed);
}
