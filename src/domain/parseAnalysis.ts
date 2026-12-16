import {
  CATEGORIES,
  type AnalysisResult,
  type AnalysisSource,
  type Category,
  type RedFlag,
  type RiskRating,
  type Severity,
} from './types';

const SEVERITIES: readonly Severity[] = ['low', 'medium', 'high'];
const RATINGS: readonly RiskRating[] = ['low', 'moderate', 'high', 'severe'];
const SOURCES: readonly AnalysisSource[] = ['rules', 'on-device', 'remote'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isConfidence(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;
}

function fail(message: string): never {
  throw new Error(`Invalid analysis response: ${message}`);
}

/** Runtime validation of untrusted JSON (e.g. the Tier-3 server response). */
export function parseAnalysis(value: unknown): AnalysisResult {
  if (!isRecord(value)) fail('expected an object');

  const { riskScore, rating, overallConfidence, flags, source, model } = value;

  if (
    typeof riskScore !== 'number' ||
    !Number.isFinite(riskScore) ||
    riskScore < 0 ||
    riskScore > 100
  ) {
    fail('riskScore must be a number between 0 and 100');
  }
  if (!RATINGS.includes(rating as RiskRating)) fail('rating is invalid');
  if (!isConfidence(overallConfidence)) fail('overallConfidence must be between 0 and 1');
  if (!SOURCES.includes(source as AnalysisSource)) fail('source is invalid');
  if (model !== undefined && typeof model !== 'string') fail('model must be a string');
  if (!Array.isArray(flags)) fail('flags must be an array');

  const parsedFlags: RedFlag[] = (flags as unknown[]).map((raw, index) => {
    if (!isRecord(raw)) fail(`flags[${index}] must be an object`);
    const { category, severity, confidence, snippet, explanation } = raw;
    if (!CATEGORIES.includes(category as Category)) {
      fail(`flags[${index}].category is invalid`);
    }
    if (!SEVERITIES.includes(severity as Severity)) {
      fail(`flags[${index}].severity is invalid`);
    }
    if (!isConfidence(confidence)) {
      fail(`flags[${index}].confidence must be between 0 and 1`);
    }
    if (typeof snippet !== 'string') fail(`flags[${index}].snippet must be a string`);
    if (typeof explanation !== 'string') fail(`flags[${index}].explanation must be a string`);
    return {
      category: category as Category,
      severity: severity as Severity,
      confidence,
      snippet,
      explanation,
    };
  });

  const result: AnalysisResult = {
    riskScore,
    rating: rating as RiskRating,
    overallConfidence,
    flags: parsedFlags,
    source: source as AnalysisSource,
  };
  if (typeof model === 'string') result.model = model;
  return result;
}
