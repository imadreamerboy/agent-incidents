import { expect, test } from '@playwright/test';

test('All time previews linear monthly counts and lets readers select a month directly', async ({ page }) => {
  await page.goto('/');
  const allTime = page.getByRole('button', { name: 'All time' });
  const chart = page.getByRole('group', { name: 'Months in 2026' });
  await expect(allTime).toHaveAttribute('aria-pressed', 'true');
  await expect(chart.getByRole('button')).toHaveCount(12);
  await expect(page.getByText('6 incidents in 2026')).toBeVisible();
  await expect(page.locator('#example-unknown-date')).toBeVisible();

  const heights = await chart.locator('.bar').evaluateAll(bars => bars.map(bar => bar.getBoundingClientRect().height));
  expect(heights[0]).toBe(0);
  expect(heights[5]).toBeGreaterThan(0);
  expect(heights[7]).toBeCloseTo(2 * heights[5], 1);
  expect(heights[8]).toBeCloseTo(3 * heights[5], 1);

  await chart.getByRole('button', { name: 'September 2026, 3 incidents' }).click();
  await expect(page).toHaveURL('/?year=2026&month=09');
  await expect(page.locator('article')).toHaveCount(3);
  await allTime.click();
  await expect(page).toHaveURL('/');
  await expect(page.locator('article')).toHaveCount(7);
  await page.getByRole('radio', { name: 'Sources' }).check();
  await expect(page.getByText('10 sources in 2026')).toBeVisible();
  await expect(chart.getByRole('button', { name: 'September 2026, 9 sources' })).toBeVisible();
  await expect(page.locator('article')).toHaveCount(11);
});

test('selecting a year and month filters incidents and preserves browser history', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/');
  const entries = page.locator('article');
  await expect(entries).toHaveCount(7);
  await page.getByRole('button', { name: '2026, 6 incidents', exact: true }).click();
  await expect(entries).toHaveCount(6);
  await expect(page.locator('#example-unknown-date')).toHaveCount(0);

  const september = page.getByRole('button', { name: 'September 2026, 3 incidents', exact: true });
  await september.focus();
  await page.keyboard.press('Enter');
  await expect(september).toHaveAttribute('aria-pressed', 'true');
  await expect(entries).toHaveCount(3);
  await expect(page.locator('#example-range')).toHaveCount(0);
  expect(new URL(page.url()).searchParams.get('year')).toBe('2026');
  expect(new URL(page.url()).searchParams.get('month')).toBe('09');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.reload();
  await expect(september).toHaveAttribute('aria-pressed', 'true');
  await expect(entries).toHaveCount(3);
  await page.getByRole('button', { name: 'Clear date', exact: true }).click();
  await expect(entries).toHaveCount(7);
  await expect(page).toHaveURL('/');
  await page.goBack();
  await expect(september).toHaveAttribute('aria-pressed', 'true');
  await expect(entries).toHaveCount(3);
});

test('report month counts individual publications and the follow-up links to the complete incident', async ({ page }) => {
  await page.goto('/?mode=reported&year=2026');
  const entries = page.locator('article');
  await expect(entries).toHaveCount(10);
  await expect(page.locator('#report--example-incident-a--example-repository')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'September 2026, 9 sources', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'November 2026, 1 source', exact: true }).click();
  await expect(entries).toHaveCount(1);
  const followUp = page.locator('#report--example-incident-a--example-follow-up');
  await expect(followUp).toBeVisible();
  await followUp.getByRole('link', { name: 'View incident and all sources', exact: true }).click();
  await expect(page.locator('#example-incident-a')).toBeInViewport();
  await expect(page.locator('#example-incident-a .sources li')).toHaveCount(3);
});

test('inspecting a month compares dates without applying a filter', async ({ page, browserName }) => {
  await page.goto('/');
  const september = page.getByRole('button', { name: 'September 2026, 3 incidents' });
  const readout = page.locator('.comparison');
  await expect(september).toBeEnabled();
  await september.hover();
  await expect(readout).toContainText('3 cases by incident date');
  await expect(readout).toContainText('7 first reported');
  await expect(readout).toContainText('9 source entries for 7 cases');
  await page.getByRole('button', { name: 'October 2026, 0 incidents' }).focus();
  await page.keyboard.press(browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab');
  await expect(readout).toContainText('Nov 2026');
  await expect(readout).toContainText('0 first reported');
  await expect(readout).toContainText('1 source entry for 1 case');
  await expect(page).toHaveURL('/');
  await expect(page.locator('article')).toHaveCount(7);
  await september.click();
  await page.getByRole('radio', { name: 'Sources' }).check();
  await expect(page.locator('.segments .active b')).toHaveText('9');
  await expect(page.locator('.breakdown .case')).toHaveCount(7);
  await expect(page.locator('article')).toHaveCount(9);
});

test('undated counts jump to the entries excluded from the bars in either view', async ({ page }) => {
  for (const [url, id] of [['/', 'group-unknown'], ['/?mode=reported', 'group-report-date--unknown']]) {
    await page.goto(url);
    await expect(page.getByRole('button', { name: 'All time' })).toBeEnabled();
    await page.getByRole('link', { name: '1 undated' }).click();
    await expect(page).toHaveURL(url + '#' + id);
    await expect(page.locator('#' + id)).toBeInViewport();
  }
});

test('monthly totals switch the chronology, citations and timeline together', async ({ page }) => {
  await page.goto('/?year=2026&month=09');
  const breakdown = page.locator('.breakdown');
  const tabs = page.locator('.segments b');
  const shared = breakdown.locator('[data-case="example-multiple-providers"]');
  await expect(tabs).toHaveText(['3', '7', '9']);
  await expect(breakdown.locator('.case')).toHaveCount(3);
  await page.getByRole('radio', { name: 'First reported' }).check();
  await expect(page).toHaveURL('/?mode=first&year=2026&month=09');
  await expect(breakdown.locator('.case')).toHaveCount(7);
  await expect(breakdown.locator('.heading')).toContainText('3 dated earlier · 3 dated this month · 1 undated');
  await expect(page.locator('article').first()).toHaveId('example-incident-b');
  await expect(page.locator('#example-unknown-date .primary-date')).toContainText('16 Sep 2026');
  await expect(page.locator('#example-unknown-date .dates')).toContainText('Unknown');
  await shared.locator('summary').press('Enter');
  await expect(shared.locator('.sources li')).toHaveCount(1);
  await expect(shared.locator('.sources')).toContainText('Example publication');
  await page.getByRole('radio', { name: 'Sources' }).check();
  await expect(breakdown.locator('.case')).toHaveCount(7);
  await expect(shared.locator('.sources li')).toHaveCount(3);
  await expect(page.locator('article')).toHaveCount(9);
  await shared.getByRole('link', { name: 'Show in source timeline' }).click();
  await expect(page.locator('article:target')).toBeInViewport();
  await page.goBack();
  await page.goBack();
  await expect(page.getByRole('radio', { name: 'First reported' })).toBeChecked();
  await page.reload();
  await expect(breakdown.locator('.case')).toHaveCount(7);
  await page.getByRole('button', { name: 'Oldest first' }).click();
  await expect(page.locator('article').first()).toHaveId('example-approximate');
  await expect(breakdown.locator('.case').first()).toHaveAttribute('data-case', 'example-approximate');
  await page.getByRole('button', { name: 'Example evaluator', exact: false }).click();
  await expect(tabs).toHaveText(['0', '1', '1']);
  await expect(breakdown.locator('.case')).toHaveCount(1);
  await page.getByRole('radio', { name: 'Incident date' }).check();
  await expect(breakdown).toHaveCount(0);
  await expect(page.locator('#no-matches')).toBeVisible();
  await page.getByRole('radio', { name: 'First reported' }).check();
  await expect(page.locator('#example-unknown-date')).toBeVisible();
});

test('roadmap opens the first-report breakdown at a phone width', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/roadmap/');
  await page.getByRole('link', { name: /cases first reported in September 2026/ }).click();
  await expect(page.getByRole('radio', { name: 'First reported' })).toBeChecked();
  const row = page.locator('.breakdown [data-case="example-unknown-date"]');
  await row.locator('summary').click();
  await expect(row.locator('.sources')).toContainText('undated workspace change');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await row.getByRole('link', { name: 'Show in timeline' }).click();
  await expect(page.locator('#example-unknown-date')).toBeInViewport();
  await page.reload();
  await expect(page.locator('#example-unknown-date')).toBeInViewport();
  await page.getByRole('button', { name: 'Clear date' }).click();
  await expect(page).toHaveURL('/?mode=first');
  await expect(page.locator('.breakdown')).toHaveCount(0);
});
