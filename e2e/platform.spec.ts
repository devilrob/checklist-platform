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

test('first setup, sign in and the example module', async ({ page }) => {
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
  await page.getByRole('button', { name: 'New article' }).click();
  await page.getByLabel('Title').fill('Reset a printer');
  await page.getByLabel('Text').fill('<b>Hold</b> the power button.');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: 'Reset a printer' })).toBeVisible();
  // Typed markup is shown as text.
  await expect(page.getByText('<b>Hold</b> the power button.')).toBeVisible();

  await page.getByRole('link', { name: 'System status' }).click();
  await expect(page.getByText('8.0.0-alpha.0')).toBeVisible();
  await expect(page.getByText('Running', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Audit' }).click();
  await expect(page.getByRole('cell', { name: 'kb.article.created' })).toBeVisible();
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
