import { expect, test } from '@playwright/test';

import { analyze, seedSettings } from './helpers';

test.setTimeout(180_000);
test.slow();

test('the live remote LLM flags idealized praise as love-bombing', async ({ request, page }) => {
  const health = await request.get('http://127.0.0.1:8088/health');
  const body = health.ok() ? await health.json() : null;
  test.skip(body?.mode !== 'llm', 'Live 3B backend not reachable in llm mode');

  await seedSettings(page, {
    remoteApiUrl: 'http://localhost:8088',
    remoteEnabled: true,
    onDeviceEnabled: true,
  });
  await page.goto('/');

  await analyze(
    page,
    'You look so pretty. You are my dream. I love your eyes. You make me complete.',
  );

  await expect(page.getByTestId('flag-card-love-bombing')).toBeVisible({ timeout: 150_000 });
  await expect(page.getByTestId('result-source')).toHaveText('Remote LLM');
  await expect(page.getByTestId('result-model')).toHaveText(body.model);
  await expect(page.getByTestId('tier-status-detail-remote')).toContainText('Ran ·');
});
