import { expect, test } from '@playwright/test';

import { LOVE_BOMBING_SAMPLE, analyze, tid, useLocalRulesOnly } from './helpers';

test.describe('main use cases (frontend interactions only)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(tid(page, 'home-screen')).toBeVisible();
  });

  test('entering text shows a rated result with flag, confidence, explanation, and learning details', async ({
    page,
  }) => {
    await useLocalRulesOnly(page);
    await analyze(page, LOVE_BOMBING_SAMPLE);

    await expect(tid(page, 'risk-rating')).toHaveText('High risk');
    await expect(tid(page, 'risk-score')).toHaveText('50/100');
    await expect(tid(page, 'flag-card-love-bombing')).toBeVisible();
    await expect(tid(page, 'flag-severity-love-bombing')).toHaveText('High severity');
    await expect(tid(page, 'flag-confidence-love-bombing')).toHaveText(
      '75% confidence',
    );
    await expect(tid(page, 'result-source')).toHaveText('Local rules');
    await expect(tid(page, 'tier-status-detail-rules')).toHaveText('Ran · 1 flag');
    await expect(tid(page, 'tier-status-detail-on-device')).toHaveText('Skipped');
    await expect(tid(page, 'tier-status-detail-remote')).toHaveText('Skipped');
    await expect(tid(page, 'home-screen').getByText(/Grand declarations of love/)).toBeVisible();

    await tid(page, 'flag-expand-love-bombing').click();
    await expect(tid(page, 'flag-protection-love-bombing')).toBeVisible();
    await expect(tid(page, 'flag-examples-love-bombing')).toBeVisible();
  });

  test('neutral text gives a low-risk result with no flags', async ({ page }) => {
    await useLocalRulesOnly(page);
    await analyze(page, 'Hey, how was your weekend?');

    await expect(tid(page, 'risk-rating')).toHaveText('Low risk');
    await expect(tid(page, 'risk-score')).toHaveText('0/100');
    await expect(tid(page, 'flag-list-empty')).toHaveText('No red flags detected.');
  });

  const corpus = [
    ['negging', "You're cute for someone who doesn't try", 'negging'],
    ['gaslighting', "You're crazy, that never happened", 'gaslighting'],
    ['financial request', 'I need $500 urgently, can you help?', 'financial-request'],
    ['isolation', "You should stop talking to your friends, they don't care about you", 'isolation'],
  ] as const;

  for (const [name, text, category] of corpus) {
    test(`flags ${name}`, async ({ page }) => {
      await useLocalRulesOnly(page);
      await analyze(page, text);

      await expect(tid(page, `flag-card-${category}`)).toBeVisible();
    });
  }

  test('pasting from the clipboard fills the input', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.evaluate(() => navigator.clipboard.writeText('You are my soulmate'));

    await tid(page, 'paste-button').click();

    await expect(tid(page, 'message-input')).toHaveValue('You are my soulmate');
  });

  test('adjusting settings saves them and they persist when navigating back', async ({
    page,
  }) => {
    await tid(page, 'settings-link').click();
    await expect(tid(page, 'settings-screen')).toBeVisible();

    await tid(page, 'settings-api-url-input').fill('http://127.0.0.1:9');
    await tid(page, 'settings-token-input').fill('demo-token');

    const remoteToggle = tid(page, 'settings-remote-toggle').locator('input');
    const onDeviceToggle = tid(page, 'settings-on-device-toggle').locator('input');
    await remoteToggle.uncheck();
    await onDeviceToggle.uncheck();

    await tid(page, 'settings-save-button').click();
    await expect(tid(page, 'settings-saved-message')).toHaveText('Settings saved.');
    await expect(tid(page, 'settings-api-url-input')).toHaveValue('http://127.0.0.1:9');
    await expect(tid(page, 'settings-token-input')).toHaveValue('demo-token');
    await expect(remoteToggle).not.toBeChecked();
    await expect(onDeviceToggle).not.toBeChecked();

    await tid(page, 'back-home-link').click();
    await expect(tid(page, 'home-screen')).toBeVisible();
    await tid(page, 'settings-link').click();
    await expect(tid(page, 'settings-screen')).toBeVisible();

    await expect(tid(page, 'settings-api-url-input')).toHaveValue('http://127.0.0.1:9');
    await expect(tid(page, 'settings-token-input')).toHaveValue('demo-token');
    await expect(tid(page, 'settings-remote-toggle').locator('input')).not.toBeChecked();
    await expect(tid(page, 'settings-on-device-toggle').locator('input')).not.toBeChecked();
  });

  test('visits the main pages from home', async ({ page }) => {
    await tid(page, 'settings-link').click();
    await expect(tid(page, 'settings-screen')).toBeVisible();
    await tid(page, 'back-home-link').click();
    await expect(tid(page, 'home-screen')).toBeVisible();

    await tid(page, 'guide-link').click();
    await expect(tid(page, 'guide-screen')).toBeVisible();
    await expect(tid(page, 'guide-card-love-bombing')).toBeVisible();
    await expect(tid(page, 'guide-protection-love-bombing')).toBeVisible();
    await tid(page, 'back-home-link').click();
    await expect(tid(page, 'home-screen')).toBeVisible();
  });
});
