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
  await page.getByRole('radio', { name: 'Sources' }).check();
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

test('every case has an independent static page and documents exclude the collection', async ({ request }) => {
  const { incidents } = await collection;
  const sitemap = await (await request.get('/sitemap.xml')).text();
  for (const { id, sources } of incidents) {
    const url = '/incidents/' + id + '/';
    expect(sitemap).toContain('<loc>' + site.origin + url + '</loc>');
    const response = await request.get(url);
    expect(response.status(), url).toBe(200);
    const html = await response.text();
    expect(html).toContain('rel="canonical" href="' + site.origin + url + '"');
    expect(html).not.toMatch(/contextEvidence|reportedDateEvidence|evidenceNote/);
    for (const source of sources) expect(html).toContain('id="source--' + id + '--' + source.id + '"');
  }
  expect((await request.get('/incidents/missing/')).status()).toBe(404);
  for (const path of ['/about/', '/roadmap/', '/submit/']) {
    const body = await (await request.get(path)).body();
    expect(body.byteLength).toBeLessThan(40000);
    expect(body.toString()).not.toContain(incidents[0].id);
  }
});

test('the first case fits in a short mobile browser alongside the monthly chart', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('radio', { name: 'Incident date' })).toBeEnabled();
  await page.evaluate(() => document.fonts.ready);
  for (const [width, height] of [[320, 480], [382, 425], [640, 480], [768, 480]]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator('.months')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('article h3').first()).toBeInViewport({ ratio: 1 });
    await expect(page.locator('article .context-label').first()).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  }
});

test('a month comparison leaves room for the first headline above a multi-line attribution', async ({ page }) => {
  await page.setViewportSize({ width: 382, height: 425 });
  await page.goto('/?year=2026');
  await page.getByRole('button', { name: /^September 2026,/ }).click();
  await expect(page.locator('.segments.monthly')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.breakdown .title').first()).toBeInViewport({ ratio: 1 });
  await page.locator('.breakdown > summary').click();
  await expect(page.locator('article h3').first()).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test('production mobile filters and real behaviour links', async ({ page }) => {
  for (const [width, height] of [[320, 800], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const first = await page.locator('article h3').first().boundingBox();
    expect(first!.y + 30).toBeLessThan(height);
    await page.getByRole('button', { name: 'Filters', exact: true }).click();
    await page.getByRole('button', { name: 'Message exchange' }).click();
    await page.getByRole('button', { name: 'Training', exact: true }).click();
    await expect(page.locator('#openai-artifactory-cross-sample-communication-2026')).toBeVisible();
    await expect(page.locator('#openai-wiki-australia-2026')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});

test('production feed links match the HTML change log and real case pages', async ({ page, request }) => {
  await page.goto('/changes/');
  const { items } = await (await request.get('/changes.json')).json();
  const rss = await (await request.get('/changes.rss')).text();
  const ids = await page.locator('main li').evaluateAll(nodes => nodes.map(n => n.id));
  expect(ids).toEqual(items.map((item: { id: string }) => item.id));
  expect([...rss.matchAll(/<guid[^>]*>[^#]+#([^<]+)<\/guid>/g)].map(m => m[1])).toEqual(ids);
  for (const item of items) {
    await expect(page.locator('[id="' + item.id + '"] h2 a')).toHaveAttribute('href', new URL(item.url).pathname);
    expect((await request.get(new URL(item.url).pathname)).status()).toBe(200);
  }
});

test('case citations and chronology work without JavaScript', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ javaScriptEnabled: false, baseURL, viewport: { width: 320, height: 800 } });
  await page.goto('/incidents/openai-eim1-goal-drift-2026/');
  await expect(page.locator('h1')).toContainText('OpenAI employee');
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', await page.locator('h1').innerText());
  await page.getByRole('link', { name: 'Source 1', exact: true }).click();
  await expect(page.locator('.sources li:target')).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.getByRole('link', { name: 'View on timeline' }).click();
  await expect(page.locator('#openai-eim1-goal-drift-2026')).toBeInViewport();
  await page.close();
});

test('related security reports keep their label in both chronologies and on case pages', async ({ page }) => {
  const id = 'google-gemini-code-theft-2026';
  const label = 'Related security incident';
  await page.goto('/');
  await page.getByRole('button', { name: label }).click();
  const entry = page.locator('#' + id);
  await expect(entry.locator('.context-label')).toHaveText(label);
  await expect(entry.locator('.primary-date')).toContainText('24 Dec 2026 – 25 Dec 2026');
  await expect(entry.locator('.dates time')).toHaveAttribute('datetime', '2026-12-29');
  await expect(page.getByRole('status')).toContainText('1 related');
  await page.getByRole('radio', { name: 'Sources' }).check();
  await expect(page.locator('#report--' + id + '--google-disclosure .context-label')).toHaveText(label);
  await page.goto('/incidents/' + id + '/');
  await expect(page.locator('main .metadata')).toContainText(label);
  await expect(page.locator('main .lead')).toContainText('no evidence that an AI agent took part');
  await expect(page.locator('dt', { hasText: 'Agent actions' })).toHaveCount(0);
});

test('monthly evidence links match the reviewed first reports and publications', async ({ page }) => {
  const { incidents } = await collection;
  const month = '2026-09';
  const first = incidents.filter(i => i.reportedDate.startsWith(month));
  const sources = incidents.flatMap(i => i.sources.filter(s => s.publishedDate?.startsWith(month)));
  const evidence = () => page.locator('.breakdown .sources a').evaluateAll(links => links.map(a => a.getAttribute('href')).sort());
  await page.goto('/?mode=first&year=2026&month=09');
  await expect(page.locator('.breakdown .case')).toHaveCount(first.length);
  expect(await evidence()).toEqual(first.map(i => i.sources.find(s => s.id === i.reportedDateSourceId)!.url).sort());
  await page.getByRole('radio', { name: 'Sources' }).check();
  await expect(page.locator('.segments .active b')).toHaveText(String(sources.length));
  expect(await evidence()).toEqual(sources.map(s => s.url).sort());
  const ids = await page.locator('[id]').evaluateAll(nodes => nodes.map(n => n.id));
  expect(new Set(ids).size).toBe(ids.length);
});
