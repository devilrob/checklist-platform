import { expect, type Page, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const email = 'admin@example.com';
const password = 'a-long-test-password';

async function signIn(page: Page) {
  await page.goto('/');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /Welcome/ })).toBeVisible();
}

test('first setup, sign in and the knowledge base', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');
  await page.getByLabel('Setup code').fill((await readFile('data/e2e/setup-code.txt', 'utf8')).trim());
  await page.getByLabel('Company name').fill('Example Co');
  await page.getByLabel('Your name').fill('Admin');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Create administrator' }).click();
  await signIn(page);

  await page.getByRole('link', { name: 'Knowledge Base' }).click();
  // The first article of an empty library.
  await expect(page.getByText('No articles.')).toBeVisible();
  await page.getByRole('link', { name: 'New article' }).click();
  await page.getByLabel('Title').fill('Reset a printer');
  await page.getByLabel('Problem', { exact: true }).fill('<b>Stuck</b> queue.');
  await page.getByLabel('Solution', { exact: true }).fill('Hold the **power** button.');
  const picture = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  await page.getByLabel('Upload a file').setInputFiles({ name: 'step.png', mimeType: 'image/png', buffer: picture });
  await expect(page.getByLabel('Name on this article')).toHaveValue('step.png');
  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Reset a printer' })).toBeVisible();
  // Typed markup is shown as text; Markdown is rendered.
  await expect(page.getByText('<b>Stuck</b> queue.')).toBeVisible();
  await expect(page.locator('strong', { hasText: 'power' })).toBeVisible();
  await expect.poll(() => page.getByRole('img', { name: 'step.png' }).evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1);

  // The address opens the article directly, and an edit keeps the earlier version.
  await page.reload();
  await page.getByRole('link', { name: 'Edit' }).click();
  await page.getByLabel('Title').fill('Restart a printer');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Version 1 · Reset a printer')).toBeVisible();
  await page.getByRole('link', { name: 'All articles' }).click();
  // Typed key by key: the filter lives in the address and must keep every letter.
  await page.getByLabel('Search').pressSequentially('powr');
  await expect(page).toHaveURL(/q=powr/);
  await expect(page.getByRole('link', { name: 'Restart a printer' })).toBeVisible();

  await page.getByRole('link', { name: 'System status' }).click();
  await expect(page.getByText('8.0.0-alpha.0')).toBeVisible();
  await expect(page.getByText('Running', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Audit' }).click();
  await expect(page.getByRole('cell', { name: 'kb.article.created' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a printer PIN from creation to the HP file', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await signIn(page);
  await page.getByRole('link', { name: 'Printer PINs' }).click();
  await page.getByRole('link', { name: 'Departments, email and settings' }).click();
  await page.getByLabel('Add: Department').fill('Accounting');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByLabel('Default domain').fill('example.com');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved.')).toBeVisible();

  await page.getByRole('link', { name: 'All people' }).click();
  await page.getByRole('link', { name: 'Add person' }).click();
  await expect(page.getByLabel('Domain')).toHaveValue('example.com');
  await page.getByLabel('First name').fill('Alex');
  await page.getByLabel('Last name').fill('Example');
  await page.getByLabel('Email', { exact: true }).fill('alex@example.com');
  await page.getByLabel('Department').selectOption({ label: 'Accounting' });
  await page.getByLabel('Email the PIN now').uncheck();
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Alex Example' })).toBeVisible();
  await expect(page.getByTestId('pin')).toHaveText('••••');
  await page.getByRole('button', { name: 'Show PIN' }).click();
  await expect(page.getByTestId('pin')).toHaveText(/^[0-9]{4}$/);
  await expect(page.getByText('printer.pin.revealed')).toBeVisible();

  await page.getByRole('link', { name: 'All people' }).click();
  await page.getByLabel('Select Alex Example').check();
  const saved = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export for HP' }).click();
  expect((await saved).suggestedFilename()).toMatch(/^Export_.*[.]zip$/);
  await expect(page.getByText('File downloaded.')).toBeVisible();
  expect(errors).toEqual([]);
});

test('fits a phone and follows the chosen language', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  await expect(page.getByRole('link', { name: 'Accounts and roles' })).toBeHidden();
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Español' }).click();
  await page.getByRole('link', { name: 'Cuentas y roles' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Cuentas y roles' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
