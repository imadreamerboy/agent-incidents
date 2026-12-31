import { test, expect } from '@playwright/test';

test('mobile menu reveals the introduction and closes on navigation', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 600 });
  await page.goto('/');
  await expect(page.getByRole('radio', { name: 'Incident date' })).toBeEnabled();
  const menu = page.locator('.mobile-menu summary');
  const navigation = page.getByRole('navigation', { name: 'Primary' });
  await expect(navigation).toHaveCount(0);
  await menu.press('Enter');
  await expect(navigation).toBeVisible();
  await expect(page.locator('.mobile-menu .intro')).toBeVisible();
  await expect(page.getByRole('link', { name: 'How the collection works' })).toHaveAttribute('href', '/about/#methodology');
  await page.getByRole('link', { name: 'What’s new' }).click();
  await expect(page).toHaveURL('/changes/');
  await expect(navigation).toHaveCount(0);
  await menu.click();
  await navigation.getByRole('link', { name: 'Timeline' }).click();
  await expect(page).toHaveURL('/');
  await expect(navigation).toHaveCount(0);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(navigation).toBeVisible();
  await expect(page.getByRole('link', { name: 'How the collection works' })).toBeVisible();
});

test('mobile filters keep context and behaviour across views and resizing', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const toggle = page.getByRole('button', { name: /^Filters/ });
  const external = page.getByRole('button', { name: 'External deployment' });
  await expect(external).toBeHidden();
  await expect(toggle).toBeEnabled();
  await toggle.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await external.click();
  await expect(page.locator('article')).toHaveCount(1);
  await page.getByRole('button', { name: 'Evaluation', exact: true }).click();
  await expect(page.locator('article')).toHaveCount(7);
  await page.getByRole('button', { name: 'Message exchange' }).click();
  await expect(page.locator('article')).toHaveCount(1);
  await toggle.click();
  await expect(toggle).toBeFocused();
  await expect(page.locator('.selection')).toContainText('Message exchange');
  await page.getByRole('radio', { name: 'Sources' }).check();
  await page.reload();
  await expect(page.locator('article')).toHaveCount(3);
  await page.setViewportSize({ width: 1024, height: 900 });
  await expect(external).toHaveAttribute('aria-pressed', 'true');
  await external.click();
  await expect(page.locator('article')).toHaveCount(0);
  await page.goBack();
  await expect(page.locator('article')).toHaveCount(3);
  await page.getByRole('button', { name: 'Clear filters', exact: true }).click();
  await expect(page.locator('article')).toHaveCount(11);
});

test('incident page keeps the filtered timeline and the source of each line', async ({ page }) => {
  await page.goto('/?behaviour=message-exchange');
  await expect(page.locator('article')).toHaveCount(1);
  await page.getByRole('link', { name: /^View case/ }).click();
  await expect(page).toHaveURL(/incidents\/example-incident-a\/$/);
  await expect(page.locator('dd')).toContainText('A reviewer');
  await expect(page.locator('dd a')).toHaveAttribute('href', '#source--example-incident-a--example-report');
  await expect(page.locator('main a[href*="example.invalid"]')).toHaveCount(0);
  await page.goBack();
  await expect(page.locator('article')).toHaveCount(1);
  await page.locator('article .context-label a').click();
  await expect(page.locator('#event--example-incident-a--task-assigned')).toBeVisible();
  await page.goto('/incidents/example-unknown-date/');
  await expect(page.locator('dl')).toHaveCount(0);
  await expect(page.locator('.metadata')).toContainText('Incident date unknown');
});

test('change feed retains corrections and escapes XML', async ({ page, request }) => {
  await page.goto('/changes/');
  const json = await request.get('/changes.json');
  const xml = await request.get('/changes.rss');
  expect(json.headers()['content-type']).toContain('application/json');
  expect(xml.headers()['content-type']).toContain('application/rss+xml');
  const { items, version } = await json.json();
  expect(version).toBe(1);
  expect(items[0].kind).toBe('corrected');
  const ids = await page.locator('main li').evaluateAll(nodes => nodes.map(n => n.id));
  expect(ids).toEqual(items.map((item: { id: string }) => item.id));
  const parsed = await page.evaluate(raw => {
    const doc = new DOMParser().parseFromString(raw, 'application/xml');
    return [doc.querySelectorAll('parsererror').length, Array.from(doc.querySelectorAll('guid'), g => g.textContent?.split('#')[1]), doc.querySelector('item description')?.textContent];
  }, await xml.text());
  expect(parsed).toEqual([0, ids, items[0].changedOn + ' · ' + items[0].summary]);
});
