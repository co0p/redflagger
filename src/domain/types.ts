export type Severity = 'low' | 'medium' | 'high';

export const CATEGORIES = [
  'love-bombing',
  'negging',
  'gaslighting',
  'pushiness',
  'boundary-violation',
  'isolation',
  'jealousy-control',
  'financial-request',
  'early-intimacy-pressure',
  'vague-identity',
  'guilt-trip',
  'aggression',
  'stonewalling-breadcrumbing',
  'scorekeeping-conditional-warmth',
  'future-faking',
  'victimhood',
  'urgency-manufacturing',
  'hostility-dominance',
  'emotional-volatility',
  'self-centeredness',
  'impulsivity',
] as const;

export type Category = (typeof CATEGORIES)[number];

export type RiskRating = 'low' | 'moderate' | 'high' | 'severe';

export type AnalysisSource = 'rules' | 'on-device' | 'remote';

export interface AppSettings {
  remoteApiUrl: string;
  remoteEnabled: boolean;
  onDeviceEnabled: boolean;
  remoteToken: string;
}

export type TierRunStatus = 'ran' | 'failed' | 'skipped';

export interface TierOutcome {
  engine: AnalysisSource;
  status: TierRunStatus;
  flagCount?: number;
  error?: string;
}

export interface EngineStatus {
  engine: AnalysisSource;
  connected: boolean;
  /** Short human-readable detail, e.g. model name, "Offline", "Always on". */
  detail: string;
}

export interface RedFlag {
  category: Category;
  severity: Severity;
  /** 0..1 — how strongly the text matches this rule. */
  confidence: number;
  /** Matched text fragment. */
  snippet: string;
  /** Human-readable explanation of why this is a red flag. */
  explanation: string;
}

export interface AnalysisResult {
  /** 0..100, higher = more red flags. */
  riskScore: number;
  rating: RiskRating;
  /** 0..1 — average confidence of detected flags (0 when none). */
  overallConfidence: number;
  flags: RedFlag[];
  source: AnalysisSource;
  model?: string;
}
