import type { AnalysisSource, Category, RiskRating, Severity } from '@/domain/types';
import { colors } from '@/theme';

export const ENGINE_LABELS: Record<AnalysisSource, string> = {
  rules: 'Local rules',
  remote: 'Remote LLM',
  'on-device': 'On-device LLM',
};

export const CATEGORY_LABELS: Record<Category, string> = {
  'love-bombing': 'Love bombing',
  negging: 'Negging',
  gaslighting: 'Gaslighting',
  pushiness: 'Pushiness',
  'boundary-violation': 'Boundary violation',
  isolation: 'Isolation',
  'jealousy-control': 'Jealousy / control',
  'financial-request': 'Financial request',
  'early-intimacy-pressure': 'Early intimacy pressure',
  'vague-identity': 'Vague identity',
  'guilt-trip': 'Guilt trip',
  aggression: 'Aggression',
  'stonewalling-breadcrumbing': 'Stonewalling / breadcrumbing',
  'scorekeeping-conditional-warmth': 'Scorekeeping / conditional warmth',
  'future-faking': 'Future faking',
  victimhood: 'Victimhood',
  'urgency-manufacturing': 'Urgency manufacturing',
  'hostility-dominance': 'Hostility / dominance',
  'emotional-volatility': 'Emotional volatility',
  'self-centeredness': 'Self-centeredness',
  impulsivity: 'Impulsivity',
};

export const RATING_LABELS: Record<RiskRating, string> = {
  low: 'Low risk',
  moderate: 'Moderate risk',
  high: 'High risk',
  severe: 'Severe risk',
};

export const SEVERITY_LABELS: Record<Severity, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
};

export function formatConfidence(confidence: number): string {
  return `${Math.round(confidence * 100)}%`;
}

export function ratingColor(rating: RiskRating): string {
  switch (rating) {
    case 'low':
      return colors.success;
    case 'moderate':
      return colors.warning;
    case 'severe':
      return colors.severe;
    case 'high':
      return colors.danger;
  }
}

export function severityColor(severity: Severity): string {
  switch (severity) {
    case 'low':
      return colors.success;
    case 'medium':
      return colors.warning;
    case 'high':
      return colors.danger;
  }
}
