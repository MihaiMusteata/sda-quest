import { expect, test } from '@playwright/test';

test('level page: no horizontal page overflow, order task → stage → editor', async ({ page }) => {
  await page.goto('/learn/liste-simple/adauga-inceput');
  await expect(page.getByRole('heading', { name: 'Adaugă la început' })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
  const y = async (label: string) =>
    (await page.getByLabel(label, { exact: true }).boundingBox())!.y;
  if ((page.viewportSize()?.width ?? 0) < 1080) {
    expect(await y('Vizualizarea execuției')).toBeGreaterThan(0);
    expect(await y('Editor de cod')).toBeGreaterThan(await y('Vizualizarea execuției'));
  }
});

test('stage nodes stay at least 44 px wide on phones', async ({ page }) => {
  await page.goto('/learn/liste-simple/adauga-inceput');
  const node = page.locator('svg.stage-svg .nd .nb').first();
  await expect(node).toBeVisible();
  expect((await node.boundingBox())!.width).toBeGreaterThanOrEqual(44);
});
