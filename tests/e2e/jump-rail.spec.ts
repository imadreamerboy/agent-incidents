import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 1440, height: 900 } });

test('Back and Forward restore reading positions across rail jumps and filters', async ({ page }) => {
  await page.goto('/');
  const marks = page.getByRole('navigation', { name: 'Timeline entries' }).getByRole('link');
  await expect(marks.first()).toHaveAttribute('aria-current', 'location');
  const position = () => page.evaluate(() => window.scrollY);
  await page.evaluate(() => window.scrollTo(0, 100));
  await expect.poll(position).toBe(100);
  await marks.nth(3).click();
  await expect(marks.nth(3)).toHaveAttribute('aria-current', 'location');
  const jumped = await position();
  expect(jumped).toBeGreaterThan(100);
  await page.goBack();
  await expect.poll(position).toBe(100);
  await page.goForward();
  await expect.poll(position).toBe(jumped);

  await page.goBack();
  await expect.poll(position).toBe(100);
  const provider = page.getByRole('button', { name: 'Example lab A', exact: true });
  await provider.focus();
  await page.keyboard.press('Space');
  await expect(provider).toHaveAttribute('aria-pressed', 'true');
  await expect(provider).toBeFocused();
  await expect.poll(position).toBe(100);
  await page.evaluate(() => window.scrollTo(0, 400));
  await expect.poll(position).toBe(400);
  await page.goBack();
  await expect(provider).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(position).toBe(100);
  await page.goForward();
  await expect(provider).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(position).toBe(400);
});

test('the rail takes one Tab stop and browses entries without adding history', async ({ page, browserName }) => {
  await page.goto('/?order=asc');
  const rail = page.getByRole('navigation', { name: 'Timeline entries' });
  const marks = rail.getByRole('link');
  await expect(marks.first()).toHaveAttribute('aria-current', 'location');
  await expect(rail.locator('[tabindex="0"]')).toHaveCount(1);
  const historyLength = await page.evaluate(() => history.length);
  await marks.first().focus();
  for (const [key, index] of [['ArrowDown', 1], ['ArrowUp', 0], ['End', 6], ['Home', 0]] as const) {
    await page.keyboard.press(key);
    await expect(marks.nth(index)).toBeFocused();
    await expect(marks.nth(index)).toHaveAttribute('aria-current', 'location');
    await expect(page.locator('article').nth(index)).toBeInViewport();
  }
  expect(await page.evaluate(() => history.length)).toBe(historyLength);
  await page.keyboard.press('Escape');
  await expect(page.locator('.jump-label')).toBeHidden();
  await page.keyboard.press(browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab');
  await expect(rail.locator(':focus')).toHaveCount(0);
});

test('drag follows the pointer outside the rail and releasing does not activate the starting link', async ({ page }) => {
  await page.goto('/');
  const marks = page.getByRole('navigation', { name: 'Timeline entries' }).getByRole('link');
  await expect(marks.first()).toHaveAttribute('aria-current', 'location');
  const start = (await marks.first().boundingBox())!;
  const end = (await marks.nth(4).boundingBox())!;
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(end.x - 20, end.y + end.height / 2, { steps: 6 });
  await expect(marks.nth(4)).toHaveAttribute('aria-current', 'location');
  await page.mouse.up();
  await expect(page).toHaveURL('/');
  await expect(page.locator('article').nth(4)).toBeInViewport();
  await page.mouse.move(400, 200);
  await expect(page.locator('.jump-label')).toBeHidden();
  await marks.nth(1).click();
  await expect(page).toHaveURL('/' + await marks.nth(1).getAttribute('href'));
});

test('arrows follow filtered report months and Enter opens the selected month', async ({ page }) => {
  await page.goto('/?mode=reported&year=2026');
  const marks = page.getByRole('navigation', { name: 'Report months' }).getByRole('link');
  await expect(marks).toHaveCount(2);
  await marks.first().focus();
  await page.keyboard.press('ArrowDown');
  await expect(marks.last()).toBeFocused();
  await expect(page.locator('.jump-label')).toContainText('Sep 2026');
  await expect(page.locator('.jump-label')).toContainText('9 sources');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/?mode=reported&year=2026' + await marks.last().getAttribute('href'));
});

test('click, wheel and keyboard navigation follow the current entry', async ({ page, browserName }) => {
  await page.goto('/');
  const rail = page.getByRole('navigation', { name: 'Timeline entries' });
  const marks = rail.getByRole('link');
  const entries = page.locator('article');
  await expect(marks.first()).toHaveAttribute('aria-current', 'location');
  await marks.nth(1).click();
  await expect(marks.nth(1)).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(marks.nth(2)).toHaveAttribute('aria-current', 'location');
  await page.mouse.move(400, 200);
  const delta = await entries.nth(3).evaluate(entry => entry.getBoundingClientRect().top - 32);
  await page.mouse.wheel(0, delta);
  await expect(marks.nth(3)).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(marks.nth(4)).toHaveAttribute('aria-current', 'location');
  await rail.getByRole('button', { name: 'Previous incident' }).click();
  await expect(marks.nth(3)).toHaveAttribute('aria-current', 'location');
  await rail.getByRole('button', { name: 'Next incident' }).click();
  await expect(marks.nth(4)).toBeFocused();
  await page.keyboard.press(browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab');
  await expect(entries.nth(4).locator('h3 a')).toBeFocused();
  await page.goBack();
  await expect(page).toHaveURL('/');
});
