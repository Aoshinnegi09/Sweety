import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import { readFile, mkdir } from 'node:fs/promises';

const password = 'BrowserTest123!';
const slots = ['morning', 'breakfast', 'lunch', 'dinner'];

async function register(page, name = 'Test Patient') {
  const email = 'e2e-' + randomUUID() + '@example.com';
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign up' }).click();
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(
    page.getByRole('heading', { name: 'Hello, ' + name.split(' ')[0] + '!' })
  ).toBeVisible();
  return email;
}

async function add(page, { date, slot, value }) {
  await page.getByRole('button', { name: 'Add reading', exact: true }).click();
  const modal = page.getByRole('dialog');
  await modal.getByLabel('Date', { exact: true }).fill(date);
  await modal.getByLabel('Time slot').selectOption(slot);
  await modal.getByLabel('Glucose value').fill(String(value));
  await modal.getByRole('button', { name: 'Save reading' }).click();
  await expect(modal).not.toBeVisible();
  await expect(page.getByText('Reading saved.', { exact: true })).toBeVisible();
}

async function audit(page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(
    results.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      nodes: v.nodes.map((n) => ({ target: n.target, detail: n.failureSummary }))
    }))
  ).toEqual([]);
}

test('registration, validation, CRUD, reports, CSV and private user isolation', async ({
  page,
  browser
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await audit(page);
  const email = await register(page);
  await add(page, { date: '2024-03-15', slot: 'morning', value: 100 });
  await add(page, { date: '2024-03-15', slot: 'lunch', value: 150 });
  await add(page, { date: '2024-02-29', slot: 'dinner', value: 130 });

  await page.getByRole('button', { name: 'Add reading', exact: true }).click();
  const modal = page.getByRole('dialog');
  await modal.getByLabel('Date', { exact: true }).fill('2024-03-15');
  await modal.getByLabel('Time slot').selectOption('morning');
  await modal.getByRole('button', { name: 'Save reading' }).click();
  await expect(modal.getByRole('alert')).toHaveText('Please enter a glucose value.');
  await modal.getByLabel('Glucose value').fill('100.5');
  await modal.getByRole('button', { name: 'Save reading' }).click();
  await expect(modal.getByRole('alert')).toContainText('whole number');
  await modal.getByLabel('Glucose value').fill('110');
  await modal.getByRole('button', { name: 'Save reading' }).click();
  await expect(modal.getByRole('alert')).toContainText('already have a Morning');
  await modal.getByRole('button', { name: 'Cancel' }).click();

  await page.getByRole('button', { name: 'History', exact: true }).click();
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(4);
  await page.getByLabel('From date').fill('2024-03-01');
  await page.getByLabel('To date').fill('2024-03-15');
  await page.getByLabel('Time slot').selectOption('morning');
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(2);
  await page.getByRole('button', { name: 'Edit Morning (fasting) on 2024-03-15' }).click();
  await modal.getByLabel('Glucose value').fill('110');
  await modal.getByRole('button', { name: 'Save reading' }).click();
  await expect(page.getByRole('table')).toContainText('110');
  await page.getByRole('button', { name: 'Reports', exact: true }).click();
  await page.getByLabel('Selected date').fill('2024-03-15');
  await page.getByRole('button', { name: 'Daily', exact: true }).click();
  await expect(page.locator('.metric').filter({ hasText: 'Average glucose' })).toContainText(
    '130.0'
  );
  await audit(page);
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export CSV' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('sweety-readings-2024-03-15-to-2024-03-15.csv');
  const csv = await readFile(await download.path(), 'utf8');
  expect(csv).toBe(
    'date,time_slot,glucose_mg_dl\r\n2024-03-15,Morning (fasting),110\r\n2024-03-15,After lunch,150\r\n'
  );
  await page.getByRole('button', { name: 'Previous month', exact: true }).click();
  await expect(page.locator('.metric').filter({ hasText: 'Average glucose' })).toContainText(
    '130.0'
  );

  await audit(page);
  if (process.env.SWEETY_SCREENSHOTS)
    await page.screenshot({
      path: process.env.SWEETY_SCREENSHOTS + '/report-export.png',
      fullPage: true
    });
  await page.getByRole('button', { name: 'History', exact: true }).click();
  await page.getByRole('button', { name: 'Delete After lunch on 2024-03-15' }).click();
  await page.getByRole('button', { name: 'Delete reading', exact: true }).click();
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(3);
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Hello, Test!' })).toBeVisible();
  const other = await browser.newContext();
  try {
    const otherPage = await other.newPage();
    await register(otherPage, 'Another Patient');
    await otherPage.getByRole('button', { name: 'History', exact: true }).click();
    await expect(otherPage.getByRole('heading', { name: 'No readings yet' })).toBeVisible();
  } finally {
    await other.close();
  }
});

test('history pagination, empty filters, desktop and mobile accessibility', async ({ page }) => {
  await register(page, 'Alex Morgan');
  const date = '2024-03-';
  // Seed via the authenticated API to keep the browser test fast, exercising the same server validation.
  for (let day = 1; day <= 8; day++) {
    for (let s = 0; s < 4; s++) {
      const result = await page.request.post('/api/readings', {
        data: {
          date: date + String(day).padStart(2, '0'),
          slot: slots[s],
          value: 90 + day * 3 + s * 9
        }
      });
      expect(result.status()).toBe(201);
    }
  }
  await page.getByRole('button', { name: 'History', exact: true }).click();
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(11);
  await expect(page.getByText('Showing 1–10 of 32')).toBeVisible();
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByText('Showing 11–20 of 32')).toBeVisible();
  await page.getByRole('button', { name: 'Previous page' }).click();
  await expect(page.getByText('Showing 1–10 of 32')).toBeVisible();
  await page.getByLabel('From date').fill('2024-04-01');
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await expect(page.getByRole('heading', { name: 'No matching readings' })).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(11);
  await audit(page);
  if (process.env.SWEETY_SCREENSHOTS) {
    await mkdir(process.env.SWEETY_SCREENSHOTS, { recursive: true });
    await page.screenshot({
      path: process.env.SWEETY_SCREENSHOTS + '/history.png',
      fullPage: true
    });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true);
  await audit(page);
  if (process.env.SWEETY_SCREENSHOTS)
    await page.screenshot({
      path: process.env.SWEETY_SCREENSHOTS + '/history-mobile.png',
      fullPage: true
    });
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('button', { name: 'Overview', exact: true }).click();
  await page.getByRole('button', { name: 'Add reading', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await audit(page);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
});

test('report calendar month buttons keep the date valid', async ({ page }) => {
  await register(page);
  await page.getByRole('button', { name: 'Reports', exact: true }).click();
  await page.getByLabel('Selected date').fill('2024-01-31');
  await page.getByRole('button', { name: 'Go to next calendar month' }).click();
  await expect(page.getByLabel('Selected date')).toHaveValue('2024-02-29');
  await page.getByRole('button', { name: 'Go to previous calendar month' }).click();
  await expect(page.getByLabel('Selected date')).toHaveValue('2024-01-29');
  await page.getByRole('button', { name: 'Daily', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Export CSV' })).toBeDisabled();
});
