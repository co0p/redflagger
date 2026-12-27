import { expect, test } from '@playwright/test';

import { LOVE_BOMBING_SAMPLE, analyze, tid } from './helpers';

const remoteToken = process.env.REMOTE_API_TOKEN ?? '';

test.describe('deployed web app and remote LLM', () => {
  test('connects and analyzes through the remote tier', async ({ page }) => {
    test.setTimeout(240_000);
    if (!remoteToken) throw new Error('REMOTE_API_TOKEN is required for live remote verification');
    await page.goto('/');
    await expect(tid(page, 'home-screen')).toBeVisible();

    const remoteApiUrl = new URL('/api', page.url()).toString().replace(/\/$/, '');

    await tid(page, 'settings-link').click();
    await expect(tid(page, 'settings-screen')).toBeVisible();
    await expect(tid(page, 'settings-loading')).toBeHidden();
    await tid(page, 'settings-api-url-input').fill(remoteApiUrl);
    await tid(page, 'settings-token-input').fill(remoteToken);

    const remoteToggle = tid(page, 'settings-remote-toggle').locator('input');
    if (!(await remoteToggle.isChecked())) await remoteToggle.check();
    const onDeviceToggle = tid(page, 'settings-on-device-toggle').locator('input');
    if (await onDeviceToggle.isChecked()) await onDeviceToggle.uncheck();

    await tid(page, 'settings-check-connection').click();
    await expect(tid(page, 'settings-connection-result')).toContainText('Connected ·');
    await tid(page, 'settings-save-button').click();
    await expect(tid(page, 'settings-saved-message')).toHaveText('Settings saved.');
    await tid(page, 'back-home-link').click();
    await expect(tid(page, 'home-screen')).toBeVisible();
    await expect(tid(page, 'engine-status-detail-remote')).not.toHaveText('Offline', {
      timeout: 30_000,
    });

    await analyze(page, LOVE_BOMBING_SAMPLE);

    await expect(tid(page, 'result-source')).toHaveText('Remote LLM', {
      timeout: 180_000,
    });
    await expect(tid(page, 'result-model')).toHaveText(/.+/);
    await expect(tid(page, 'tier-status-detail-remote')).toHaveText(/Ran · \d+ flags?/, {
      timeout: 10_000,
    });
  });
});
