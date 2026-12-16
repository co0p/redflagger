import type { RedFlag, RiskRating, Severity } from './types';

/** Risk points contributed by a flag of each severity. */
export const SEVERITY_POINTS: Record<Severity, number> = {
  low: 15,
  medium: 30,
  high: 50,
};

export const BASE_CONFIDENCE = 0.6;
export const CONFIDENCE_PER_MATCH = 0.15;
export const MAX_CONFIDENCE = 0.95;

/** 0..100, capped: sum of the severity points of all detected flags. */
export function computeRiskScore(flags: readonly RedFlag[]): number {
  const total = flags.reduce((sum, flag) => sum + SEVERITY_POINTS[flag.severity], 0);
  return Math.min(100, total);
}

/** Rating bands: 0–19 low, 20–39 moderate, 40–69 high, 70+ severe. */
export function ratingForScore(score: number): RiskRating {
  if (score >= 70) return 'severe';
  if (score >= 40) return 'high';
  if (score >= 20) return 'moderate';
  return 'low';
}

/** Average of flag confidences, rounded to 2 decimals; 0 when there are no flags. */
export function overallConfidence(flags: readonly RedFlag[]): number {
  if (flags.length === 0) return 0;
  const sum = flags.reduce((acc, flag) => acc + flag.confidence, 0);
  return Math.round((sum / flags.length) * 100) / 100;
}

/** 0.6 for one distinct match, +0.15 per extra match, capped at 0.95. */
export function confidenceForMatchCount(matchCount: number): number {
  if (matchCount <= 1) return BASE_CONFIDENCE;
  const raw = BASE_CONFIDENCE + CONFIDENCE_PER_MATCH * (matchCount - 1);
  return Math.round(Math.min(MAX_CONFIDENCE, raw) * 100) / 100;
}

const ESCALATION: Record<Severity, Severity> = {
  low: 'medium',
  medium: 'high',
  high: 'high',
};

/** Two or more distinct matches escalate the base severity one level (capped at high). */
export function escalateSeverity(base: Severity, matchCount: number): Severity {
  return matchCount >= 2 ? ESCALATION[base] : base;
}
