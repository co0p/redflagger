import type { Page } from '@playwright/test';

export interface SeedSettings {
  remoteApiUrl: string;
  remoteEnabled: boolean;
  onDeviceEnabled: boolean;
}

/** AsyncStorage on web is localStorage under the raw key. */
export async function seedSettings(page: Page, settings: SeedSettings): Promise<void> {
  await page.addInitScript((value) => {
    window.localStorage.setItem('redflagger.settings.v1', JSON.stringify(value));
  }, settings);
}

export async function analyze(page: Page, text: string): Promise<void> {
  await page.getByTestId('message-input').fill(text);
  await page.getByTestId('analyze-button').click();
}
