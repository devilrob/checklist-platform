import { expect, type Page, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const email = 'admin@example.com';
const password = 'A-long-Test-Pass-9!';

async function signIn(page: Page) {
  await page.goto('/');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /Welcome/ })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Summary' }).getByRole('link', { name: /^Checklist/ })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Summary' }).getByRole('link', { name: /Network/ })).toBeVisible();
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
  // Leaving before the answer arrives cancels the request on a slow start and leaves the setup form up.
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await signIn(page);

  // A new installation says what is left to set up, with a link to each.
  await expect(page.getByRole('region', { name: 'First steps' }).getByRole('link', { name: 'Set up mail' })).toBeVisible();
  await page.getByRole('link', { name: 'Knowledge Base' }).click();
  // The first article of an empty library.
  await expect(page.getByText('No articles.')).toBeVisible();
  await page.getByRole('link', { name: 'New article' }).first().click();
  await page.getByLabel('Title').fill('Reset a printer');
  await page.getByLabel('Problem', { exact: true }).fill('<b>Stuck</b> queue.');
  await page.getByLabel('Solution', { exact: true }).fill('Hold the **power** button.');
  const picture = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  await expect(page.getByRole('complementary', { name: 'How it will be read' }).locator('strong', { hasText: 'power' })).toBeVisible();
  await page.getByLabel('Upload a file').setInputFiles({ name: 'step.png', mimeType: 'image/png', buffer: picture });
  await expect(page.getByLabel('Name on this article')).toHaveValue('step.png');
  await expect(page.getByRole('button', { name: /^Everybody/ })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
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
  const earlier = page.getByRole('listitem').filter({ hasText: 'Version 1 · Reset a printer' });
  await earlier.getByRole('button', { name: 'Read' }).click();
  await expect(earlier.getByText('Hold the power button.')).toBeVisible();
  // Somebody it did not help takes it to Pending, until it is looked at.
  await page.getByRole('group', { name: 'Did it help?' }).getByRole('button', { name: /^No/ }).click();
  await page.getByRole('link', { name: 'Pending', exact: true }).click();
  await expect(page.getByRole('button', { name: /Did not help.*1 article/ })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('link', { name: 'Restart a printer' }).click();
  await page.getByRole('button', { name: 'It is still right' }).click();
  await expect(page.getByRole('region', { name: 'What is left to do' })).toHaveCount(0);

  // Taken away from the readers it is a draft, and publishing it is one button.
  await page.getByRole('button', { name: 'Take away from readers' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Take away from readers' }).click();
  await page.getByRole('region', { name: 'What is left to do' }).getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByText('Everybody with access to the Knowledge Base')).toBeVisible();
  // A category is made in Settings and becomes a button of the library once an article has it.
  await page.getByRole('link', { name: 'All articles' }).click();
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await page.getByLabel('New category').fill('Hardware');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByText('Hardware · 0 articles')).toBeVisible();
  await page.getByRole('button', { name: 'Files', exact: true }).click();
  await expect(page.getByText(/MB used of 2,048 MB/)).toBeVisible();
  await page.getByRole('link', { name: 'Restart a printer' }).click();
  await page.getByRole('link', { name: 'Edit' }).click();
  await page.getByLabel('Category').selectOption({ label: 'Hardware' });
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('link', { name: 'All articles' }).click();
  await page.getByRole('button', { name: 'Hardware (1)' }).click();
  await expect(page).toHaveURL(/category=/);
  // Typed key by key: the filter lives in the address and must keep every letter.
  await page.getByLabel('Search').pressSequentially('powr');
  await expect(page).toHaveURL(/q=powr/);
  await expect(page.getByRole('link', { name: 'Restart a printer' })).toBeVisible();

  await page.getByRole('link', { name: 'System status' }).click();
  await expect(page.getByRole('status').filter({ hasText: '8.0.0-alpha.0' })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Background worker' })).toContainText('working');
  await page.getByRole('button', { name: 'Updates and system' }).click();
  // Updates are not set up in the test server: the card says so instead of offering a button.
  await expect(page.getByRole('heading', { name: 'Updates' })).toBeVisible();
  await expect(page.getByText(/Updates are not set up on this server/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Update now' })).toHaveCount(0);

  await page.getByRole('link', { name: 'Audit' }).click();
  await expect(page.getByRole('cell', { name: 'Knowledge Base: article created' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a printer PIN from creation to the HP file', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await signIn(page);
  await page.getByRole('link', { name: 'Printer PINs' }).click();
  await expect(page.getByText('Nobody has a PIN yet.')).toBeVisible();
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  const sections = page.getByRole('navigation', { name: 'Settings' });
  await sections.getByRole('button', { name: 'Printers and PIN' }).click();
  await page.getByLabel('Usual domain').fill('example.com');
  // Another section and back: what was typed is still there. The email is drawn while it is written.
  await sections.getByRole('button', { name: 'The email' }).click();
  await page.getByLabel('Message').fill('Hello {{first_name}}, {{pincode}}');
  await expect(page.getByText('Hello Alex,')).toBeVisible();
  await expect(page.getByText('would be emailed as nothing: {{pincode}}')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Use this text' })).toBeDisabled();
  await sections.getByRole('button', { name: 'Printers and PIN' }).click();
  await expect(page.getByLabel('Usual domain')).toHaveValue('example.com');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved.')).toBeVisible();

  // The first department is made with the first person. Without a mail server nothing can be emailed, and that is said.
  await page.getByRole('link', { name: 'Add person' }).click();
  await page.getByLabel('First name').fill('Alex');
  await page.getByLabel('Last name').fill('Example');
  await page.getByLabel('Email', { exact: true }).fill('alex@example.com');
  await page.getByLabel('New department').fill('Accounting');
  await expect(page.getByText('example.com\\alexexample')).toBeVisible();
  await expect(page.getByText('The mail server is not set up')).toBeVisible();
  await expect(page.getByLabel('Email the PIN now')).toBeDisabled();
  await page.getByRole('button', { name: 'Create' }).click();
  const panel = page.getByRole('complementary');
  await expect(panel.getByRole('heading', { name: 'Alex Example' })).toBeVisible();
  await expect(panel.getByTestId('pin')).toHaveText('••••');
  await panel.getByRole('button', { name: 'Show PIN' }).click();
  await expect(panel.getByTestId('pin')).toHaveText(/^[0-9]{4}$/);
  await panel.getByText('History', { exact: true }).click();
  await expect(panel.getByText('PIN seen')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);

  // Now says who is left. One button for all of them.
  await page.getByRole('link', { name: 'Now', exact: true }).click();
  const left = page.getByRole('group', { name: 'What is left to do' });
  await expect(left.getByRole('button', { name: /The printers do not know them yet.*1 person/ })).toHaveAttribute('aria-pressed', 'true');
  const saved = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download the file for HP (1)' }).click();
  // The file is not encrypted, so the screen asks first.
  await page.getByRole('dialog').getByRole('button', { name: 'Download the file for HP' }).click();
  expect((await saved).suggestedFilename()).toMatch(/^Export_.*[.]zip$/);
  // It says what to do with the file, and stays there although nobody is left in that list.
  await expect(page.getByRole('list', { name: 'What to do with the file' })).toContainText('Delete the file');
  const repeated = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download it again' }).click();
  expect((await repeated).suggestedFilename()).toMatch(/^Export_.*[.]zip$/);
  await expect(page.getByText('The printers know everybody.')).toBeVisible();
  // Each list opens from its button, back and forth.
  for (const [name, on] of [[/They do not have their PIN yet/, 'person'], [/The printers do not know them yet/, 'printers'], [/They do not have their PIN yet/, 'person'], [/The printers do not know them yet/, 'printers']] as const) {
    await left.getByRole('button', { name }).click();
    await expect(page).toHaveURL(new RegExp(`do=${on}`));
    await expect(left.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
  }
  await left.getByRole('button', { name: /They do not have their PIN yet/ }).click();
  await expect(page.getByRole('button', { name: 'Email their PIN (1)' })).toBeDisabled();
  await page.getByRole('button', { name: 'It is already done' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'It is already done' }).click();
  await expect(page.getByText('there is nothing to do.')).toBeVisible();

  // A new name: the printers need it again, the person does not.
  await page.getByRole('link', { name: 'People', exact: true }).click();
  await expect(page.getByRole('row', { name: /Alex Example/ })).toContainText('Ready');
  await page.getByRole('button', { name: 'Alex Example' }).click();
  await panel.getByText('Their data').click();
  await panel.getByLabel('Last name').fill('Sample');
  await panel.getByRole('button', { name: 'Save' }).click();
  await expect(panel.getByText('they need it again')).toBeVisible();
  await expect(page.getByRole('row', { name: /Alex Sample/ })).toContainText('Not in the printers');
  // Saving drew the form again, and the panel still closes with the keyboard.
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await page.getByRole('button', { name: 'Without their PIN' }).click();
  await expect(page.getByText('Nobody matches.')).toBeVisible();
  await page.getByRole('button', { name: 'All', exact: true }).click();

  // An email on its way is asked about again until it is known how it went.
  let asked = 0;
  await page.route(/api\/printers\/users\/[0-9a-f-]{36}$/, async (route) => {
    const response = await route.fetch();
    asked += 1;
    await route.fulfill({ response, json: { ...await response.json() as object, ...(asked === 1 ? { toldAt: null, mail: 'sending' } : { toldAt: null, mail: 'failed', mailError: '550 no such mailbox' }) } });
  });
  await page.getByRole('button', { name: 'Alex Sample' }).click();
  await expect(panel.getByText('550 no such mailbox')).toBeVisible({ timeout: 15_000 });
  await page.unrouteAll();
  await page.keyboard.press('Escape');

  // Several at once, the trash and back.
  await page.getByLabel('Select Alex Sample').check();
  await page.getByRole('region', { name: '1 selected' }).getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('Nobody has a PIN yet.')).toBeVisible();
  await page.getByRole('link', { name: 'History', exact: true }).click();
  await expect(page.getByRole('row', { name: /Moved to the trash/ })).toContainText('Alex Sample');
  await page.getByRole('button', { name: 'Trash' }).click();
  await page.getByRole('button', { name: 'Recover: Alex Sample' }).click();
  await expect(page.getByText('The trash is empty.')).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ['', '/new', '/people', '/history', '/settings?section=email']) {
    await page.goto(`/printers${path}`);
    await expect(page.getByRole('heading', { level: 1, name: 'Printer PINs' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
  }
  expect(errors).toEqual([]);
});

test('network status from LibreNMS', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const device = (id: number, name: string, up: boolean) => ({ device_id: id, hostname: name, hardware: 'Cisco switch', status: up, last_polled: new Date().toISOString() });
  const librenms = createServer((request, response) => {
    if (request.headers['x-auth-token'] !== 'test-librenms-token') return void response.writeHead(401).end();
    const path = request.url!.split('?')[0];
    const body = path === '/api/v0/devices' ? { devices: [device(1, 'core-1', true), device(2, 'core-2', false)] }
      : path === '/api/v0/devicegroups' ? { groups: [{ id: 1, name: 'PDU' }] }
        : path === '/api/v0/devicegroups/1' ? { devices: [{ device_id: 3, hostname: 'idf-04pdu-01', location: 'IDF04M', status: true, last_polled: new Date().toISOString() }] }
          : { sensors: [{ sensor_id: 1, device_id: 3, sensor_class: 'temperature', sensor_current: 45, sensor_limit: 40 }], health: [] };
    response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(body));
  });
  await new Promise<void>((resolve) => librenms.listen(0, '127.0.0.1', resolve));

  await signIn(page);
  await page.getByRole('link', { name: 'Network status' }).click();
  await expect(page.getByText('LibreNMS is not connected yet')).toBeVisible();
  await page.getByRole('main').getByRole('link', { name: 'Connect' }).click();
  await page.getByLabel('Address').fill(`http://127.0.0.1:${(librenms.address() as { port: number }).port}`);
  // Saving tries it: a refused token is said there, not at the next check.
  await page.getByLabel('API token').fill('wrong-token');
  await page.getByRole('button', { name: 'Save and try it' }).click();
  await expect(page.getByText('It was saved, but it does not connect:')).toBeVisible();
  await expect(page.getByText('LibreNMS rejected the token.')).toBeVisible();
  await page.getByLabel('API token').fill('test-librenms-token');
  await expect(page.getByText('LibreNMS rejected the token.')).toBeHidden();
  await page.getByRole('button', { name: 'Save and try it' }).click();
  await expect(page.getByText('Connected: LibreNMS lists 2 devices.')).toBeVisible();
  await page.getByRole('button', { name: 'Preview' }).click();
  await expect(page.getByText('2 of 2 devices would be watched')).toBeVisible();
  await page.getByText('Names and patterns').click();
  await page.getByLabel('Switch name patterns').fill('(');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Check this value. (Switch name patterns)')).toBeVisible();

  // Everything that needs a look is in one list, in words, and one opens beside it.
  await page.getByRole('link', { name: 'See the network' }).click();
  await expect(page.getByRole('row', { name: /core-2.*Problem.*Does not answer/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /idf-04pdu-01.*Temperature too high: 113 °F \(limit 104 °F\).*IDF04M/ })).toBeVisible();
  const choose = page.getByRole('group', { name: 'Show' });
  await expect(choose.getByRole('button', { name: /Switches and firewalls/ })).toContainText('1 of 2 fine');
  await choose.getByRole('button', { name: /Power/ }).click();
  await expect(page.getByRole('row', { name: /core-2/ })).toHaveCount(0);
  await choose.getByRole('button', { name: /Needs a look/ }).click();
  const opener = page.getByRole('button', { name: 'core-2' });
  const panel = page.getByRole('complementary', { name: 'Device: core-2' });
  for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    await opener.click();
    await expect(panel.getByText('Check that it has power and that its cable is connected.')).toBeInViewport();
    await expect(panel.getByRole('link', { name: 'Open in LibreNMS' })).toHaveAttribute('href', /\/device\/device=2\/$/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(opener).toBeFocused();
  }
  for (const route of ['/network', '/network/closets', '/network/devices', '/network/history', '/network/settings']) {
    await page.goto(route);
    await expect(page.getByRole('heading', { level: 1, name: 'Network status' })).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect([route, await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)]).toEqual([route, 0]);
  }
  await page.setViewportSize({ width: 1280, height: 720 });

  await page.goto('/network/closets');
  await page.getByRole('button', { name: /IDF04M/ }).click();
  await page.getByRole('complementary', { name: /IDF04M/ }).getByRole('link', { name: 'idf-04pdu-01' }).click();
  await expect(page.getByRole('complementary', { name: 'Device: idf-04pdu-01' }).getByText('Look at the ventilation')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Power (1)' })).toBeVisible();

  // A device is left out, and brought back, from its own panel.
  page.on('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'core-2' }).click();
  await panel.getByRole('button', { name: 'Stop watching it' }).click();
  await expect(panel.getByText('An administrator took it out')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Not watched (1)' })).toBeVisible();
  await panel.getByRole('button', { name: 'Watch it again' }).click();
  await expect(panel.getByText('Does not answer')).toBeVisible();

  await page.getByRole('link', { name: 'History', exact: true }).click();
  await page.getByRole('row').nth(1).getByRole('button').click();
  await expect(page.getByRole('complementary').filter({ hasText: 'core-2' })).toContainText('Does not answer');

  // The hours are the company's, like the day, wherever the browser is.
  await page.route('**/api/network/history/*', async (route) => {
    const response = await route.fetch();
    const day = await response.json() as { problems: object[] };
    await route.fulfill({ response, json: { zone: 'Pacific/Kiritimati', problems: [{ ...day.problems[0], from: '2026-01-05T11:30:00.000Z', to: '2026-01-05T11:30:00.000Z' }] } });
  });
  await page.reload();
  await expect(page.getByRole('complementary').getByText(/0?1:30 AM/)).toBeVisible();

  // One device with a good reading does not vouch for another that gives none.
  await page.route('**/api/network/overview', async (route) => {
    const response = await route.fetch();
    const data = await response.json() as { latest: { network: object; power: { devices: object[] } } };
    const [pdu] = data.latest.power.devices;
    const devices = [{ ...pdu, status: 'ok' }, { ...pdu, deviceId: '99', status: 'unsupported' }];
    await route.fulfill({ response, json: { ...data, attention: [], latest: { ...data.latest, power: { ...data.latest.power, status: 'ok', devices } } } });
  });
  await page.goto('/network');
  await expect(page.getByText('1 PDU or UPS gives no reading, so it is not verified.')).toBeVisible();
  await expect(page.getByText('Everything is fine.')).toHaveCount(0);
  await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: /Switches and firewalls/ }).click();
  await expect(page.getByText('Everything is fine.')).toBeVisible();

  // What an old check said is not how things are now.
  await page.route('**/api/network/overview', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json() as object), old: true, attention: [] } });
  });
  await page.goto('/network');
  await expect(page.getByText(/^The last check is from/)).toBeVisible();
  await expect(page.getByText('Everything is fine.')).toHaveCount(0);
  await page.getByRole('link', { name: 'Closets', exact: true }).click();
  await expect(page.getByRole('button', { name: /IDF04.*Not verified.*Old reading/ })).toBeVisible();
  await expect(page.getByText('Fine', { exact: true })).toHaveCount(0);
  await page.goto('/');
  await expect(page.getByText('Old check')).toBeVisible();
  // A part that cannot be read is said, and asks for a look: it is never taken for fine.
  await page.route('**/api/network/overview', (route) => route.fulfill({ status: 500, json: { error: 'internal' } }));
  await page.reload();
  await expect(page.getByRole('region', { name: 'Summary' }).getByRole('link', { name: /Network/ })).toContainText('Could not be read');
  await expect(page.getByRole('status').filter({ hasText: /need.? a look/ })).toBeVisible();
  // The screen keeps asking: a request under way when the test ends is not a failure.
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  librenms.close();
  expect(errors).toEqual([]);
});

test('a checklist from writing it to its report', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await signIn(page);
  await page.getByRole('link', { name: 'Checklist', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Checklist' })).toBeVisible();
  await expect(page.getByText('There is no checklist to run yet.')).toBeVisible();
  await page.getByRole('link', { name: 'Create a checklist' }).click();
  await page.getByRole('button', { name: 'Create a checklist' }).click();

  await page.getByLabel('Point', { exact: true }).fill('Check the backups');
  await page.getByLabel('Must be answered').check();
  // Enter goes on to the next point.
  await page.getByLabel('Point', { exact: true }).press('Enter');
  await expect(page.getByLabel('Point', { exact: true }).nth(1)).toBeFocused();
  await page.keyboard.type('Check the printers');
  // Also when the new point goes between two others.
  await page.getByLabel('Point', { exact: true }).first().press('Enter');
  await expect(page.getByLabel('Point', { exact: true }).nth(1)).toBeFocused();
  await expect(page.getByLabel('Point', { exact: true }).nth(1)).toHaveValue('');
  await page.getByRole('button', { name: 'Remove point: 2' }).click();
  await expect(page.getByLabel('Point', { exact: true }).nth(1)).toHaveValue('Check the printers');
  // A long address says only where it goes, and nothing runs over what is beside it.
  await page.getByText(/time and link/).first().click();
  await page.getByLabel('Link (optional)').first().fill(`https://sso.example.com/Account/Login?ReturnUrl=${'%2Fconnect%2Fauthorize'.repeat(12)}`);
  await expect(page.getByText(/time and link · sso\.example\.com$/)).toBeVisible();
  await page.getByLabel('Name', { exact: true }).fill('Morning round');
  await page.getByRole('button', { name: 'Every day' }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  // Saving again changes it; it does not make another one.
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Back to the list' }).click();
  await expect(page.getByRole('row', { name: /Morning round/ })).toHaveCount(1);
  await expect(page.getByRole('cell', { name: 'Every day' })).toBeVisible();
  await page.getByRole('button', { name: 'New checklist' }).click();
  await page.getByLabel('Point', { exact: true }).fill('Check the cameras');
  await page.getByLabel('Name', { exact: true }).fill('Cameras');
  await page.getByRole('button', { name: 'Only when needed' }).click();
  await expect(page.getByLabel('Due time')).toBeHidden();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();

  // The one that is due opens by itself; the other says it is not due.
  await page.getByRole('link', { name: 'Today', exact: true }).click();
  const tile = (name: string) => page.getByRole('group', { name: 'Choose a checklist' }).getByRole('button', { name });
  await expect(tile('Morning round')).toHaveAttribute('aria-pressed', 'true');
  await expect(tile('Morning round')).toContainText('To do');
  await expect(tile('Cameras')).toContainText('Not due today');
  await page.getByRole('group', { name: 'Check the backups' }).getByRole('button', { name: 'OK' }).click();
  await page.getByRole('button', { name: 'Go to the next one' }).click();
  await expect(page.getByRole('group', { name: 'Check the printers' }).getByRole('button', { name: 'OK' })).toBeFocused();
  await page.getByRole('group', { name: 'Check the printers' }).getByRole('button', { name: 'Failed' }).click();
  await page.getByLabel('Add a file').setInputFiles({ name: 'proof.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') });
  await expect(page.getByText('proof.png')).toBeVisible();
  // Nothing can be changed while it is being sent: what is refused or accepted is what is on the screen.
  const note = page.getByLabel('Note (say what failed)');
  let answerNow = () => {};
  const held = new Promise<void>((resolve) => { answerNow = resolve; });
  await page.route('**/api/checklist/submissions', async (route) => { await held; await route.continue(); }, { times: 1 });
  await page.getByRole('button', { name: 'Send checklist' }).click();
  await expect(note).toBeDisabled();
  answerNow();
  await expect(page.getByText('Write what failed.')).toBeVisible();
  await expect(note).toBeFocused();
  await note.fill('Out of toner');

  // Going to another checklist at once loses nothing, and neither does a reload.
  await tile('Cameras').click();
  await expect(page.getByRole('group', { name: 'Check the cameras' })).toBeVisible();
  await tile('Morning round').click();
  await expect(note).toHaveValue('Out of toner');
  await expect(page.getByText('proof.png')).toBeVisible();
  await expect(tile('Morning round')).toContainText('2 of 2 answered');
  // Nothing can be answered before the draft arrives: it would be saved over it.
  let draftNow = () => {};
  const waiting = new Promise<void>((resolve) => { draftNow = resolve; });
  await page.route('**/api/checklist/templates/*/draft', async (route) => { await waiting; await route.continue(); }, { times: 1 });
  await page.reload();
  await expect(page.getByRole('group', { name: 'Check the backups' }).getByRole('button', { name: 'OK' })).toBeDisabled();
  draftNow();
  await expect(page.getByText('Your earlier draft was restored.')).toBeVisible();
  await expect(note).toHaveValue('Out of toner');

  await page.getByRole('button', { name: 'Send checklist' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /Morning round/ })).toBeVisible();
  await expect(page.getByText('Report ready')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('No email sent')).toBeVisible();
  await expect(page.getByText('Out of toner')).toBeVisible();
  const pdf = await page.request.get(await page.getByRole('link', { name: 'PDF report' }).evaluate((link: HTMLAnchorElement) => link.href));
  expect(pdf.headers()['content-type']).toBe('application/pdf');
  expect((await pdf.body()).subarray(0, 5).toString()).toBe('%PDF-');

  // Sent is said before offering to do it again.
  await page.getByRole('link', { name: "Back to today's checklists" }).click();
  await expect(page.getByText('Everything due today was sent.')).toBeVisible();
  await tile('Morning round').click();
  await expect(page.getByText(/^Admin sent it today at/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Fill it in again' })).toBeVisible();

  // One of the history opens where the person is looking, on a wide screen and on a phone.
  await page.getByRole('link', { name: 'History', exact: true }).click();
  await expect(page.getByText('1 OK · 1 failed')).toBeVisible();
  const opener = page.getByRole('row', { name: /Morning round/ }).getByRole('button');
  const panel = page.getByRole('complementary', { name: /^Sent checklist: Morning round/ });
  for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    await opener.click();
    await expect(panel.getByRole('heading', { name: /Morning round/ })).toBeInViewport();
    await expect(panel.getByText('Out of toner')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(opener).toBeFocused();
  }
  for (const route of ['/checklist', '/checklist/compliance', '/checklist/templates', '/checklist/settings']) {
    await page.goto(route);
    await expect(page.getByRole('heading', { level: 1, name: 'Checklist' })).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect([route, await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)]).toEqual([route, 0]);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByRole('link', { name: 'Calendar' }).click();
  await expect(page.getByText(/Last 30 days/)).toBeVisible();
  await page.getByRole('main').getByRole('listitem').getByRole('link').click();
  await expect(page.getByText('1 checklist', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('closet inspections from setup to report', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await signIn(page);
  await page.getByRole('link', { name: 'Closet inspections', exact: true }).click();
  await expect(page.getByText('There is no closet to inspect yet.')).toBeVisible();

  // Closets are added one after another without reopening the form.
  await page.getByRole('link', { name: 'Add a closet' }).click();
  await page.getByRole('button', { name: 'Add a closet' }).click();
  const code = page.getByLabel('Code', { exact: true });
  await code.fill('IDF-9');
  await page.getByLabel('Location').fill('Third floor');
  await page.getByLabel('Floor', { exact: true }).fill('3');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('IDF-9 was added.')).toBeVisible();
  await expect(code).toBeFocused();
  await code.fill('MDF-1');
  await page.getByLabel('Priority').fill('200');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('MDF-1 was added.')).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.getByRole('row', { name: /IDF-9.*Third floor.*Any day/ })).toBeVisible();

  await page.getByRole('link', { name: 'Points', exact: true }).click();
  await page.getByRole('button', { name: 'New point' }).click();
  await page.getByLabel('Point', { exact: true }).fill('Cleanliness');
  const answer = page.getByLabel('Answer', { exact: true });
  await answer.fill('Clean');
  await answer.press('Enter');
  await expect(answer.nth(1)).toBeFocused();
  await page.keyboard.type('Dirty');
  // It does not start with the colour of the first.
  await expect(page.getByLabel('Colour').nth(1)).toHaveValue('#c00000');
  await page.getByLabel('Must be answered on every inspection').check();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('row', { name: /Cleanliness.*Clean.*Dirty/ })).toBeVisible();

  // The one the rotation asks for is already open.
  await page.getByRole('link', { name: 'Today', exact: true }).click();
  const tile = (name: string) => page.getByRole('group', { name: 'Choose a closet' }).getByRole('button', { name });
  await expect(tile('IDF-9')).toHaveAttribute('aria-pressed', 'true');
  await expect(tile('IDF-9')).toContainText('To do');
  await expect(page.getByText('No reading available')).toBeVisible();
  await page.getByRole('button', { name: 'Send inspection' }).click();
  await expect(page.getByText('Answer this point: it must be answered.')).toBeVisible();
  const cleanliness = page.getByRole('group', { name: 'Cleanliness' });
  await expect(cleanliness.getByRole('button', { name: 'Clean' })).toBeFocused();
  await cleanliness.getByRole('button', { name: 'Dirty' }).click();
  await page.getByLabel('Add a photo').setInputFiles({ name: 'closet.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') });
  await expect(page.getByText('closet.png')).toBeVisible();
  await page.getByLabel('Notes').fill('Boxes in the way');

  // Going to another closet at once loses nothing, and neither does a reload.
  await page.getByLabel('Inspect another closet').selectOption({ label: 'MDF-1 · Never inspected' });
  await expect(page.getByRole('heading', { name: /^MDF-1/ })).toBeVisible();
  await expect(tile('MDF-1')).toContainText('Not due today');
  await tile('IDF-9').click();
  await expect(page.getByLabel('Notes')).toHaveValue('Boxes in the way');
  await expect(tile('IDF-9')).toContainText('1 of 1 answered');
  // Nothing can be answered before the draft arrives: it would be saved over it.
  let draftNow = () => {};
  const waiting = new Promise<void>((resolve) => { draftNow = resolve; });
  await page.route('**/api/inspections/closets/*/draft', async (route) => { await waiting; await route.continue(); }, { times: 1 });
  await page.reload();
  await expect(cleanliness.getByRole('button', { name: 'Clean' })).toBeDisabled();
  draftNow();
  await expect(page.getByText('Your earlier draft was restored.')).toBeVisible();
  await expect(page.getByText('closet.png')).toBeVisible();
  await page.getByRole('button', { name: 'Send inspection' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /IDF-9/ })).toBeVisible();
  await expect(page.getByText('Report ready')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('Boxes in the way')).toBeVisible();
  await expect(page.getByRole('img', { name: 'closet.png' })).toBeVisible();
  const pdf = await page.request.get(await page.getByRole('link', { name: 'PDF report' }).evaluate((link: HTMLAnchorElement) => link.href));
  expect((await pdf.body()).subarray(0, 5).toString()).toBe('%PDF-');

  // Done is said before offering another one of the same closet, and then it is not asked again.
  await page.getByRole('link', { name: "Back to today's closets" }).click();
  await expect(page.getByText('Everything asked for today was inspected.')).toBeVisible();
  await tile('IDF-9').click();
  await expect(page.getByText(/^Admin inspected it today at/)).toBeVisible();
  await page.getByRole('button', { name: 'Inspect it again' }).click();
  await cleanliness.getByRole('button', { name: 'Clean' }).click();
  await page.getByRole('button', { name: 'Send inspection' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /IDF-9/ })).toBeVisible();

  // Somebody else inspects a closet while it is being filled in: it is said, with that inspection at hand.
  await page.goto('/inspections');
  await page.getByLabel('Inspect another closet').selectOption({ label: 'MDF-1 · Never inspected' });
  await cleanliness.getByRole('button', { name: 'Clean' }).click();
  // Before that, an administrator adds a point that must be answered: the send says which one, and brings it.
  const office = await page.context().newPage();
  await office.goto('/inspections/fields?open=new');
  await office.getByLabel('Point', { exact: true }).fill('Door');
  await office.getByLabel('Answer', { exact: true }).fill('Locked');
  await office.getByLabel('Must be answered on every inspection').check();
  await office.getByRole('button', { name: 'Save' }).click();
  await expect(office.getByRole('row', { name: /Door.*Locked/ })).toBeVisible();
  await office.close();
  const door = page.getByRole('group', { name: 'Door' });
  await expect(door).toHaveCount(0);
  await page.getByRole('button', { name: 'Send inspection' }).click();
  await expect(page.getByText('Answer this point: it must be answered.')).toBeVisible();
  await expect(door.getByRole('button', { name: 'Locked' })).toBeFocused();
  await door.getByRole('button', { name: 'Locked' }).click();
  await page.route('**/api/inspections/inspections', (route) => route.fulfill({ status: 409, json: { error: 'already_inspected_today', existingId: '00000000-0000-4000-8000-000000000009' } }), { times: 1 });
  await page.getByRole('button', { name: 'Send inspection' }).click();
  await expect(page.getByText('This closet was already inspected today.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'See that inspection' })).toHaveAttribute('href', /000000000009$/);
  await page.getByRole('button', { name: 'Record another inspection anyway' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /MDF-1/ })).toBeVisible();

  // One of the history opens where the person is looking, on a wide screen and on a phone.
  await page.getByRole('link', { name: 'History', exact: true }).click();
  await expect(page.getByText('3 inspections')).toBeVisible();
  await page.getByRole('group', { name: 'Date shortcuts' }).getByRole('button', { name: 'Today' }).click();
  await expect(page.getByText('3 inspections')).toBeVisible();
  const opener = page.getByRole('row', { name: /IDF-9.*Dirty/ }).getByRole('button');
  const panel = page.getByRole('complementary', { name: /^Inspection: IDF-9/ });
  for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    await opener.click();
    await expect(panel.getByRole('heading', { name: /IDF-9/ })).toBeInViewport();
    await expect(panel.getByText('Boxes in the way')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(opener).toBeFocused();
  }
  for (const route of ['/inspections', '/inspections/compliance', '/inspections/closets', '/inspections/closets?open=new', '/inspections/fields', '/inspections/fields?open=new', '/inspections/settings']) {
    await page.goto(route);
    await expect(page.getByRole('heading', { level: 1, name: 'Closet inspections' })).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect([route, await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)]).toEqual([route, 0]);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/inspections/compliance');
  await expect(page.getByText('What comes next')).toBeVisible();
  await page.getByRole('main').getByRole('listitem').getByRole('link').click();
  await expect(page.getByText('3 inspections')).toBeVisible();
  expect(errors).toEqual([]);
});

test('user provisioning says it is a simulation and asks for the connection before creating', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await signIn(page);
  await page.getByRole('link', { name: 'User provisioning' }).click();
  await expect(page.getByText('Simulation: nothing is created in Active Directory')).toBeVisible();
  await expect(page.getByText('there is nothing to do')).toBeVisible();

  await page.getByRole('link', { name: 'New user' }).first().click();
  await expect(page.getByText('Before creating users, the sign-in address suffix')).toBeVisible();
  await page.getByLabel('First name *').fill('José');
  await page.getByRole('link', { name: 'Open Settings' }).click();
  await page.getByLabel('Sign-in address suffix').fill('example.com');
  await page.getByLabel('Default organizational unit (DN)').fill('OU=Sales,OU=Staff,DC=example,DC=com');
  await expect(page.getByText('Staff › Sales')).toBeVisible();
  // Another section and back: what was typed is still there. Real changes are asked for twice.
  const sections = page.getByRole('navigation', { name: 'Settings' });
  await sections.getByRole('button', { name: 'Privileged groups' }).click();
  await sections.getByRole('button', { name: 'What may be changed' }).click();
  await page.getByLabel('Mode').selectOption('live');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await page.getByLabel('Mode').selectOption('simulated');
  await sections.getByRole('button', { name: 'Active Directory' }).click();
  await expect(page.getByLabel('Sign-in address suffix')).toHaveValue('example.com');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
  await sections.getByRole('button', { name: 'How it is' }).click();
  await page.getByRole('button', { name: 'Try the connections now' }).click();
  await expect(page.getByText('not set up').first()).toBeVisible();

  await page.getByRole('link', { name: 'New user' }).first().click();
  await expect(page.getByText('Before creating users, the sign-in address suffix')).toBeHidden();
  await expect(page.getByLabel('First name *')).toHaveValue('José');
  await expect(page.getByText('Still to fill in: Last name, What should they have?.')).toBeVisible();
  await page.getByLabel('Last name *').fill('Muñoz');
  await page.getByRole('button', { name: 'I choose' }).click();
  await page.getByRole('button', { name: 'See what will be created' }).click();
  // No domain controller is set, so the directory cannot be read: the screen says so instead of guessing.
  await expect(page.getByText('Active Directory did not answer').first()).toBeVisible();

  await page.getByRole('link', { name: 'Group membership' }).click();
  await page.getByLabel('Find a person').fill('ana');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByText('Active Directory did not answer').first()).toBeVisible();

  await page.getByRole('link', { name: 'History' }).click();
  await expect(page.getByText('No users have been created yet.')).toBeVisible();
  await page.getByRole('button', { name: 'Group changes' }).click();
  await expect(page.getByText('No changes have been made.')).toBeVisible();
  await page.getByRole('button', { name: 'All the activity' }).click();
  await expect(page.getByRole('heading', { name: 'Last 30 days' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a new person gets what another one has, and any of it can be taken out', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // A directory is never contacted from a test: what it would answer is written here.
  const dn = (name: string) => `CN=${name},OU=Groups,DC=example,DC=com`;
  const person = (sam: string, displayName: string) => ({ sam, displayName, upn: `${sam}@example.com`, department: 'Sales', title: 'Rep', enabled: true });
  await page.route('**/api/provisioning/lookup/people?*', (route) => route.fulfill({ json: { items: [person('ana', 'Ana Gil'), person('anabel', 'Anabel Ruiz')], truncated: false } }));
  await page.route('**/api/provisioning/lookup/user?*', (route) => route.fulfill({ json: {
    ...person('ana', 'Ana Gil'), office: 'HQ', company: 'Example Co', description: 'Second floor', ou: 'OU=Sales,DC=example,DC=com',
    groups: [{ dn: dn('Sales'), cn: 'Sales', copy: true, why: null }, { dn: dn('Printers'), cn: 'Printers', copy: true, why: null }, { dn: dn('Domain Admins'), cn: 'Domain Admins', copy: false, why: 'privileged' }],
    cloud: { status: 'off', groups: [] }, mailboxes: { status: 'off', syncedAt: null, unread: 0, assignable: false, items: [] },
  } }));
  await page.route('**/api/provisioning/lookup/groups?*', (route) => route.fulfill({ json: [{ dn: dn('Vpn'), cn: 'Vpn', copy: true, allowed: false }, { dn: dn('Domain Admins'), cn: 'Domain Admins', copy: false, allowed: false }] }));
  const sent: { description?: string; department?: string; adGroups: string[] }[] = [];
  await page.route('**/api/provisioning/plan', async (route) => {
    const body = route.request().postDataJSON() as (typeof sent)[number];
    sent.push(body);
    await route.fulfill({ json: { plan: { sam: 'josemunoz', upn: 'josemunoz@example.com', displayName: 'José Muñoz', givenName: 'José', surname: 'Muñoz', targetOu: 'OU=Sales,DC=example,DC=com', department: 'Sales', office: 'HQ', title: 'Rep', company: 'Example Co', description: body.description ?? 'Second floor', adGroups: body.adGroups, cloudItems: [] }, version: 'x', privileged: [], unverified: [], taken: false, simulated: true } });
  });
  await signIn(page);
  await page.goto('/provisioning/new');
  await page.getByLabel('First name *').fill('José');
  await page.getByLabel('Last name *').fill('Muñoz');
  await page.getByRole('button', { name: 'The same as another person' }).click();
  await page.getByLabel('The person to copy').fill('ana');
  await page.getByRole('button', { name: 'Search' }).click();
  await page.getByRole('button', { name: 'Ana Gil' }).click();
  const list = page.getByRole('region', { name: 'What they will have' });
  await expect(list.getByRole('listitem')).toHaveCount(2);
  await expect(page.getByLabel('Department')).toHaveValue('Sales');
  await page.getByText('Not copied (1)').click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Domain Admins' })).toContainText('privileged');
  await list.getByRole('button', { name: 'Remove: Printers' }).click();
  await page.getByLabel('Add another group').fill('vp');
  await page.getByRole('button', { name: 'Search' }).click();
  await page.getByRole('button', { name: 'Add: Vpn' }).click();
  // A value that is emptied stays empty: it does not come back from the person.
  await page.getByText('More details (optional)').click();
  await expect(page.getByLabel('Description')).toHaveValue('Second floor');
  await page.getByLabel('Description').fill('');
  await page.getByRole('button', { name: 'See what will be created' }).click();
  await expect(page.getByRole('button', { name: 'Run the simulation' })).toBeEnabled();
  expect(sent.at(-1)).toMatchObject({ description: '', adGroups: [dn('Sales'), dn('Vpn')] });
  expect(sent.at(-1)).not.toHaveProperty('department');
  // Any change asks for another look before creating.
  await list.getByRole('button', { name: 'Remove: Sales' }).click();
  await expect(page.getByRole('button', { name: 'Run the simulation' })).toBeHidden();
  // Nobody is copied any more: what came with them leaves, what was added by hand stays.
  await page.getByRole('button', { name: 'I choose' }).click();
  await expect(list.getByRole('listitem')).toHaveText([/Vpn/]);
  await expect(page.getByLabel('Department')).toHaveValue('');
  // Back to the same person: what was taken out by hand stays out, and can be added again from there.
  await page.getByRole('button', { name: 'The same as another person' }).click();
  await expect(page.getByText('Not copied (3)')).toBeVisible();
  await expect(list.getByRole('listitem')).toHaveText([/Vpn/]);
  await page.getByText('Not copied (3)').click();
  await page.getByRole('button', { name: 'Add: Printers' }).click();
  await expect(list.getByRole('listitem')).toHaveCount(2);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
  await page.getByRole('button', { name: 'Start over' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start over' }).click();
  await expect(page.getByLabel('First name *')).toHaveValue('');
  expect(errors).toEqual([]);
});

test('inventory joins uploaded exports and shows what is missing', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await signIn(page);
  await page.getByRole('link', { name: 'Inventory', exact: true }).click();
  // With nothing loaded the first step is the one to do, and it leads to the sources.
  await expect(page.getByText('Start here: bring in the devices')).toBeVisible();
  await page.getByRole('link', { name: 'See sources' }).first().click();
  await expect(page.getByText('Not uploaded yet').first()).toBeVisible();

  await page.getByLabel('Upload export: Active Directory').setInputFiles({
    name: 'ad.csv', mimeType: 'text/csv', buffer: Buffer.from('Name,Operating System,IPv4 Address\nLPT-1,Windows 11 Pro,10.0.0.1\nSRV-1,Windows Server 2022,10.0.0.9\n,Windows 10,\n'),
  });
  await expect(page.getByText('Uploaded.')).toBeVisible();
  await expect(page.getByText('Rows with data but no device name, left out: 1')).toBeVisible();
  // The wrong export for a system is refused with the reason.
  await page.getByLabel('Upload export: Intune').setInputFiles({ name: 'x.csv', mimeType: 'text/csv', buffer: Buffer.from('Name\nLPT-1\n') });
  await expect(page.getByText('This is not the right export for that system')).toBeVisible();

  await page.getByRole('link', { name: 'Devices', exact: true }).click();
  await expect(page.getByText('No upload yet for:')).toBeVisible();
  // The device opens where the person is looking, on a wide screen and on a phone, and closing goes back to it.
  const panel = page.getByRole('complementary', { name: 'Device detail: LPT-1' });
  for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    await page.getByRole('button', { name: 'LPT-1' }).click();
    await expect(panel.getByRole('heading', { name: 'LPT-1' })).toBeInViewport();
    await expect(panel.getByText('Add it there, or write a note with the reason.')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(page.getByRole('button', { name: 'LPT-1' })).toBeFocused();
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByRole('button', { name: /^1 Servers$/ }).click();
  await expect(page.getByRole('button', { name: 'LPT-1' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'SRV-1' })).toBeVisible();
  await page.getByRole('button', { name: /^2 All kinds$/ }).click();
  await page.getByLabel('Search').fill('srv');
  await expect(page.getByRole('button', { name: 'LPT-1' })).toBeHidden();
  await expect(page.getByRole('contentinfo')).toContainText(`© ${new Date().getFullYear()} Example Co · Version`);

  // The report waits for the required notes; writing them opens it.
  await expect(page.getByText('It can be made once the notes are written.')).toBeVisible();
  await page.getByRole('button', { name: 'Write the note' }).click();
  await expect(page.getByLabel('Why is it missing?')).toBeVisible();
  await page.getByRole('link', { name: 'Reports', exact: true }).click();
  await page.getByText('The workbook as things stand now').click();
  await expect(page.getByText('the report cannot be downloaded yet')).toBeVisible();
  await page.getByRole('link', { name: 'Notes', exact: true }).click();
  await page.getByRole('button', { name: 'Select or clear this page' }).click();
  await page.getByLabel('Note for the selected devices').fill('Agent rollout pending');
  await page.getByRole('button', { name: /^Save for \d+ selected$/ }).click();
  await expect(page.getByText('Saved: ')).toBeVisible();
  await page.getByRole('link', { name: 'Reports', exact: true }).click();
  await page.getByText('The workbook as things stand now').click();
  await expect(page.getByRole('link', { name: 'Download the Excel report' })).toBeVisible();
  await page.getByRole('link', { name: 'Devices', exact: true }).click();
  await expect(page.getByText('Notes done')).toBeVisible();
  await expect(page.getByText('Ready to be made.')).toBeVisible();
  // A note written in the panel says what became of it, as the Notes screen does.
  await page.getByRole('button', { name: 'LPT-1' }).click();
  await expect(panel.getByText('State: Needs review')).toBeVisible();
  await panel.getByLabel('Why is it missing?').fill('Agent rollout planned for next week');
  await panel.getByRole('button', { name: 'Save the note' }).click();
  await expect(panel.getByText('Saved: 1.')).toBeVisible();
  // A report made late on the last day belongs to the company's month, whatever month it is where the browser is.
  await page.route('**/api/inventory/scanner', (route) => route.fulfill({ json: { scanner: null, month: '2026-02', zone: 'America/New_York' } }));
  await page.route('**/api/inventory/report-runs', (route) => route.fulfill({ json: [{ id: 'x', requestedBy: 'admin@example.com', createdAt: '2026-03-01T00:30:00Z', finishedAt: null, status: 'ok', fileName: 'x.xlsx', devices: 1, findings: 0, uploads: [], error: null, durationMs: 1, mail: { state: 'none' } }] }));
  await page.route('**/api/inventory/notes', async (route) => route.request().method() === 'POST' ? route.fulfill({ json: { changed: 1, awaitingApproval: ['x'], unknown: [] } }) : route.continue());
  await page.reload();
  await expect(page.getByText('Report of February 2026')).toBeVisible();
  await expect(page.getByText('Ready to be made.')).toBeHidden();
  await page.getByRole('button', { name: 'LPT-1' }).click();
  await panel.getByLabel('Why is it missing?').fill('Agent rollout planned for next month');
  await panel.getByRole('button', { name: 'Save the note' }).click();
  await expect(panel.getByText('1 saved for review')).toBeVisible();
  await page.unrouteAll();
  await page.reload();

  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await expect(page.getByText('What each kind of device must be present in')).toBeVisible();
  // Off until someone switches it on; this test never does, so no directory is asked.
  await page.getByRole('button', { name: 'Systems', exact: true }).click();
  for (const name of ['Active Directory', 'Location Logic', 'ManageEngine', 'Intune', 'Sophos', 'Microsoft Defender', 'Greenbone']) {
    await page.getByRole('button', { name: `${name} Off` }).click();
    await expect(page.getByLabel(`Read ${name} automatically`)).not.toBeChecked();
    await expect(page.getByRole('button', { name: `Read ${name} now` })).toBeDisabled();
  }
  // What is typed in a section is kept while another is looked at, and Save waits until there is something to save.
  await page.getByRole('button', { name: 'How a device is recognised' }).click();
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
  await page.getByLabel(/^Laptops/).fill('^NOTE-');
  await page.getByRole('button', { name: 'Systems', exact: true }).click();
  await page.getByRole('button', { name: 'How a device is recognised' }).click();
  await expect(page.getByText('There are changes to save.')).toBeVisible();
  // Nothing can be typed while it saves: it would be neither sent nor marked as pending.
  let answer = () => {};
  const held = new Promise<void>((resolve) => { answer = resolve; });
  await page.route('**/api/inventory/settings', async (route) => { if (route.request().method() === 'PUT') await held; await route.continue(); });
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByLabel(/^Laptops/)).toBeDisabled();
  answer();
  await expect(page.getByText('Saved.')).toBeVisible();
  await page.getByLabel('Device name').fill('LPT-9');
  await page.getByRole('button', { name: 'Test', exact: true }).click();
  await expect(page.getByText('Treated as Unknown.')).toBeVisible();
  // The factory values show at once: before, the form kept the old ones and the next Save brought them back.
  await page.getByRole('button', { name: 'Back to the factory values' }).click();
  await page.getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(page.getByLabel(/^Laptops/)).toHaveValue(/\^LPT/);
  expect(errors).toEqual([]);
});

test('the templates that say what each kind of device must be in', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await signIn(page);
  await page.goto('/inventory');
  await page.getByRole('link', { name: 'Templates', exact: true }).click();
  await page.getByRole('button', { name: 'Start with the usual templates' }).click();
  await expect(page.getByRole('button', { name: 'Laptop' })).toBeVisible();

  // A name and a picture, which follows the name until another is chosen.
  await page.getByRole('button', { name: 'New template' }).click();
  const panel = page.getByRole('complementary', { name: 'New template' });
  await panel.getByLabel('Name', { exact: true }).fill('Projector');
  await expect(panel.getByRole('button', { name: 'Projector' })).toHaveAttribute('aria-pressed', 'true');
  await panel.getByRole('button', { name: 'Television' }).click();
  await panel.getByLabel('Name', { exact: true }).fill('Projector 4K');
  await expect(panel.getByRole('button', { name: 'Television' })).toHaveAttribute('aria-pressed', 'true');
  await panel.getByRole('button', { name: 'Create and choose its data' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Projector 4K' })).toBeVisible();
  await expect(page.getByText('Location Logic')).toHaveCount(0);

  // A system can give its data once the template asks for it, and gives none when it no longer does.
  await page.getByLabel('Add data').selectOption({ label: 'Processor' });
  const processor = page.getByLabel('Who gives Processor');
  await expect(processor.locator('option')).toHaveCount(2);
  await page.getByLabel('ManageEngine', { exact: true }).check();
  await processor.selectOption({ label: 'ManageEngine' });
  await page.getByLabel('ManageEngine', { exact: true }).uncheck();
  await expect(processor).toHaveValue('each');
  await page.getByLabel('Intune', { exact: true }).check();
  // A standard brings the data it asks for, which then cannot be taken away.
  await page.getByLabel('NIS2').check();
  await expect(page.getByRole('button', { name: 'Remove What it is used for' })).toBeDisabled();
  await page.getByRole('button', { name: 'Create new data' }).click();
  await page.getByLabel('Name of the data').fill('Lamp');
  await page.getByLabel('Type', { exact: true }).selectOption('choice');
  await page.getByLabel('Options', { exact: true }).fill('LED, Laser');
  await page.getByRole('button', { name: 'Create data', exact: true }).click();
  await expect(page.getByLabel('Who gives Lamp')).toHaveValue('each');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
  await page.reload();
  await page.getByLabel('Find a template').fill('4k');
  await page.getByRole('button', { name: 'Projector 4K' }).click();
  await expect(page.getByLabel('Intune', { exact: true })).toBeChecked();
  await expect(page.getByLabel('Who gives Lamp')).toBeVisible();
  // Leaving with something typed asks first.
  await page.getByLabel('Counts in the report and in the coverage of the scans').check();
  await page.getByRole('button', { name: 'Back to the templates' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Leave' }).click();

  // The search is still there on the way back.
  await page.getByLabel('Find a template').fill('');
  // With SOX the change waits for someone else; who asked can only take it back.
  await page.getByRole('button', { name: 'Server', exact: true }).click();
  await page.getByLabel('ManageEngine', { exact: true }).check();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'A change waits for approval' })).toBeVisible();
  await expect(page.getByText('Active Directory → Active Directory, ManageEngine')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Approve' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Withdraw' }).click();
  await expect(page.getByRole('heading', { name: 'A change waits for approval' })).toHaveCount(0);
  await expect(page.getByLabel('ManageEngine', { exact: true })).not.toBeChecked();

  // On a phone nothing is wider than the screen, neither the list nor a template with all its pictures.
  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await page.getByRole('button', { name: 'Change icon' }).click();
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Back to the templates' }).click();
  await expect(page.getByRole('button', { name: 'Laptop' })).toBeVisible();
  expect(await overflow()).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test('devices registered here: added, given to someone, changed and taken back', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await signIn(page);
  await page.goto('/inventory');
  await page.getByRole('link', { name: 'Registered devices' }).click();
  await expect(page.getByText('No device is registered yet.')).toBeVisible();
  await page.getByRole('button', { name: 'Add devices' }).click();

  // The usual kinds first, and the rest one press away.
  await expect(page.getByRole('button', { name: 'Laptop', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: /more kinds$/ }).click();
  await page.getByLabel('Find a kind').fill('telev');
  await page.getByRole('button', { name: 'Television' }).click();
  await page.getByRole('button', { name: 'Laptop', exact: true }).click();

  // Pasted from a sheet: one row for each, without the repeated one.
  await page.getByLabel('Device names').focus();
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.setData('text', 'LPT-1\tREG-2\nREG-3\nreg-2');
    document.activeElement!.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  });
  const row = (name: string) => page.getByRole('region', { name, exact: true });
  await expect(row('LPT-1')).toBeVisible();
  await expect(row('REG-3')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Add 3 devices$/ })).toBeDisabled();
  // What is written in the first one serves for the ones below, until they say something else.
  await row('LPT-1').getByLabel('Location').fill('Main office');
  await expect(row('LPT-1').getByText('"Main office" is new: it will be created.')).toBeVisible();
  await expect(row('REG-3').getByLabel('Location')).toHaveValue('Main office');
  await row('REG-3').getByLabel('Location').fill('Store');
  await row('LPT-1').getByLabel('Tag Ref').fill('TR-009');
  await page.getByRole('button', { name: 'Continue the Tag Ref numbering' }).click();
  await expect(row('REG-3').getByLabel('Tag Ref')).toHaveValue('TR-011');
  await row('LPT-1').getByLabel('Person').fill('Ana Lopez <ana@example.com>');
  await page.getByLabel('Area in charge').fill('Support');
  await expect(page.getByText('Missing: Compliance category.')).toBeVisible();
  await page.getByLabel('Compliance category').selectOption('2');
  await page.getByLabel('Purchase date').fill('2026-01-31');
  await page.getByLabel('Warranty', { exact: true }).selectOption('3');
  await expect(page.getByText('It ends on Jan 31, 2029.')).toBeVisible();
  await page.getByRole('button', { name: /^Add 3 devices$/ }).click();
  await expect(page.getByText('3 devices added.')).toBeVisible();
  await expect(page.getByRole('row', { name: /LPT-1.*Ana Lopez.*Main office.*In use/ })).toBeVisible();

  // The same name again is said while it is being written, not after.
  await page.getByRole('button', { name: 'Add devices' }).click();
  await page.getByLabel('Device names').fill('reg-2');
  await page.keyboard.press('Enter');
  await expect(row('reg-2').getByText('It is already registered.')).toBeVisible();
  await page.getByRole('button', { name: 'Back to the list' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Leave' }).click();

  // Many at once: what it brings is said before, and it can be taken back.
  await page.getByLabel('Select LPT-1').check();
  await page.getByLabel('Select REG-3').check();
  const change = page.getByRole('region', { name: 'Change state or location' });
  await change.getByLabel('State', { exact: true }).selectOption('disposal');
  await expect(change.getByText('nobody will have it assigned')).toBeVisible();
  await expect(change.getByRole('button', { name: 'Save the change' })).toBeDisabled();
  await change.getByLabel('State', { exact: true }).selectOption('spare');
  await change.getByRole('button', { name: 'Save the change' }).click();
  await expect(page.getByText('2 devices changed.')).toBeVisible();
  await expect(page.getByRole('row', { name: /LPT-1.*—.*Spare/ })).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('row', { name: /LPT-1.*Ana Lopez.*In use/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0);

  // Its panel, by keyboard, and the same form to edit it.
  await page.getByRole('button', { name: 'LPT-1' }).focus();
  await page.keyboard.press('Enter');
  const panel = page.getByRole('complementary').filter({ has: page.getByRole('heading', { name: 'LPT-1' }) });
  await expect(panel.getByText('Ana Lopez').first()).toBeVisible();
  await panel.getByText('History').click();
  await expect(panel.getByText(/^Change undone/)).toBeVisible();
  await panel.getByRole('button', { name: 'Edit', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
  await page.getByLabel('Device', { exact: true }).fill('LPT-1B');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('complementary').getByRole('heading', { name: 'LPT-1B' })).toBeVisible();

  // On a phone and in Spanish, nothing is wider than the screen.
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByText('Admin', { exact: false }).first().click();
  await page.getByRole('button', { name: 'Español' }).click();
  await page.goto('/inventory/register');
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await expect(page.getByRole('button', { name: 'Añadir equipos' })).toBeVisible();
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Añadir equipos' }).click();
  await page.getByLabel('Nombres de los equipos').fill('REG-4');
  await page.keyboard.press('Enter');
  await page.getByLabel('Área responsable').fill('support');
  await page.getByLabel('Categoría de cumplimiento').selectOption('2');
  await expect(page.getByText('Falta en REG-4: Ubicación.')).toBeVisible();
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.getByLabel('Ubicación').fill('main office');
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Añadir 1 equipo' }).click();
  await expect(page.getByRole('complementary').getByRole('heading', { name: 'REG-4' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Menú' }).click();
  await page.getByText('Admin', { exact: false }).first().click();
  await page.getByRole('button', { name: 'English' }).click();
  expect(errors).toEqual([]);
});

test('what goes with a device: others connected to it, its documents and its credentials', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await signIn(page);
  await page.goto('/inventory/register');
  // A monitor, to be connected to the laptop of the test before.
  await page.getByRole('button', { name: 'Add devices' }).click();
  await page.getByRole('button', { name: 'Monitor', exact: true }).click();
  await page.getByLabel('Device names').fill('MON-1');
  await page.keyboard.press('Enter');
  const row = page.getByRole('region', { name: 'MON-1' });
  await row.getByLabel('Location').fill('Main office');
  await page.getByLabel('Compliance category').selectOption('3');
  if (await page.getByLabel('Area in charge').count()) await page.getByLabel('Area in charge').fill('Support');
  await page.getByRole('button', { name: 'Add 1 device' }).click();
  const panel = page.getByRole('complementary');
  await expect(panel.getByRole('heading', { name: 'MON-1' })).toBeVisible();
  await panel.getByLabel('Connect a device').fill('REG-2');
  await panel.getByRole('button', { name: 'Connect', exact: true }).click();
  // From the other end it is seen too.
  await panel.getByRole('button', { name: /^reg-2$/i }).click();
  await expect(panel.getByRole('heading', { name: /^reg-2$/i })).toBeVisible();
  await expect(panel.getByRole('button', { name: 'MON-1', exact: true })).toBeVisible();

  const documents = panel.getByRole('region', { name: 'Documents' });
  await documents.getByLabel('Attach files').setInputFiles({ name: 'invoice.pdf', mimeType: 'application/pdf', buffer: Buffer.from('not a document') });
  await expect(documents.getByText('The content of the file is not what its name says.')).toBeVisible();
  await documents.getByLabel('Attach files').setInputFiles({ name: 'invoice.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7 invoice') });
  const download = page.waitForEvent('download');
  await documents.getByRole('link', { name: 'invoice.pdf' }).click();
  expect((await download).suggestedFilename()).toBe('invoice.pdf');

  // An address with the password in it is refused before it is sent.
  const credentials = panel.getByRole('region', { name: 'Credentials' });
  await credentials.getByText('Add where a credential is kept').click();
  await credentials.getByLabel('What it is').fill('Local administrator');
  await credentials.getByLabel('Address in the password manager').fill('https://vault.example.com/?password=abc');
  await expect(credentials.getByText('This address carries a password or a key.')).toBeVisible();
  await expect(credentials.getByRole('button', { name: 'Add', exact: true })).toBeDisabled();
  await credentials.getByLabel('Address in the password manager').fill('https://vault.example.com/item/42');
  await credentials.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(credentials.getByRole('link', { name: 'Local administrator' })).toHaveAttribute('href', 'https://vault.example.com/item/42');

  // Sent for disposal with the file itself, which frees the monitor; Undo connects it again.
  await panel.getByRole('button', { name: 'Change state or location' }).click();
  const change = page.getByRole('region', { name: 'Change state or location' });
  await change.getByLabel('State', { exact: true }).selectOption('disposal');
  await change.getByLabel('Or attach the file').setInputFiles({ name: 'act.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7 act') });
  await expect(change.getByText('act.pdf')).toBeVisible();
  await change.getByRole('button', { name: 'Save the change' }).click();
  await expect(page.getByText('1 device changed.')).toBeVisible();
  await expect(panel.getByRole('button', { name: 'MON-1', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(panel.getByRole('button', { name: 'MON-1', exact: true })).toBeVisible();
  await expect(panel.getByRole('region', { name: 'Document of the state' }).getByRole('link', { name: 'act.pdf' })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(documents.getByRole('link', { name: 'invoice.pdf' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/inventory/settings');
  await page.getByRole('button', { name: 'Attached files' }).click();
  await expect(page.getByText(/of 2,048 MB/)).toBeVisible();
  expect(errors).toEqual([]);
});

test('devices brought from a sheet: corrected on the screen, imported, exported and taken back', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await signIn(page);
  await page.goto('/inventory/register');
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  const example = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download the example' }).click();
  expect((await example).suggestedFilename()).toBe('devices-example.xlsx');

  const sheet = 'Name,Kind,Tag Ref,Location,Compliance category,Area in charge\nIMP-1,Notebook,IMP-T1,Warehouse,2,Support\nIMP-2,Notebook,IMP-T2,Warehouse,2,Support\nIMP-3,Laptop,IMP-T2,Warehouse,2,Support\n';
  await page.getByLabel('Choose the file').setInputFiles({ name: 'devices.csv', mimeType: 'text/csv', buffer: Buffer.from(sheet) });
  await expect(page.getByText('3 devices read.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Import', exact: true })).toBeDisabled();
  // The kind that does not exist is corrected once for both, and the repeated tag in its own row.
  await page.getByLabel('Kind: Notebook').selectOption('Laptop');
  await page.getByLabel('Tag Ref: IMP-3').fill('IMP-T3');
  await page.getByRole('button', { name: 'Check again' }).click();
  await expect(page.getByRole('heading', { name: 'To correct' })).toHaveCount(0);
  await expect(page.getByText('This location will be created: Warehouse')).toBeVisible();
  await page.getByRole('button', { name: 'Import 3 devices' }).click();
  await expect(page.getByText('Devices created: 3. Updated: 0.')).toBeVisible();
  await page.getByRole('button', { name: 'Back to the list' }).click();

  await page.getByText('More filters').click();
  await page.getByLabel('Location', { exact: true }).selectOption('Warehouse');
  await expect(page.getByRole('button', { name: 'IMP-1', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /^reg-2$/i })).toHaveCount(0);
  await page.getByRole('button', { name: 'Export' }).click();
  await expect(page.getByRole('heading', { name: 'Export 3 devices, the ones on the list' })).toBeVisible();
  await expect(page.getByLabel(/Include people/)).not.toBeChecked();
  await page.getByLabel('File', { exact: true }).selectOption('csv');
  const saved = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const file = await saved;
  expect(file.suggestedFilename()).toMatch(/^devices-.*\.csv$/);

  // The same file brings nothing new.
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await page.getByLabel('Choose the file').setInputFiles(await file.path().then(async (path) => ({ name: 'devices.csv', mimeType: 'text/csv', buffer: await readFile(path) })));
  await expect(page.getByText('3 are already registered with the same data.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Import', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Start over' }).click();

  // Brought by mistake: one press takes it out.
  await page.getByLabel('Choose the file').setInputFiles({ name: 'devices.csv', mimeType: 'text/csv', buffer: Buffer.from('Name,Kind,Location,Compliance category,Area in charge\nIMP-9,Laptop,Warehouse,2,Support\n') });
  await page.getByRole('button', { name: 'Import 1 device' }).click();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Back to the list' }).click();
  await expect(page.getByRole('button', { name: 'IMP-1', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'IMP-9', exact: true })).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 1280, height: 720 });

  // The list of the module starts to come from here, and goes back.
  await page.goto('/inventory/settings');
  await page.getByRole('button', { name: 'Source of the list' }).click();
  await page.getByLabel(/Only from the devices registered here/).check();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
  // This application is one more system now, in the place of Location Logic.
  await page.goto('/inventory/sources');
  await expect(page.getByRole('heading', { name: 'This inventory' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Location Logic' })).toHaveCount(0);
  await page.goto('/inventory/register?show=import');
  await expect(page.getByRole('heading', { name: 'Import devices' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Read Location Logic' })).toHaveCount(0);
  await page.goto('/inventory');
  await page.getByText('More filters').click();
  await expect(page.getByLabel('Missing from').getByRole('option', { name: 'This inventory' })).toBeAttached();
  await expect(page.getByLabel('Missing from').getByRole('option', { name: 'Location Logic' })).toHaveCount(0);
  await expect(page.getByText(/^APP this inventory/)).toBeVisible();
  await page.goto('/inventory/settings');
  await page.getByText('For devices not registered here').click();
  await expect(page.getByText(/is reported as missing from this inventory\.$/)).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Location Logic' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Systems', exact: true }).click();
  await expect(page.getByRole('button', { name: /ManageEngine/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Location Logic/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Source of the list' }).click();
  await page.getByLabel(/From everywhere, together/).check();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
  expect(errors).toEqual([]);
});

test('the register is reviewed, says how long it keeps what left, and forgets a person', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await signIn(page);
  await page.goto('/inventory/settings');
  await page.getByRole('button', { name: 'Compliance', exact: true }).click();
  await expect(page.getByText(/^The next review is due on/)).toBeVisible();
  await page.getByLabel('What was found').fill('Everything is where it should be.');
  await page.getByRole('button', { name: 'Record the review' }).click();
  await expect(page.getByRole('row', { name: /admin@example.com.*in service.*Everything is where it should be/ })).toBeVisible();

  await page.getByLabel('Keep them').selectOption('7');
  await expect(page.getByText('None would be deleted today.')).toBeVisible();
  await page.locator('section').filter({ has: page.getByRole('heading', { name: 'Devices out of service' }) }).getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('section').filter({ has: page.getByRole('heading', { name: 'Devices out of service' }) }).getByRole('button', { name: 'Save', exact: true })).toBeDisabled();

  await page.getByLabel('Find a person').fill('ana');
  await page.getByRole('button', { name: 'Erase Ana Lopez' }).click();
  await page.getByRole('alertdialog').or(page.getByRole('dialog')).getByRole('button', { name: 'Erase', exact: true }).click();
  await expect(page.getByText(/^Person erased\./)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Erase Ana Lopez' })).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/inventory/register');
  await expect(page.getByText('Ana Lopez')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the states of the company, what a template requires, and how soon a server is back', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await signIn(page);
  await page.goto('/inventory/settings');
  await page.getByRole('button', { name: 'States', exact: true }).click();
  await page.getByLabel('Name of the state On loan').fill('Lent');
  await expect(page.getByRole('button', { name: 'Remove Donated' })).toBeVisible();
  await page.getByRole('button', { name: 'Add a state' }).click();
  await page.getByLabel('Name of the state New state').fill('In transit');
  await page.getByLabel('In transit asks for a document').check();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove In transit' })).toBeVisible();

  await page.getByRole('button', { name: 'Compliance', exact: true }).click();
  await page.getByLabel('Category 1: RTO (hours to be back)').fill('4');
  await page.getByLabel('Category 1: RPO (hours of data that may be lost)').fill('1');
  await page.locator('section').filter({ has: page.getByRole('heading', { name: 'Recovery times of each category' }) }).getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved.').last()).toBeVisible();

  // The times of a server are asked for by its category, and the template says so.
  await page.getByRole('link', { name: 'Templates', exact: true }).click();
  await page.getByRole('button', { name: 'Server', exact: true }).click();
  await expect(page.getByText('With category 1, 2 or 3').first()).toBeVisible();
  await page.getByRole('button', { name: 'Back to the templates' }).click();
  // A datum that a new monitor cannot go without.
  await page.getByRole('button', { name: /^Monitor/ }).click();
  await page.getByLabel('Serial number is required').check();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved.').last()).toBeVisible();

  await page.goto('/inventory/register');
  await page.getByRole('button', { name: 'Add devices' }).click();
  await page.getByRole('button', { name: 'Monitor', exact: true }).click();
  await page.getByLabel('Device names').fill('MON-2');
  await page.keyboard.press('Enter');
  const monitor = page.getByRole('region', { name: 'MON-2' });
  await monitor.getByLabel('Location').fill('Main office');
  await page.getByLabel('Compliance category').selectOption('3');
  if (await page.getByLabel('Area in charge').count()) await page.getByLabel('Area in charge').fill('Support');
  await expect(page.getByRole('button', { name: 'Add 1 device' })).toBeDisabled();
  await monitor.getByLabel('Serial number').fill('S-0');
  await page.getByRole('button', { name: 'Add 1 device' }).click();
  await expect(page.getByRole('complementary').getByRole('heading', { name: 'MON-2' })).toBeVisible();
  await page.keyboard.press('Escape');
  const add = async (name: string) => {
    await page.getByRole('button', { name: 'Add devices' }).click();
    await page.getByRole('button', { name: 'Server', exact: true }).click();
    await page.getByLabel('Device names').fill(name);
    await page.keyboard.press('Enter');
    const row = page.getByRole('region', { name });
    await row.getByLabel('Location').fill('Main office');
    await row.getByLabel('Compliance category').selectOption('1');
    await expect(row.getByLabel(/^RTO/)).toHaveValue('4');
    if (await page.getByLabel('Area in charge').count()) await page.getByLabel('Area in charge').fill('Support');
    return row;
  };
  const slow = await add('SRV-DB');
  await slow.getByLabel(/^RTO/).fill('12');
  await slow.getByLabel('It depends on no other device').check();
  await page.getByRole('button', { name: 'Add 1 device' }).click();
  const panel = page.getByRole('complementary');
  await expect(panel.getByRole('heading', { name: 'SRV-DB' })).toBeVisible();
  await page.keyboard.press('Escape');

  const row = await add('SRV-APP');
  await row.getByLabel('Device it depends on').fill('SRV-DB');
  await row.getByRole('button', { name: 'Add it' }).click();
  await expect(row.getByText(/It does not hold.*RTO 12 h.*SRV-DB/)).toBeVisible();
  await page.getByRole('button', { name: 'Add 1 device' }).click();
  await expect(panel.getByRole('heading', { name: 'SRV-APP' })).toBeVisible();
  const recovery = panel.getByRole('region', { name: 'Recovery' });
  await expect(recovery.getByText(/It does not hold.*RTO 12 h/)).toBeVisible();
  await recovery.getByRole('button', { name: 'SRV-DB' }).click();
  await expect(panel.getByRole('heading', { name: 'SRV-DB' })).toBeVisible();
  await expect(recovery.getByText('If it fails, these stop too')).toBeVisible();
  await expect(recovery.getByRole('button', { name: 'SRV-APP' })).toBeVisible();

  // With the category of each one and the times written once for all, there is still where to write them.
  const kinds = await (await page.request.get('/api/inventory/templates')).json() as { templates: { name: string; fields: { field: string; from: string }[] }[] };
  await page.route('**/api/inventory/templates', (route) => route.fulfill({ json: { ...kinds, templates: kinds.templates.map((kind) => (kind.name === 'Server' ? { ...kind, fields: kind.fields.map((entry) => (entry.field === 'rto' || entry.field === 'rpo' ? { ...entry, from: 'once' } : entry)) } : kind)) } }));
  await page.reload();
  await page.getByRole('button', { name: 'Add devices' }).click();
  await page.getByRole('button', { name: 'Server', exact: true }).click();
  await page.getByLabel('Device names').fill('SRV-X');
  await page.keyboard.press('Enter');
  await expect(page.getByLabel(/^RTO/)).toHaveCount(0);
  await page.getByRole('region', { name: 'SRV-X' }).getByLabel('Compliance category').selectOption('2');
  await expect(page.getByLabel(/^RTO/)).toBeVisible();
  await page.unroute('**/api/inventory/templates');
  await page.goto('/inventory/register');
  await page.getByRole('button', { name: 'SRV-DB', exact: true }).click();

  // The state of the company, with its document; and nothing wider than a phone.
  await panel.getByRole('button', { name: 'Change state or location' }).click();
  const change = page.getByRole('region', { name: 'Change state or location' });
  await change.getByLabel('State', { exact: true }).selectOption({ label: 'In transit' });
  await expect(change.getByRole('button', { name: 'Save the change' })).toBeDisabled();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await page.goto('/inventory/settings');
  await page.getByRole('button', { name: 'States', exact: true }).click();
  await expect(page.getByLabel('Name of the state Lent')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 1280, height: 720 });
  expect(errors).toEqual([]);
});

test('the address of a connection is saved', async ({ page }) => {
  await signIn(page);
  await page.goto('/inventory/settings');
  await page.getByRole('button', { name: 'Systems', exact: true }).click();
  await page.getByRole('button', { name: /^ManageEngine/ }).click();
  await page.getByLabel('Address (https)').fill('https://endpoints.example.com:8383');
  await page.getByRole('button', { name: 'Save ManageEngine' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Systems', exact: true }).click();
  await page.getByRole('button', { name: /^ManageEngine/ }).click();
  await expect(page.getByLabel('Address (https)')).toHaveValue('https://endpoints.example.com:8383');
});

test('Home says when there is a version to install, and only then', async ({ page }) => {
  await signIn(page);
  await expect(page.getByText(/is ready to install/)).toHaveCount(0);
  const now = await (await page.request.get('/api/system/updates')).json() as object;
  await page.route('**/api/system/updates', (route) => route.fulfill({ json: { ...now, available: { version: '99.0.0', notes: 'What is new.' } } }));
  await page.reload();
  await expect(page.getByRole('region', { name: 'Version 99.0.0 is ready to install' })).toBeVisible();
  await page.getByRole('link', { name: 'See what is new' }).click();
  await expect(page.getByText('What is new.')).toBeVisible();
});

test('the kinds beside the list say how many there are and narrow it, and what a system has not given is explained', async ({ page }) => {
  await signIn(page);
  await page.goto('/inventory/register');
  const kinds = page.getByRole('navigation', { name: 'Kind' });
  await kinds.getByRole('button', { name: /^Server/ }).click();
  await expect(kinds.getByRole('button', { name: /^Server/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'SRV-DB', exact: true })).toBeVisible();
  await expect(page.getByRole('cell', { name: /Laptop/ })).toHaveCount(0);
  await page.route(/\/api\/inventory\/devices\/[0-9a-f-]{36}$/, async (route) => { const answer = await route.fetch(); await route.fulfill({ json: { ...await answer.json() as object, asking: [{ system: 'manageEngine', failed: true, reason: 'ManageEngine refused the summary of a computer (HTTP 403).' }] } }); });
  await page.getByRole('button', { name: 'SRV-DB', exact: true }).click();
  await expect(page.getByText('ManageEngine did not give it: ManageEngine refused the summary of a computer (HTTP 403).')).toBeVisible();
  await page.setViewportSize({ width: 375, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test('each person folds the menu, moves the edges and orders the boxes, and finds them so the next time', async ({ page }) => {
  await signIn(page);
  await page.goto('/inventory/register');
  const menu = page.getByRole('navigation').first();
  const wide = (await menu.boundingBox())!.width;
  await page.getByRole('button', { name: 'Show only the icons' }).click();
  await page.reload();
  expect((await menu.boundingBox())!.width).toBeLessThan(wide / 2);
  // Folded, each entry is still found by its name.
  await page.getByRole('link', { name: 'Accounts and roles', exact: true }).click();
  await expect(page).toHaveURL(/accounts/);
  await page.getByRole('button', { name: 'Show the whole menu' }).click();
  expect((await menu.boundingBox())!.width).toBeCloseTo(wide, 0);

  await page.goto('/inventory/register');
  await page.getByRole('button', { name: 'SRV-DB', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'Device detail' });
  const before = (await panel.boundingBox())!.width;
  const edge = page.getByRole('separator').last();
  const at = (await edge.boundingBox())!;
  // The page has scrolled to the device: the edge is taken where it is seen.
  await page.mouse.move(at.x + at.width / 2, 400);
  await page.mouse.down();
  await page.mouse.move(at.x + at.width / 2 - 100, 400, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await panel.boundingBox())!.width - before).toBeGreaterThan(90);
  await page.reload();
  await page.getByRole('button', { name: 'SRV-DB', exact: true }).click();
  await expect.poll(async () => (await panel.boundingBox())!.width - before).toBeGreaterThan(90);
  // The arrows of the keyboard move it too, and a double click puts it back.
  await edge.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await panel.boundingBox())!.width - before).toBeLessThan(90);
  await edge.dblclick();
  await expect.poll(async () => Math.abs((await panel.boundingBox())!.width - before)).toBeLessThan(2);

  await page.goto('/configuration/status?tab=updates');
  const boxes = page.locator('[data-box]');
  await expect(boxes.nth(1)).toBeVisible();
  const first = await boxes.first().getAttribute('data-box');
  await page.getByRole('button', { name: 'Arrange' }).click();
  await page.getByRole('button', { name: 'Move after 1' }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  await page.reload();
  await expect(boxes.nth(1)).toHaveAttribute('data-box', first!);
  await page.getByRole('button', { name: 'Arrange' }).click();
  await page.getByRole('button', { name: 'Drag the box 2' }).dragTo(boxes.first());
  await expect(boxes.first()).toHaveAttribute('data-box', first!);
  await page.getByRole('button', { name: 'Move after 1' }).click();
  await page.getByRole('button', { name: 'As it was at first' }).click();
  await expect(boxes.first()).toHaveAttribute('data-box', first!);
});

test('a device that is written twice: asked while adding and importing, and joined by a person', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await signIn(page);
  await page.goto('/inventory/register?show=import');
  const head = 'Name,Kind,Location,Compliance category,Area in charge,Serial number\n';
  const choose = (rows: string) => page.getByLabel('Choose the file').setInputFiles({ name: 'devices.csv', mimeType: 'text/csv', buffer: Buffer.from(head + rows) });
  await choose('TWICE-ALPHA,Laptop,Twice,2,Support,TWSN-5001\nSECOND-BETA,Laptop,Twice,2,Support,TWSN-5001\n');
  await page.getByRole('button', { name: 'Import 2 devices' }).click();
  await expect(page.getByText('Devices created: 2. Updated: 0.')).toBeVisible();

  // The two share a serial number: one is chosen to stay, and it keeps the name of the other.
  await page.getByRole('button', { name: 'Back to the list' }).click();
  await page.getByRole('button', { name: 'Look at them' }).click();
  const pair = page.getByRole('region', { name: /TWICE-ALPHA/ });
  await expect(pair.getByText('Same serial number')).toBeVisible();
  await pair.getByRole('button', { name: 'Same: keep TWICE-ALPHA' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Join them' }).click();
  await expect(page.getByText('It is now one device: TWICE-ALPHA.')).toBeVisible();
  await expect(pair).toHaveCount(0);
  await page.getByRole('button', { name: 'Back to the list' }).click();
  await page.getByLabel('Search', { exact: true }).fill('TWSN-5001');
  await page.getByRole('button', { name: 'TWICE-ALPHA', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'Device detail' });
  await expect(panel.getByRole('button', { name: 'SECOND-BETA is another device' })).toBeVisible();

  // Adding one with the same serial number is not possible until somebody says which it is.
  await page.getByRole('button', { name: 'Add devices' }).click();
  await page.getByRole('button', { name: 'Laptop', exact: true }).click();
  await page.getByLabel('Device names').fill('COUNTER-51');
  await page.getByLabel('Device names').press('Enter');
  await page.getByText('More data').click();
  await page.getByLabel('Serial number').fill('twsn 5001');
  const question = page.getByRole('region', { name: 'Is it this one? TWICE-ALPHA' });
  await expect(question).toBeVisible();
  await expect(page.getByText('Say whether COUNTER-51 is one that is already known.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add 1 device' })).toBeDisabled();
  await question.getByRole('button', { name: 'No, it is another one' }).click();
  await expect(question).toHaveCount(0);

  // The same in a sheet.
  await page.goto('/inventory/register?show=import');
  await choose('COUNTER-52,Laptop,Twice,2,Support,TWSN-5001\nCOUNTER-53,Laptop,Twice,2,Support,TWSN-5003\n');
  await expect(page.getByRole('heading', { name: 'May be here already' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Import 1 device' })).toBeVisible();
  await page.getByRole('button', { name: 'COUNTER-52: It is TWICE-ALPHA' }).click();
  await expect(page.getByRole('heading', { name: 'May be here already' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Import 2 devices' }).click();
  await expect(page.getByText('Devices created: 1. Updated: 1.')).toBeVisible();
  expect(errors).toEqual([]);
});

test('a device is deleted with a note, waits in the trash and is recovered', async ({ page }) => {
  await signIn(page);
  await page.goto('/inventory/register');
  await page.getByLabel('Search', { exact: true }).fill('COUNTER-53');
  await page.getByRole('button', { name: 'COUNTER-53', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'Device detail' });
  await panel.getByRole('button', { name: 'Delete', exact: true }).click();
  const box = page.getByRole('region', { name: 'Delete' });
  const confirm = box.getByRole('button', { name: 'Delete, to the trash' });
  await expect(confirm).toBeDisabled();
  await box.getByLabel('Why it is deleted').fill('It was never bought');
  await confirm.click();
  await expect(page.getByText('1 device is in the trash.')).toBeVisible();
  await expect(panel).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'COUNTER-53', exact: true })).toHaveCount(0);

  await page.getByRole('button', { name: 'Trash (1)' }).click();
  const row = page.getByRole('listitem').filter({ hasText: 'COUNTER-53' });
  await expect(row.getByText('It was never bought')).toBeVisible();
  await expect(row.getByText(/^Deleted by /)).toBeVisible();
  await row.getByRole('button', { name: 'Recover COUNTER-53' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Recover', exact: true }).click();
  await expect(page.getByText('The trash is empty.')).toBeVisible();
  await page.getByRole('button', { name: 'Back to the list' }).click();
  await page.getByRole('button', { name: 'COUNTER-53', exact: true }).click();
  await panel.getByText('History', { exact: true }).click();
  await expect(panel.getByText('Reason: It was never bought')).toBeVisible();
});

test('a device deleted here that a system still reports asks for something, and a Tag Ref and a name come back without a clash', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await signIn(page);
  await page.goto('/inventory/register');
  const panel = page.getByRole('complementary', { name: 'Device detail' });
  const box = page.getByRole('region', { name: 'Delete' });
  const search = page.getByLabel('Search', { exact: true });
  // Active Directory knows SRV-1, and nobody has registered it.
  const add = async (tag: string) => {
    await page.getByRole('button', { name: 'Add devices' }).click();
    await page.getByRole('button', { name: 'Laptop', exact: true }).click();
    await page.getByLabel('Device names').fill('SRV-1');
    await page.getByLabel('Device names').press('Enter');
    await page.getByLabel('Tag Ref').fill(tag);
    await page.getByLabel('Location').fill('Main office');
    await page.getByLabel('Area in charge').fill('Support');
    await page.getByLabel('Compliance category').selectOption('2');
  };
  const remove = async () => {
    await panel.getByRole('button', { name: 'Delete', exact: true }).click();
    await box.getByLabel('Why it is deleted').fill('Replaced');
    await box.getByRole('button', { name: 'Delete, to the trash' }).click();
    await expect(panel).toHaveCount(0);
  };
  const save = page.getByRole('button', { name: 'Add 1 device' });
  await add('TR-600');
  await save.click();
  await expect(panel.getByRole('heading', { name: 'SRV-1' })).toBeVisible();
  await remove();
  await page.getByRole('button', { name: /^Needs something/ }).click();
  await expect(page.getByRole('heading', { name: '1 deleted device is still in a system' })).toBeVisible();
  await expect(page.getByText(/^Deleted here on .* It still appears in: Active Directory$/)).toBeVisible();
  await page.goto('/inventory');
  await search.fill('SRV-1');
  await expect(page.getByRole('row', { name: /SRV-1/ }).getByText('Deleted here')).toBeVisible();
  await page.getByRole('button', { name: 'SRV-1', exact: true }).click();
  await page.getByRole('link', { name: 'See it in the trash' }).click();
  await expect(page.getByRole('button', { name: 'Recover SRV-1', exact: true })).toBeVisible();

  // Its Tag Ref is still its own until a person passes it on.
  await page.getByRole('button', { name: 'Back to the list' }).click();
  await add('tr-600');
  await expect(page.getByText(/^The Tag Ref tr-600 is of SRV-1, which is in the trash\./)).toBeVisible();
  await expect(save).toBeDisabled();
  await page.getByRole('button', { name: 'Use the Tag Ref here' }).click();
  await save.click();
  await expect(panel.getByRole('heading', { name: 'SRV-1' })).toBeVisible();

  // Its name is of the new one now, so it comes back kept.
  await page.getByRole('button', { name: 'Trash (1)' }).click();
  await page.getByRole('button', { name: 'Recover SRV-1', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Recover', exact: true }).click();
  await page.getByRole('region', { name: 'Another device in service is named SRV-1 now.' }).getByRole('button', { name: 'Recover it kept' }).click();
  await expect(page.getByText('The trash is empty.')).toBeVisible();
  await page.getByRole('button', { name: 'Back to the list' }).click();
  await search.fill('SRV-1');
  const both = page.getByRole('button', { name: 'SRV-1', exact: true });
  await expect(both).toHaveCount(2);
  for (const left of [1, 0]) {
    await both.first().click();
    await remove();
    await expect(both).toHaveCount(left);
  }
  expect(errors).toEqual([]);
});

test('a device registered here is in Devices once, says so and opens its sheet', async ({ page }) => {
  await signIn(page);
  await page.goto('/inventory');
  await page.getByLabel('Search', { exact: true }).fill('SRV-DB');
  const row = page.getByRole('row', { name: /SRV-DB/ });
  await expect(row).toHaveCount(1);
  await expect(row.getByText('Registered here')).toBeVisible();
  await row.getByRole('button', { name: 'SRV-DB', exact: true }).click();
  await page.getByRole('link', { name: 'Open its record' }).click();
  await expect(page).toHaveURL(/inventory\/register\?device=/);
  await expect(page.getByRole('complementary', { name: 'Device detail' }).getByRole('heading', { name: 'SRV-DB' })).toBeVisible();
});

test('vulnerabilities follow a finding from a report to an owner and show coverage', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await signIn(page);
  await page.getByRole('link', { name: 'Inventory', exact: true }).click();
  await page.getByRole('link', { name: 'Vulnerabilities', exact: true }).click();
  await page.getByRole('button', { name: 'Scans loaded' }).click();
  await expect(page.getByText('No report loaded yet.')).toBeVisible();

  const xml = '<get_reports_response><report id="r1"><report id="r1"><scan_run_status>Done</scan_run_status><task id="t1"><name>Weekly</name></task><scan_end>' + new Date().toISOString() + '</scan_end>'
    + '<hosts><count>2</count></hosts><result_count><full>1</full><filtered>1</filtered></result_count><host><ip>10.0.0.1</ip></host><host><ip>10.0.0.9</ip></host><results>'
    + '<result id="00000000-0000-4000-8000-000000000001"><host>10.0.0.1</host><port>443/tcp</port><nvt oid="1.2.3"><name>Weak TLS</name><cve>CVE-2020-0001</cve></nvt><severity>9.1</severity><qod><value>90</value></qod></result>'
    + '</results></report></report></get_reports_response>';
  await page.getByLabel('Load report').setInputFiles({ name: 'weekly.xml', mimeType: 'text/xml', buffer: Buffer.from(xml) });
  await expect(page.getByText('Report applied.')).toBeVisible();
  await expect(page.getByText('1 new findings')).toBeVisible();
  await page.getByLabel('Load report').setInputFiles({ name: 'weekly.xml', mimeType: 'text/xml', buffer: Buffer.from(xml) });
  await expect(page.getByText('That report was already loaded.')).toBeVisible();
  await page.getByLabel('Load report').setInputFiles({ name: 'bad.xml', mimeType: 'text/xml', buffer: Buffer.from('<other/>') });
  await expect(page.getByText('This is not a Greenbone report.')).toBeVisible();

  await page.getByRole('button', { name: 'To fix', exact: true }).click();
  await expect(page.getByText(/Only scans that ended in \w+ \d{4} count\./)).toBeVisible();
  await page.getByRole('button', { name: 'Weak TLS' }).click();
  // Only the step that comes now asks for something.
  const finding = page.getByRole('complementary', { name: 'Finding detail: Weak TLS' });
  const now = finding.locator('[aria-current=step]');
  await expect(now).toContainText('Someone takes it');
  await finding.getByLabel('Assign to').selectOption({ label: 'Admin' });
  await finding.getByRole('button', { name: 'Assign', exact: true }).click();
  await expect(now).toContainText('It is being fixed');
  await finding.getByRole('button', { name: 'Start fixing' }).click();
  await expect(now).toContainText('Write what was done');
  await finding.getByLabel('What was done').fill('TLS 1.0 switched off');
  await finding.getByLabel('Ticket or change').fill('CHG-1');
  await finding.getByRole('button', { name: 'Record evidence' }).click();
  await expect(now).toContainText('The next scan confirms it');
  await page.keyboard.press('Escape');
  await expect(finding).toBeHidden();
  // What was written down is still read once the risk is accepted, when the steps are gone.
  await page.route(/\/vulnerabilities\/findings\/[0-9a-f-]+$/, async (route) => {
    const response = await route.fetch();
    const body = await response.json() as { finding: object };
    await route.fulfill({ response, json: { ...body, finding: { ...body.finding, status: 'RISK_ACCEPTED' } } });
  });
  await page.reload();
  await page.getByRole('table').getByText('Weak TLS').click();
  await expect(finding.getByText('TLS 1.0 switched off')).toBeVisible();
  await expect(now).toHaveCount(0);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await page.reload();

  await page.getByRole('button', { name: 'Devices scanned', exact: true }).click();
  await expect(page.getByText('Scanned, with findings').first()).toBeVisible();
  await page.getByRole('button', { name: 'How it is going' }).click();
  await expect(page.getByRole('img', { name: 'Open findings by severity after each scan' })).toBeVisible();
  // The devices registered here owe their notes like the others, and the report waits for them.
  await expect(page.getByText(/required notes are missing, so the report cannot be downloaded yet/)).toBeVisible();
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Vulnerabilities', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'What counts as a finding' })).toBeVisible();
  // How Greenbone stands is seen from the inventory itself, not only from the settings.
  await page.getByRole('link', { name: 'Sources', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Greenbone' })).toBeVisible();
  await expect(page.getByText(/Tasks scanned in \w+ \d{4}: 1/)).toBeVisible();
  expect(errors).toEqual([]);
});

test('IT notices from the address to the public status page', async ({ page }) => {
  // It waits for an email to fail.
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await signIn(page);
  await page.getByRole('link', { name: 'IT notifications' }).click();
  await expect(page.getByText('Nobody is waiting for news')).toBeVisible();

  await page.getByRole('link', { name: 'New notice' }).first().click();
  await expect(page.getByRole('list', { name: 'What comes next' })).toBeVisible();
  await page.getByRole('button', { name: /^Outage/ }).click();
  await page.getByLabel('Services affected').fill('Wi-Fi & VPN');
  await page.getByLabel('To *').fill('team@example.com, nobody');
  await expect(page.getByText('Not an email address: nobody')).toBeVisible();
  await page.getByLabel('To *').fill('team@example.com');
  await expect(page.getByText('Still to fill in: Description.')).toBeVisible();
  await page.getByLabel('Description *').fill('The wireless network is down.');
  // What is missing is said before, with a link to where it is set, and sending waits for it.
  await expect(page.getByText('There is no mail server yet')).toBeVisible();
  await expect(page.getByText('Set the public address under Settings first').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send notice' })).toBeDisabled();

  await page.getByRole('link', { name: 'Set it' }).last().click();
  await page.getByLabel('Public address of this application').fill('https://status.example.com');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
  // A mail server that answers nobody: the email will fail, and that must be seen.
  await page.getByRole('link', { name: 'Mail', exact: true }).click();
  await page.getByLabel('Server', { exact: true }).fill('127.0.0.1');
  await page.getByLabel('Port').fill('9');
  await page.getByLabel(/^From|^Sender/).fill('it@example.com');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(/Saved/).first()).toBeVisible();

  // What was typed is still there after going away, and trying another kind erases nothing.
  await page.getByRole('link', { name: 'IT notifications' }).click();
  await page.getByRole('link', { name: 'New notice' }).first().click();
  await page.getByRole('button', { name: /^General message/ }).click();
  await page.getByRole('button', { name: /^Outage/ }).click();
  await expect(page.getByLabel('Description *')).toHaveValue('The wireless network is down.');
  // The email is drawn beside it without asking.
  await expect(page.frameLocator('iframe').getByText('Wi-Fi & VPN').first()).toBeVisible();
  await page.getByRole('button', { name: 'Send notice' }).click();
  await expect(page.getByRole('dialog')).toContainText('Send it now to team@example.com?');
  await page.getByRole('dialog').getByRole('button', { name: 'Send notice' }).click();

  // It lands on Now with the notice open, ready to be followed.
  const work = page.getByRole('region', { name: 'Wi-Fi & VPN' });
  await expect(work.getByRole('heading', { name: 'Wi-Fi & VPN' })).toBeVisible();
  const link = await work.getByRole('link', { name: /\/status\/[0-9a-f]{48}/ }).textContent();
  const path = new URL(link!).pathname;
  await work.getByRole('button', { name: 'Identified' }).click();
  await work.getByLabel('What do you want to say?').fill('We found the cause.');
  await work.getByRole('button', { name: 'Publish and email' }).click();
  await expect(work.getByRole('listitem').filter({ hasText: 'We found the cause.' })).toContainText('Identified');
  await work.getByRole('button', { name: 'Only IT' }).click();
  await work.getByLabel('Note').fill('Switch 4 was unplugged');
  await work.getByRole('button', { name: 'Save the note' }).click();
  await expect(work.getByRole('listitem').filter({ hasText: 'Switch 4 was unplugged' })).toContainText('Only IT');
  // Why nobody received it, and what to do. The buttons are read again every fifteen seconds.
  await expect(work.getByText('Nobody received it. See why under Emails')).toBeVisible({ timeout: 40_000 });
  await expect(page.getByRole('group', { name: 'Choose a notice' }).getByRole('button', { name: /Wi-Fi & VPN.*Identified.*The email failed/ })).toBeVisible({ timeout: 20_000 });

  // Anyone with the link reads it without signing in; the internal remark never shows.
  const stranger = await page.context().browser()!.newContext();
  const anon = await stranger.newPage();
  await anon.goto(new URL(path, page.url()).toString());
  await expect(anon.getByRole('heading', { name: 'Wi-Fi & VPN' })).toBeVisible();
  await expect(anon.getByText('We found the cause.')).toBeVisible();
  await expect(anon.getByText('Identified').first()).toBeVisible();
  await expect(anon.getByText('Switch 4 was unplugged')).toHaveCount(0);
  // A connection that fails does not mean that the notice is gone.
  await anon.route('**/api/notifications/public/*', (route) => route.abort());
  await anon.reload();
  await expect(anon.getByText('It could not be read. It tries again')).toBeVisible({ timeout: 15_000 });
  await anon.unrouteAll();

  await work.getByRole('button', { name: 'Revoke the link' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Revoke the link' }).click();
  await expect(work.getByText('The link was revoked')).toBeVisible();
  await anon.reload();
  await expect(anon.getByText('This page is not available.')).toBeVisible();
  await stranger.close();

  // Finished: it is only opened again on purpose.
  await work.getByRole('button', { name: 'Everyone' }).click();
  await work.getByRole('button', { name: 'Resolved' }).click();
  await work.getByLabel('What do you want to say?').fill('It works again.');
  await work.getByRole('button', { name: 'Publish and email' }).click();
  await expect(work.getByText('This notice is finished.')).toBeVisible();
  await expect(work.getByRole('button', { name: 'Closed' })).toBeVisible();
  await work.getByRole('button', { name: 'Open it again' }).click();
  await expect(work.getByRole('button', { name: 'Investigating' })).toHaveAttribute('aria-pressed', 'true');

  expect(errors).toEqual([]);
});

test('IT notices that stay, are stopped and are found again, and a new template', async ({ page }) => {
  // It waits for the screen to read again on its own.
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await signIn(page);
  await page.getByRole('link', { name: 'IT notifications' }).click();
  // The last one waiting, chosen by the screen itself, stays to be seen after it is finished. It is finished already, so it is listed
  // only once its last email has given up.
  const work = page.getByRole('region', { name: 'Wi-Fi & VPN' });
  await expect(work.getByRole('heading', { name: 'Wi-Fi & VPN' })).toBeVisible({ timeout: 60_000 });
  await page.route('**/api/notifications/now', (route) => route.fulfill({ json: { items: [], open: 0 } }));
  await expect(page.getByText('Nobody is waiting for news')).toBeVisible({ timeout: 25_000 });
  await expect(work.getByRole('heading', { name: 'Wi-Fi & VPN' })).toBeVisible();
  await page.unroute('**/api/notifications/now');

  // A scheduled one can be stopped.
  await page.getByRole('link', { name: 'New notice' }).first().click();
  await page.getByRole('button', { name: /^General message/ }).click();
  await page.getByLabel('Title *').fill('New printers');
  await page.getByLabel('Message *').fill('On Monday.');
  await page.getByLabel('To *').fill('team@example.com');
  await page.getByRole('button', { name: 'Later', exact: true }).click();
  await page.getByLabel('Day and time').fill(`${new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10)}T09:00`);
  await page.getByRole('button', { name: 'Schedule notice' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Schedule notice' }).click();
  const later = page.getByRole('region', { name: 'New printers' });
  await expect(later.getByText('It goes out on its own on')).toBeVisible();
  await later.getByRole('button', { name: 'Do not send it' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Do not send it' }).click();
  await expect(later.getByText('Archived: Stopped before it was sent')).toBeVisible();
  await expect(later.getByText('Not sent', { exact: true }).first()).toBeVisible();

  // The history opens one beside the list.
  await page.getByRole('link', { name: 'History', exact: true }).click();
  await expect(page.getByText('2 notices')).toBeVisible();
  await page.getByRole('button', { name: 'Archived', exact: true }).click();
  await expect(page.getByText('1 notice', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'New printers' }).click();
  await expect(page.getByRole('complementary', { name: 'Notice: New printers' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('complementary')).toHaveCount(0);

  // A new template starts from the default of its kind and is drawn with sample data.
  await page.getByRole('link', { name: 'Templates', exact: true }).click();
  await page.getByRole('region', { name: 'General message' }).getByRole('button', { name: 'New template' }).click();
  await expect(page.frameLocator('iframe').getByText('New printers next week').first()).toBeVisible();
  await page.getByRole('button', { name: 'HTML' }).click();
  await expect(page.getByLabel('Body (HTML)')).toHaveValue(/\{\{body\}\}/);
  await page.getByLabel('Name').fill('Short message');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('region', { name: 'General message' }).getByText('Short message')).toBeVisible();
  expect(errors).toEqual([]);
});

test('fits a phone, shows the icons and follows the chosen language', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  await expect(page.getByRole('link', { name: 'Accounts and roles' })).toBeHidden();
  await page.getByRole('button', { name: 'Menu' }).click();
  // Every entry of the menu has its icon, drawn and hidden from screen readers.
  const links = page.getByRole('navigation', { name: 'Menu' }).getByRole('link');
  const count = await links.count();
  expect(count).toBeGreaterThan(5);
  for (let index = 0; index < count; index += 1) await expect(links.nth(index).locator('svg[aria-hidden="true"]')).toHaveCount(1);
  await page.getByRole('navigation', { name: 'Menu' }).getByRole('link', { name: 'Help' }).click();
  await page.getByRole('link', { name: 'Getting started' }).click();
  await expect(page.getByRole('heading', { name: 'First setup (administrator)' })).toBeVisible();
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  for (const name of ['Audit', 'Backups', 'Accounts and roles', 'System status', 'Groups']) {
    if (!(await page.getByRole('navigation', { name: 'Menu' }).isVisible())) await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('navigation', { name: 'Menu' }).getByRole('link', { name }).click();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect([name, await overflow()]).toEqual([name, 0]);
    // A table that is wider than the phone scrolls in its own box.
    for (const table of await page.locator('table').all()) {
      const box = await table.evaluate((element) => ({ wide: element.scrollWidth > element.clientWidth + 1, scrolls: getComputedStyle(element.closest('div') ?? element).overflowX }));
      if (box.wide) expect(['auto', 'scroll']).toContain(box.scrolls);
    }
  }
  // The question is asked above the panel that covers the screen.
  await page.goto('/configuration/groups');
  await page.getByRole('button', { name: 'New group' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Night shift');
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('Night shift')).toHaveCount(0);
  if (!(await page.getByRole('navigation', { name: 'Menu' }).isVisible())) await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByText('Admin', { exact: false }).first().click();
  await page.getByRole('button', { name: 'Español' }).click();
  await page.getByRole('link', { name: 'Cuentas y roles' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Cuentas y roles' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test('the company looks like itself: pictures that are never stretched, and sign-in with the directory set up in order', async ({ page }) => {
  await signIn(page);
  await page.goto('/configuration/company');
  /** A wide picture, like most logos. */
  const wide = async (color: string) => Buffer.from(await page.evaluate((fill) => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 1200, height: 300 });
    const pen = canvas.getContext('2d')!;
    pen.fillStyle = fill; pen.fillRect(0, 60, 300, 180); pen.font = '200px sans-serif'; pen.fillText('EXAMPLE', 340, 220);
    return canvas.toDataURL('image/png').split(',')[1]!;
  }, color), 'base64');
  const choose = async (title: string, color: string) => {
    const part = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: title }) });
    await part.locator('input[type=file]').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: await wide(color) });
    await expect(part.getByRole('img', { name: title })).toBeVisible();
    return part.getByRole('img', { name: title }).evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight]);
  };
  expect(await choose('Logo for light backgrounds', '#0f172a')).toEqual([800, 200]);
  // The tab icon is drawn inside a square before there is one of its own.
  await expect(page.locator('link[rel=icon]')).toHaveAttribute('href', /^data:image\/png/);
  expect(await choose('Logo for dark backgrounds', '#ffffff')).toEqual([800, 200]);
  expect(await choose('Square icon', '#0f172a')).toEqual([256, 256]);
  // One icon is enough: a dark symbol turns white in the dark theme, and one with colours goes on white.
  const seen = () => page.evaluate(async () => {
    const image = [...document.querySelectorAll<HTMLImageElement>('img[alt=""]')].find((entry) => entry.offsetWidth > 0)!;
    // While it is being changed it cannot be read: it is asked again.
    try { await image.decode(); } catch { return []; }
    const canvas = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
    const pen = canvas.getContext('2d')!;
    pen.drawImage(image, 0, 0, 64, 64);
    // Inside the symbol, and in the empty room above it.
    return [[8, 32], [32, 4]].map(([x, y]) => [...pen.getImageData(x!, y!, 1, 1).data].join());
  });
  const dark = (on: boolean) => page.evaluate((value) => document.documentElement.classList.toggle('dark', value), on);
  await expect.poll(seen).toEqual(['15,23,42,255', '0,0,0,0']);
  await dark(true);
  await expect.poll(seen).toEqual(['255,255,255,255', '0,0,0,0']);
  await choose('Square icon', '#1d4ed8');
  await expect.poll(seen).toEqual(['29,78,216,255', '255,255,255,255']);
  await dark(false);
  await expect.poll(seen).toEqual(['29,78,216,255', '0,0,0,0']);
  // Whatever is printed carries the company on top, and the menu stays out.
  const printed = page.locator('img[src*="/images/logo?"]:visible, img[src$="/images/logo"]:visible').first();
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByText('Example Co', { exact: true }).filter({ visible: true })).toHaveCount(1);
  await expect(printed).toBeVisible();
  // Paper is white, so the dark theme is left for the screen.
  await dark(true);
  expect(await page.getByRole('heading', { level: 1 }).evaluate((element) => { const probe = document.createElement('canvas').getContext('2d')!; probe.fillStyle = getComputedStyle(element).color; probe.fillRect(0, 0, 1, 1); return Math.max(...probe.getImageData(0, 0, 1, 1).data.slice(0, 3)); })).toBeLessThan(80);
  await dark(false);
  await page.emulateMedia({ media: 'screen' });

  // A notice is drawn as it will be received: with the logo, and with what is new on top.
  await page.goto('/notifications/templates');
  const outage = page.getByRole('region', { name: 'Outage', exact: true });
  await outage.getByRole('button', { name: 'Edit' }).first().click();
  const drawn = page.frameLocator('iframe');
  const logo = drawn.locator('img');
  await expect(logo).toBeVisible();
  expect(await logo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(800);
  await page.getByRole('button', { name: 'Update', exact: true }).click();
  await expect(drawn.getByText('Latest update: Resolved')).toBeVisible();
  // Any template can take the design of the application, and nothing is saved until it is asked.
  await expect(page.getByRole('button', { name: 'Use the application design' })).toHaveCount(0);
  await page.getByRole('button', { name: 'HTML' }).click();
  await page.getByLabel('Body (HTML)').fill('<p>{{description}}</p>');
  await expect(drawn.getByText('Unplanned service outage')).toHaveCount(0);
  await page.getByRole('button', { name: 'Use the application design' }).click();
  await expect(drawn.getByText('Unplanned service outage')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();

  // An alert that names a person does not take the usual list.
  await page.getByRole('link', { name: 'New notice' }).first().click();
  await page.getByRole('button', { name: /^Data loss alert/ }).click();
  await page.getByLabel('Sender email').fill('person@example.com');
  await expect(page.getByLabel('To *')).toHaveValue('');
  await page.getByRole('button', { name: 'Add person@example.com' }).click();
  await expect(page.getByLabel('To *')).toHaveValue('person@example.com');

  await page.goto('/configuration/security?section=directory');
  await expect(page.getByRole('button', { name: 'Turn on' })).toBeDisabled();
  await page.getByLabel('Domain controller').fill('127.0.0.1');
  await page.getByLabel('Where to look for people (base DN)').fill('DC=example,DC=com');
  await page.getByLabel('Lookup account', { exact: true }).fill('lookup@example.com');
  await page.getByLabel('Lookup account password').fill('Not-A-Real-One-1');
  await page.getByText('Port and certificate').click();
  await page.getByLabel('Port', { exact: true }).fill('1');
  await page.getByRole('button', { name: 'Save and test' }).click();
  // Saved, and said in words what is wrong and where to look.
  await expect(page.getByText('Saved, but it does not work yet. The controller could not be reached.')).toBeVisible();
  await expect(page.getByText('Nobody can get in yet: add at least one group.')).toBeVisible();
  await page.getByLabel('Find a group by its name').fill('CN=Helpdesk,OU=Groups,DC=example,DC=com');
  await page.getByRole('button', { name: 'Find' }).click();
  // The least it can give, until somebody chooses more.
  await expect(page.getByRole('combobox', { name: 'What they may do' }).locator('option:checked')).toHaveText('Viewers');
  await page.getByRole('button', { name: 'Turn on' }).click();
  await expect(page.getByRole('button', { name: 'Turn off' })).toBeVisible();

  await page.getByText('Admin', { exact: true }).last().click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByLabel('Username or email')).toBeVisible();
  await expect(page.getByText('Use the same username and password as on your computer.')).toBeVisible();
  // A local account still gets in by its email; the directory is left off for the tests that follow.
  await page.getByLabel('Username or email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  // Back where they were.
  await page.getByRole('button', { name: 'Turn off' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Turn off' }).click();
  await expect(page.getByRole('button', { name: 'Turn on' })).toBeVisible();
});
