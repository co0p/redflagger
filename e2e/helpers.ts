import { expect, type Page } from '@playwright/test';

export const LOVE_BOMBING_SAMPLE =
  "You're my soulmate, I've never felt this way after one day";

/**
 * Expo Router's Stack keeps previous screens mounted (hidden) on web, so
 * testIDs can exist more than once in the DOM. Always target the visible one.
 */
export function tid(page: Page, testId: string) {
  return page.locator(`[data-testid="${testId}"]:visible`);
}

/**
 * Uses the Settings screen (frontend only) to disable both optional tiers so
 * analysis is deterministic local rules — no backend or network dependency.
 */
export async function useLocalRulesOnly(page: Page): Promise<void> {
  await tid(page, 'settings-link').click();
  await expect(tid(page, 'settings-screen')).toBeVisible();

  const remoteToggle = tid(page, 'settings-remote-toggle').locator('input');
  if (await remoteToggle.isChecked()) {
    await remoteToggle.uncheck();
  }
  const onDeviceToggle = tid(page, 'settings-on-device-toggle').locator('input');
  if (await onDeviceToggle.isChecked()) {
    await onDeviceToggle.uncheck();
  }

  await tid(page, 'settings-save-button').click();
  await expect(tid(page, 'settings-saved-message')).toHaveText('Settings saved.');
  await tid(page, 'back-home-link').click();
  await expect(tid(page, 'home-screen')).toBeVisible();
  // Wait for the Home ticker to load the saved settings + engine statuses.
  await expect(tid(page, 'engine-status-rules')).toBeVisible();
}

export async function analyze(page: Page, text: string): Promise<void> {
  await tid(page, 'message-input').fill(text);
  await tid(page, 'analyze-button').click();
}
