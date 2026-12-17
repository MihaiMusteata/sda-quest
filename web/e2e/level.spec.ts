import { expect, test } from '@playwright/test';
import { fast, runCode } from './helpers.ts';

test.use(fast);

test('prototype scenario: the wrong demo code puts 7 at the end and marks the mistake', async ({
  page,
}) => {
  await page.goto('/learn/liste-simple/adauga-inceput');
  await expect(page.getByRole('heading', { name: 'Adaugă la început' })).toBeVisible();
  await expect(page.getByText('Codul din editor e o încercare greșită de exemplu')).toBeVisible();
  await page.getByRole('button', { name: 'Rulează codul' }).click();
  const stage = page.locator('svg.stage-svg');
  await expect(
    page.getByRole('alert').filter({ hasText: 'Aici trebuia să fie 7, nu 3.' }),
  ).toBeVisible();
  await expect(stage.locator('text=trebuia 7')).toHaveCount(1);
  await expect(stage.locator('.ghost.bad')).toHaveCount(4);
  await expect(page.getByText('Lista ta: 3 → 5 → 8 → 7')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pas cu pas' })).toBeVisible();
});

test('solving a level gives 3 stars and links to the next level', async ({ page }) => {
  await page.goto('/learn/liste-simple/adauga-inceput');
  await runCode(
    page,
    'void adaugaInceput(Node*& head, int val) {\n  Node* nou = new Node;\n  nou->data = val;\n  nou->next = head;\n  head = nou;\n}',
  );
  await expect(page.getByText('Nivel completat')).toBeVisible();
  await expect(page.getByLabel('3 din 3 stele')).toBeVisible();
  await expect(page.getByText('+40 XP')).toBeVisible();
  await expect(page.getByText('40 / 200 XP')).toBeVisible();
  await page.getByRole('link', { name: 'Nivelul următor' }).click();
  await expect(page).toHaveURL(/adauga-final/);
});

test('segfault shows the red pointer, the NULL box and the line', async ({ page }) => {
  await page.goto('/learn/liste-simple/inverseaza');
  await runCode(
    page,
    'void inverseaza(Node*& head) {\nNode* p = head;\nwhile (p != NULL) p = p->next;\np->next = head;\n}',
  );
  await expect(
    page.getByText('Linia 4: Segmentation fault: p este NULL, deci nu are câmpuri').first(),
  ).toBeVisible();
  await expect(page.locator('svg.stage-svg .nullbox')).toHaveCount(1);
});

test('compile errors point at the line', async ({ page }) => {
  await page.goto('/learn/liste-simple/lungime');
  await runCode(page, 'int lungime(Node* head) {\n  int n = 0\n  return n;\n}');
  await expect(page.getByRole('status').filter({ hasText: 'Linia 2: Lipsește „;”' })).toBeVisible();
  await expect(page.locator('.cm-exec-err')).toHaveCount(1);
});

test('demo runs the reference without changing the editor; hints are progressive', async ({
  page,
}) => {
  await page.goto('/learn/liste-simple/adauga-final');
  const before = await page.locator('.cm-content').innerText();
  await page.getByRole('button', { name: 'Vezi demonstrația' }).click();
  await expect(page.getByText('Demonstrația s-a încheiat.')).toBeVisible();
  expect(await page.locator('.cm-content').innerText()).toBe(before);
  await page.getByRole('button', { name: 'Indiciu 0/3' }).click();
  await expect(page.getByRole('list', { name: 'Indicii' }).locator('li')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Indiciu 1/3' })).toBeVisible();
});

test('stack levels use the vertical visualizer', async ({ page }) => {
  await page.goto('/learn/stive-cozi/push');
  await runCode(page, 'void push(Node*& top, int val) {\n  top = new Node{val, top};\n}');
  await expect(page.getByText('Nivel completat')).toBeVisible();
  await expect(page.locator('svg.stage-svg .tag text', { hasText: 'top' })).toHaveCount(1);
});

test('drafts survive a reload; Reset restores the starter', async ({ page }) => {
  await page.goto('/learn/liste-simple/lungime');
  await page.locator('.cm-content').click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.insertText('// ciornă');
  await page.waitForTimeout(600);
  await page.reload();
  await expect(page.locator('.cm-content')).toHaveText('// ciornă');
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(page.locator('.cm-content')).toContainText('int lungime(Node* head)');
});
