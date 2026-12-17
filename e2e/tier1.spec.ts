import { expect, test } from '@playwright/test';

import { analyze, seedSettings } from './helpers';

// Point remote at an unreachable port so the remote tier is skipped and these
// Tier-1 assertions stay fast and deterministic.
const offlineSettings = {
  remoteApiUrl: 'http://127.0.0.1:9',
  remoteEnabled: true,
  onDeviceEnabled: true,
};

test.beforeEach(async ({ page }) => {
  await seedSettings(page, offlineSettings);
  await page.goto('/');
});

test('flags love-bombing via local rules', async ({ page }) => {
  await analyze(page, "You're my soulmate, I've never felt this way after one day");

  await expect(page.getByTestId('risk-rating')).toHaveText('High risk');
  await expect(page.getByTestId('flag-card-love-bombing')).toBeVisible();
  await expect(page.getByTestId('flag-severity-love-bombing')).toHaveText('High severity');
  await expect(page.getByText(/Grand declarations of love/)).toBeVisible();
  await expect(page.getByTestId('tier-status-detail-rules')).toHaveText('Ran · 1 flag');
  await expect(page.getByTestId('tier-status-detail-remote')).toHaveText('Skipped');
});

test('neutral text is low risk with no flags', async ({ page }) => {
  await analyze(page, 'Hey, how was your weekend?');

  await expect(page.getByTestId('risk-rating')).toHaveText('Low risk');
  await expect(page.getByTestId('flag-list-empty')).toHaveText('No red flags detected.');
});

const corpus = [
  ['negging', "You're cute for someone who doesn't try", 'negging'],
  ['gaslighting', "You're crazy, that never happened", 'gaslighting'],
  ['financial request', 'I need $500 urgently, can you help?', 'financial-request'],
  ['isolation', "You should stop talking to your friends, they don't care about you", 'isolation'],
] as const;

for (const [name, text, category] of corpus) {
  test(`flags ${name}`, async ({ page }) => {
    await analyze(page, text);

    await expect(page.getByTestId(`flag-card-${category}`)).toBeVisible();
  });
}

test('pastes clipboard text into the input', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.evaluate(() => navigator.clipboard.writeText('You are my soulmate'));

  await page.getByTestId('paste-button').click();

  await expect(page.getByTestId('message-input')).toHaveValue('You are my soulmate');
});
