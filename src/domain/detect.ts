import { rules as allRules } from './rules';
import type { Rule } from './rules/types';
import { confidenceForMatchCount, escalateSeverity } from './scoring';
import type { RedFlag } from './types';

interface Span {
  start: number;
  end: number;
  text: string;
}

function normalizeText(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Collects all matches across patterns, sorted by position, dropping
 * overlapping spans so the same phrase is never counted twice.
 */
function collectSpans(text: string, patterns: readonly RegExp[]): Span[] {
  const spans: Span[] = [];
  for (const pattern of patterns) {
    const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
    const regex = new RegExp(pattern.source, flags);
    for (const match of text.matchAll(regex)) {
      const value = match[0];
      if (!value) continue;
      const start = match.index ?? 0;
      spans.push({ start, end: start + value.length, text: value });
    }
  }
  spans.sort((a, b) => a.start - b.start || b.end - a.end);
  const nonOverlapping: Span[] = [];
  let lastEnd = -1;
  for (const span of spans) {
    if (span.start >= lastEnd) {
      nonOverlapping.push(span);
      lastEnd = span.end;
    }
  }
  return nonOverlapping;
}

/**
 * Tier-1 detector: pure, offline, deterministic. Returns at most one flag per
 * category (multiple matches in a category escalate severity + confidence).
 */
export function detectRedFlags(text: string, rules: readonly Rule[] = allRules): RedFlag[] {
  const normalized = normalizeText(text);
  if (!normalized) return [];

  const flags: RedFlag[] = [];
  for (const rule of rules) {
    const spans = collectSpans(normalized, rule.patterns);
    const matchCount = spans.length;
    if (matchCount === 0) continue;
    flags.push({
      category: rule.category,
      severity: escalateSeverity(rule.severity, matchCount),
      confidence: confidenceForMatchCount(matchCount),
      snippet: spans[0].text,
      explanation: rule.explanation,
    });
  }
  return flags;
}
