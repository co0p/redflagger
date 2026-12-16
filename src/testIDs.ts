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
  settingsLink: 'settings-link',
} as const;
