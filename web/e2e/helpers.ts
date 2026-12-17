import type { Page } from '@playwright/test';

/** Replaces the editor content (CodeMirror) and runs it. */
export async function runCode(page: Page, code: string) {
  await page.locator('.cm-content').click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Delete');
  await page.keyboard.insertText(code);
  await page.getByRole('button', { name: 'Rulează codul' }).click();
}

/** Animations off: the app honours prefers-reduced-motion (instant stage). */
export const fast = { reducedMotion: 'reduce' as const };
