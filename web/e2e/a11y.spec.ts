import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

for (const path of [
  '/',
  '/map',
  '/learn/liste-simple/adauga-inceput',
  '/learn/stive-cozi/enqueue',
  '/login',
]) {
  for (const theme of ['light', 'dark'] as const) {
    test(`axe: ${path} (${theme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      // .cm-scroller: false positive — the CodeMirror content inside it is focusable (contenteditable)
      const r = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .disableRules(['scrollable-region-focusable'])
        .analyze();
      const summary = r.violations.map(
        (v) =>
          `${v.id}: ${v.nodes
            .map((n) => n.target.join(' '))
            .slice(0, 3)
            .join(' | ')}`,
      );
      expect(summary).toEqual([]);
    });
  }
}
