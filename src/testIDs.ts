/**
 * Shared testID contract for e2e tests (Playwright reads `testID` as
 * `data-testid` on web; native tests use the same ids).
 */
export const testIDs = {
  homeScreen: 'home-screen',
  messageInput: 'message-input',
  characterCount: 'character-count',
  pasteButton: 'paste-button',
  nativePasteButton: 'native-paste-button',
  pasteError: 'paste-error',
  analyzeButton: 'analyze-button',
  analyzeError: 'analyze-error',
  resultsSection: 'results-section',
  riskGauge: 'risk-gauge',
  riskScore: 'risk-score',
  riskRating: 'risk-rating',
  riskConfidence: 'risk-confidence',
  flagList: 'flag-list',
  flagListEmpty: 'flag-list-empty',
  flagCardPrefix: 'flag-card-',
  flagSeverityPrefix: 'flag-severity-',
  flagConfidencePrefix: 'flag-confidence-',
  settingsLink: 'settings-link',
} as const;
