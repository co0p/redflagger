import type { Category, Severity } from '../types';

export interface Rule {
  category: Category;
  /** Base severity for a single distinct match; escalates one level at 2+ matches. */
  severity: Severity;
  /** Case-insensitive patterns; all are tested against normalized text. */
  patterns: RegExp[];
  explanation: string;
}
