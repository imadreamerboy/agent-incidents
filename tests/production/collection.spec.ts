import { test, expect } from '@playwright/test';
import { loadCollection } from '../../src/lib/server/content';
import { site } from '../../src/lib/site';

const collection = loadCollection({ demo: false });

test('production renders every reviewed anchor and publication exactly once', async ({ page }) => {
  const { incidents } = await collection;
  const ids = incidents.map(i => i.id);
  const events = incidents.flatMap(i => i.events.map(e => 'event--' + i.id + '--' + e.id));
  const sources = incidents.flatMap(i => i.sources.map(s => 'source--' + i.id + '--' + s.id));
  const rendered = (selector: string) => page.locator(selector).evaluateAll(nodes => nodes.map(n => n.id).sort());
  const html = await (await page.request.get('/')).text();
  const anchors = [...html.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
  for (const id of [...ids, ...events, ...sources]) {
    expect(anchors.filter(value => value === id), 'Static anchor ' + id).toEqual([id]);
  }
  expect(html).not.toContain('id="example-');
  await page.goto('/');
  await expect(page.locator('.demo-notice, [id^="example-"], a[href*="example.invalid"]')).toHaveCount(0);
  expect(await rendered('article')).toEqual(ids.sort());
  expect(await rendered('.event-timeline li[id]')).toEqual(events.sort());
  expect(await rendered('.sources li[id]')).toEqual(sources.sort());
  await page.goto('/#' + events[0]);
  await page.reload();
  await expect(page.locator('#' + events[0])).toBeInViewport();
  await page.getByRole('radio', { name: 'Reporting date' }).check();
  await expect(page.locator('article')).toHaveCount(sources.length);
  expect(await rendered('article')).toEqual(sources.map(id => id.replace(/^source--/, 'report--')).sort());
  await expect(page.getByText('Evaluator:', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Model provider:', { exact: true }).first()).toBeVisible();
  await page.locator('.years .period').last().click();
  await expect(page.locator('.months .bucket')).toHaveCount(12);
});

test('public documents, canonical links and static error handling', async ({ page, request }) => {
  const sitemap = await (await request.get('/sitemap.xml')).text();
  for (const path of ['/', '/about/', '/submit/', '/roadmap/']) {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', site.origin + path);
    expect(sitemap).toContain('<loc>' + site.origin + path + '</loc>');
  }
  expect((await request.get('/does-not-exist/')).status()).toBe(404);
});
