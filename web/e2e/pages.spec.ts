import { expect, test } from '@playwright/test';

test('landing → start', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Începe' }).click();
  await expect(page).toHaveURL(/\/learn\/liste-simple\/adauga-inceput/);
});

test('map lists available and locked modules', async ({ page }) => {
  await page.goto('/map');
  await expect(page.getByRole('heading', { name: 'Liste simplu înlănțuite' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Stive și cozi' })).toBeVisible();
  await expect(page.getByText('în curând')).toHaveCount(5);
  await page.getByRole('link', { name: /Inversează lista/ }).click();
  await expect(page.getByRole('heading', { name: 'Inversează lista' })).toBeVisible();
});

test('theme toggle is remembered', async ({ page }) => {
  await page.goto('/map');
  await page.getByRole('button', { name: 'Dark (temă întunecată)' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('button', { name: 'Dark (temă întunecată)' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('unknown pages and levels show the 404', async ({ page }) => {
  await page.goto('/nu-exista');
  await expect(page.getByRole('heading', { name: /404/ })).toBeVisible();
  await page.goto('/learn/liste-simple/nu-exista');
  await expect(page.getByRole('heading', { name: /404/ })).toBeVisible();
});
