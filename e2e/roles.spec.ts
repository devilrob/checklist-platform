import { expect, type Page, test } from '@playwright/test';

// Runs after platform.spec.ts, which creates the administrator and the data these accounts look at.
const admin = { email: 'admin@example.com', password: 'A-long-Test-Pass-9!' };
const temporary = 'Another-Long-Pass-7!';
const chosen = 'Third-Long-Pass-5!';

const everyone = ['/', '/checklist', '/checklist/history', '/network', '/network/closets', '/network/devices', '/network/history', '/inspections', '/inspections/history', '/knowledge', '/help'];
const operatorOnly = ['/notifications', '/notifications/history', '/provisioning', '/provisioning/history', '/provisioning/membership', '/inventory', '/inventory/notes', '/inventory/vulnerabilities', '/inventory/reports', '/inventory/sources', '/inventory/register', '/inventory/templates', '/knowledge/new', '/knowledge/pending', '/knowledge/settings'];
const adminOnly = ['/checklist/templates', '/checklist/settings', '/network/settings', '/inspections/closets', '/inspections/fields', '/inspections/settings',
  '/notifications/settings', '/notifications/templates', '/provisioning/settings', '/provisioning/new', '/notifications/new', '/printers', '/printers/new', '/printers/people', '/printers/history', '/printers/settings', '/inventory/settings',
  '/reports/audit', '/configuration/company', '/configuration/mail', '/configuration/accounts', '/configuration/groups', '/configuration/modules', '/configuration/backups', '/configuration/status'];

async function signIn(page: Page, email: string, password: string) {
  await page.goto('/');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

async function walk(page: Page, allowed: string[], refused: string[]) {
  const title = page.getByRole('heading', { level: 1 });
  for (const route of allowed) {
    await page.goto(route);
    await expect(title, route).toBeVisible();
    await expect(title, route).not.toHaveText('No access');
  }
  for (const route of refused) {
    await page.goto(route);
    await expect(title, route).toHaveText('No access');
  }
}

test('operators and viewers see only what their role allows', async ({ page }) => {
  test.setTimeout(150_000);
  const accounts = [
    { name: 'Olga Operator', email: 'operator@example.com', role: 'operator', allowed: [...everyone, ...operatorOnly], refused: adminOnly, menu: true },
    { name: 'Victor Viewer', email: 'viewer@example.com', role: 'viewer', allowed: everyone, refused: [...operatorOnly, ...adminOnly], menu: false },
  ];

  await signIn(page, admin.email, admin.password);
  await expect(page.getByRole('navigation', { name: 'Menu' })).toBeVisible();
  await page.goto('/configuration/accounts');
  for (const account of accounts) {
    await page.getByRole('button', { name: 'New account' }).click();
    const panel = page.getByRole('complementary', { name: 'New account' });
    await panel.getByLabel('Name', { exact: true }).fill(account.name);
    await panel.getByLabel('Email').fill(account.email);
    await panel.getByRole('button', { name: account.role === 'operator' ? 'Operator' : 'Viewer' }).click();
    await panel.getByLabel('Temporary password').fill(temporary);
    await panel.getByRole('button', { name: 'Create the account' }).click();
    await expect(panel).toHaveCount(0);
    await expect(page.getByRole('cell', { name: account.email })).toBeVisible();
  }

  // Somebody added by mistake is taken away again; the account in use cannot be.
  await page.getByRole('button', { name: 'New account' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Mia Mistake');
  await page.getByLabel('Email', { exact: true }).fill('mistake@example.com');
  await page.getByLabel('Temporary password').fill(temporary);
  await page.getByRole('button', { name: 'Create the account' }).click();
  await page.getByRole('button', { name: 'Mia Mistake' }).click();
  await page.getByRole('button', { name: 'Delete the account' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete the account' }).click();
  await expect(page.getByRole('cell', { name: 'mistake@example.com' })).toHaveCount(0);
  await page.getByRole('row', { name: new RegExp(admin.email) }).getByRole('button').click();
  await expect(page.getByText('This is your account')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Delete the account' })).toHaveCount(0);

  for (const account of accounts) {
    await page.context().clearCookies();
    await signIn(page, account.email, temporary);
    await page.getByLabel('Current password').fill(temporary);
    await page.getByLabel('New password').fill(chosen);
    await page.getByRole('button', { name: 'Change password' }).click();
    const menu = page.getByRole('navigation', { name: 'Menu' });
    await expect(menu.getByRole('link', { name: 'Checklist' })).toBeVisible();
    await expect(menu.getByRole('link', { name: 'Inventory' })).toHaveCount(account.menu ? 1 : 0);
    await expect(menu.getByRole('link', { name: 'Accounts and roles' })).toHaveCount(0);
    await walk(page, account.allowed, account.refused);
    // Who may only read lands on the history instead of an empty form.
    for (const module of ['checklist', 'inspections']) {
      await page.goto(`/${module}`);
      await expect(page).toHaveURL(new RegExp(account.role === 'viewer' ? `/${module}/history$` : `/${module}$`));
    }
    // The excerpt keeps what was typed: a ">" inside a line is text, not a quote mark.
    await page.goto('/knowledge');
    await expect(page.getByText('<b>Stuck</b> queue.', { exact: false })).toBeVisible();
    // Who writes but does not publish is told so before typing over a published article.
    if (account.role === 'operator') {
      await page.getByRole('link', { name: 'Restart a printer' }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'Restart a printer' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Edit' })).toHaveCount(0);
      await page.goto(`${page.url()}/edit`);
      await expect(page.getByText('Your role does not allow this.')).toBeVisible();
      await expect(page.getByLabel('Title')).toHaveCount(0);
    }
  }
});

test('who may only look at groups still reaches the history of their changes', async ({ page }) => {
  await page.route('**/api/auth/me', async (route) => {
    const response = await route.fetch();
    const body = await response.json() as { permissions?: string[] };
    await route.fulfill({ response, json: { ...body, ...(body.permissions && { permissions: ['provisioning.review'] }) } });
  });
  await signIn(page, admin.email, admin.password);
  await expect(page.getByRole('navigation', { name: 'Menu' })).toBeVisible();
  await page.goto('/provisioning/history');
  await expect(page.getByRole('region', { name: 'Group changes' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Now', exact: true })).toHaveCount(0);
  await page.goto('/provisioning');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('No access');
  // The screen keeps asking: a request under way when the test ends is not a failure.
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('who manages groups but not the settings still says which directory groups may get in', async ({ page }) => {
  await page.route('**/api/auth/me', async (route) => {
    const response = await route.fetch();
    const body = await response.json() as { permissions?: string[] };
    await route.fulfill({ response, json: { ...body, ...(body.permissions && { permissions: ['groups.manage'] }) } });
  });
  await signIn(page, admin.email, admin.password);
  await expect(page.getByRole('navigation', { name: 'Menu' })).toBeVisible();
  await page.goto('/configuration/security?section=directory');
  await expect(page.getByLabel('Find a group by its name')).toBeVisible();
  await expect(page.getByLabel('Domain controller')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Rules for everyone' })).toHaveCount(0);
  // The screen keeps asking: a request under way when the test ends is not a failure.
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});
